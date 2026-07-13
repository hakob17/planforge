import { Router, Response } from 'express';
import { prisma } from '../db';
import { AuthenticatedRequest } from '../middleware/auth';
import { generatePlanFromPrompt, refinePlanWithInstructions, GeneratedPlan } from '../services/openai';
import {
  ITEM_STATUSES,
  ItemStatus,
  computeNextAction,
  derivePhaseStatuses,
  isClosed,
  itemEvent,
  reconcilePhaseTransitions
} from '../services/governance';

const router = Router();

const PLAN_INCLUDE = {
  phases: {
    orderBy: { ordinal: 'asc' as const },
    include: { items: { orderBy: { ordinal: 'asc' as const } } }
  },
  events: {
    orderBy: { createdAt: 'desc' as const },
    take: 60
  }
};

async function loadPlanForUser(planId: string, userId: string) {
  return prisma.plan.findFirst({
    where: { id: planId, userId },
    include: PLAN_INCLUDE
  });
}

function withNextAction(plan: NonNullable<Awaited<ReturnType<typeof loadPlanForUser>>>) {
  return { ...plan, nextAction: computeNextAction(plan.phases) };
}

// 1. POST /api/plans - Create a new plan from a goal prompt
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { prompt, options } = req.body;
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const generated = await generatePlanFromPrompt(prompt, options);

    const savedPlanId = await prisma.$transaction(async (tx) => {
      const plan = await tx.plan.create({
        data: {
          userId,
          prompt,
          title: generated.title,
          summary: generated.summary,
          durationLabel: generated.durationLabel,
          status: 'ACTIVE',
          model: 'gpt-4o-mini',
          rawPlan: generated as any
        }
      });

      const sortedPhases = [...generated.phases].sort((a, b) => a.ordinal - b.ordinal);
      for (let i = 0; i < sortedPhases.length; i++) {
        const phase = sortedPhases[i];
        await tx.planPhase.create({
          data: {
            planId: plan.id,
            ordinal: phase.ordinal,
            label: phase.label,
            objective: phase.objective,
            gate: phase.gate,
            // Only the first phase starts unlocked; the rest wait behind gates.
            status: i === 0 ? 'ACTIVE' : 'LOCKED',
            items: {
              create: phase.items.map(item => ({
                ordinal: item.ordinal,
                type: item.type,
                title: item.title,
                detail: item.detail,
                resources: item.resources as any,
                status: 'TODO'
              }))
            }
          }
        });
      }

      await tx.planEvent.create({
        data: {
          planId: plan.id,
          type: 'PLAN_CREATED',
          message: `Plan forged: ${generated.title} (${sortedPhases.length} phases, gate-sequenced).`
        }
      });

      return plan.id;
    });

    const savedPlan = await loadPlanForUser(savedPlanId, userId);
    res.status(201).json(withNextAction(savedPlan!));
  } catch (error: any) {
    console.error('Error generating plan:', error);
    res.status(500).json({ error: error.message || 'Failed to generate plan' });
  }
});

// 2. GET /api/plans - List all plans for the user with progress + current phase
router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const plans = await prisma.plan.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        phases: {
          orderBy: { ordinal: 'asc' },
          include: { items: { select: { id: true, status: true, title: true, ordinal: true } } }
        }
      }
    });

    const formattedPlans = plans.map(plan => {
      const allItems = plan.phases.flatMap(p => p.items);
      const statuses = derivePhaseStatuses(plan.phases as any);
      const activeIdx = statuses.findIndex(s => s === 'ACTIVE');
      const nextAction = computeNextAction(plan.phases as any);
      return {
        id: plan.id,
        title: plan.title,
        summary: plan.summary,
        status: plan.status,
        prompt: plan.prompt,
        durationLabel: plan.durationLabel,
        createdAt: plan.createdAt,
        totalItems: allItems.length,
        completedItems: allItems.filter(i => isClosed(i.status)).length,
        totalPhases: plan.phases.length,
        completedPhases: statuses.filter(s => s === 'COMPLETE').length,
        currentPhaseLabel: activeIdx >= 0 ? plan.phases[activeIdx].label : null,
        nextAction
      };
    });

    res.json(formattedPlans);
  } catch (error) {
    console.error('Error fetching plans:', error);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

// 3. GET /api/plans/:id - Get detailed plan with phases, items, ledger, next action
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const plan = await loadPlanForUser(req.params.id, userId);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found' });
    }

    res.json(withNextAction(plan));
  } catch (error) {
    console.error('Error fetching plan detail:', error);
    res.status(500).json({ error: 'Failed to fetch plan details' });
  }
});

// 4. PATCH /api/plans/:id/items/:itemId - Change item status (governed transition)
router.patch('/:id/items/:itemId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id, itemId } = req.params;
    const { status } = req.body;
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!ITEM_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of ${ITEM_STATUSES.join(', ')}` });
    }
    const newStatus = status as ItemStatus;

    const plan = await loadPlanForUser(id, userId);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found or unauthorized' });
    }

    const phase = plan.phases.find(p => p.items.some(i => i.id === itemId));
    const item = phase?.items.find(i => i.id === itemId);
    if (!phase || !item) {
      return res.status(404).json({ error: 'Item not found in this plan' });
    }

    // Gate enforcement: locked phases cannot be worked on.
    const statuses = derivePhaseStatuses(plan.phases);
    const phaseIdx = plan.phases.findIndex(p => p.id === phase.id);
    if (statuses[phaseIdx] === 'LOCKED') {
      return res.status(409).json({
        error: `"${phase.label}" is locked. Pass the previous gate first.`,
        gate: plan.phases[phaseIdx - 1]?.gate
      });
    }

    const wasCompleted = plan.status === 'COMPLETED';

    await prisma.$transaction(async (tx) => {
      await tx.planItem.update({
        where: { id: itemId },
        data: {
          status: newStatus,
          completedAt: newStatus === 'DONE' ? new Date() : null
        }
      });

      const events = [itemEvent(item.title, newStatus)];

      // Recompute phase statuses from the new evidence.
      const phasesAfter = plan.phases.map(p => ({
        ...p,
        items: p.items.map(i => (i.id === itemId ? { ...i, status: newStatus } : i))
      }));
      const { updates, events: transitionEvents, planCompleted } = reconcilePhaseTransitions(phasesAfter);

      for (const u of updates) {
        await tx.planPhase.update({ where: { id: u.phaseId }, data: { status: u.status } });
      }
      events.push(...transitionEvents);

      if (planCompleted && !wasCompleted) {
        events.push({ type: 'PLAN_COMPLETED', message: 'All gates passed. Plan complete.' });
      } else if (!planCompleted && wasCompleted) {
        events.push({ type: 'PLAN_REOPENED', message: 'Plan reopened — a gate no longer holds.' });
      }
      if (planCompleted !== wasCompleted) {
        await tx.plan.update({
          where: { id },
          data: { status: planCompleted ? 'COMPLETED' : 'ACTIVE' }
        });
      }

      await tx.planEvent.createMany({
        data: events.map(e => ({ planId: id, type: e.type, message: e.message }))
      });
    });

    const fresh = await loadPlanForUser(id, userId);
    res.json(withNextAction(fresh!));
  } catch (error) {
    console.error('Error updating item status:', error);
    res.status(500).json({ error: 'Failed to update task progress' });
  }
});

// 5. POST /api/plans/:id/refine - Refine an existing plan, preserving progress
router.post('/:id/refine', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { instruction } = req.body;
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!instruction || typeof instruction !== 'string' || !instruction.trim()) {
      return res.status(400).json({ error: 'Instruction is required for refinement' });
    }

    const plan = await loadPlanForUser(id, userId);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found or unauthorized' });
    }

    const existingPlanPayload: GeneratedPlan = {
      title: plan.title,
      summary: plan.summary,
      durationLabel: plan.durationLabel,
      phases: plan.phases.map(phase => ({
        ordinal: phase.ordinal,
        label: phase.label,
        objective: phase.objective,
        gate: phase.gate,
        items: phase.items.map(item => ({
          ordinal: item.ordinal,
          type: item.type as any,
          title: item.title,
          detail: item.detail,
          resources: item.resources as any
        }))
      }))
    };

    const refined = await refinePlanWithInstructions(existingPlanPayload, instruction);

    // Progress carry-over: items in the refined plan inherit the status of the
    // old item with the same title, so refining never wipes tracking history.
    const oldStatusByTitle = new Map<string, { status: string; completedAt: Date | null }>();
    for (const phase of plan.phases) {
      for (const item of phase.items) {
        oldStatusByTitle.set(item.title.trim().toLowerCase(), {
          status: item.status,
          completedAt: item.completedAt
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.planPhase.deleteMany({ where: { planId: id } });

      const sortedPhases = [...refined.phases].sort((a, b) => a.ordinal - b.ordinal);
      const createdPhases: Array<{ id: string; ordinal: number; label: string; gate: string; status: string; items: Array<{ id: string; ordinal: number; title: string; status: string }> }> = [];

      for (const phase of sortedPhases) {
        const created = await tx.planPhase.create({
          data: {
            planId: id,
            ordinal: phase.ordinal,
            label: phase.label,
            objective: phase.objective,
            gate: phase.gate,
            status: 'LOCKED', // reconciled below
            items: {
              create: phase.items.map(item => {
                const carried = oldStatusByTitle.get(item.title.trim().toLowerCase());
                return {
                  ordinal: item.ordinal,
                  type: item.type,
                  title: item.title,
                  detail: item.detail,
                  resources: item.resources as any,
                  status: carried?.status ?? 'TODO',
                  completedAt: carried?.status === 'DONE' ? carried.completedAt : null
                };
              })
            }
          },
          include: { items: true }
        });
        createdPhases.push(created as any);
      }

      const { updates, planCompleted } = reconcilePhaseTransitions(createdPhases);
      const statusByPhase = new Map(updates.map(u => [u.phaseId, u.status]));
      for (const phase of createdPhases) {
        const derived = statusByPhase.get(phase.id);
        if (derived) {
          await tx.planPhase.update({ where: { id: phase.id }, data: { status: derived } });
        }
      }

      await tx.plan.update({
        where: { id },
        data: {
          title: refined.title,
          summary: refined.summary,
          durationLabel: refined.durationLabel,
          status: planCompleted ? 'COMPLETED' : 'ACTIVE',
          rawPlan: refined as any
        }
      });

      await tx.planEvent.create({
        data: {
          planId: id,
          type: 'PLAN_REFINED',
          message: `Plan refined: "${instruction.trim()}". Progress on unchanged items carried over.`
        }
      });
    });

    const fresh = await loadPlanForUser(id, userId);
    res.json(withNextAction(fresh!));
  } catch (error: any) {
    console.error('Error refining plan:', error);
    res.status(500).json({ error: error.message || 'Failed to refine plan' });
  }
});

// 6. DELETE /api/plans/:id - Delete a plan
router.delete('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const deleteResult = await prisma.plan.deleteMany({
      where: { id, userId }
    });

    if (deleteResult.count === 0) {
      return res.status(404).json({ error: 'Plan not found or unauthorized' });
    }

    res.json({ success: true, message: 'Plan deleted successfully' });
  } catch (error) {
    console.error('Error deleting plan:', error);
    res.status(500).json({ error: 'Failed to delete plan' });
  }
});

export default router;

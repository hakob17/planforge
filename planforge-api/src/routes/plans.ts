import { Router, Response } from 'express';
import { prisma } from '../db';
import { AuthenticatedRequest } from '../middleware/auth';
import { generatePlanFromPrompt, refinePlanWithInstructions, GeneratedPlan } from '../services/openai';

const router = Router();

// 1. POST /api/plans - Create a new plan from a goal prompt
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { prompt, options } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Call OpenAI service
    const generated = await generatePlanFromPrompt(prompt, options);

    // Save in transactional query
    const savedPlan = await prisma.$transaction(async (tx) => {
      const plan = await tx.plan.create({
        data: {
          userId,
          prompt,
          title: generated.title,
          summary: generated.summary,
          status: 'READY',
          model: 'gpt-4o-mini',
          rawPlan: generated as any,
        }
      });

      const itemsData = generated.items.map(item => ({
        planId: plan.id,
        ordinal: item.ordinal,
        groupLabel: item.groupLabel,
        type: item.type,
        title: item.title,
        detail: item.detail,
        resources: item.resources as any,
        completed: false
      }));

      await tx.planItem.createMany({
        data: itemsData
      });

      return tx.plan.findUnique({
        where: { id: plan.id },
        include: {
          items: {
            orderBy: { ordinal: 'asc' }
          }
        }
      });
    });

    res.status(201).json(savedPlan);
  } catch (error: any) {
    console.error('Error generating plan:', error);
    res.status(500).json({ error: error.message || 'Failed to generate plan' });
  }
});

// 2. GET /api/plans - List all plans for the user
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
        items: {
          select: {
            id: true,
            completed: true
          }
        }
      }
    });

    // Format output with total and completed item counts for easy UI usage
    const formattedPlans = plans.map(plan => {
      const totalItems = plan.items.length;
      const completedItems = plan.items.filter(i => i.completed).length;
      return {
        id: plan.id,
        title: plan.title,
        summary: plan.summary,
        status: plan.status,
        prompt: plan.prompt,
        createdAt: plan.createdAt,
        totalItems,
        completedItems
      };
    });

    res.json(formattedPlans);
  } catch (error) {
    console.error('Error fetching plans:', error);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

// 3. GET /api/plans/:id - Get detailed plan with items
router.get('/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const plan = await prisma.plan.findFirst({
      where: { id, userId },
      include: {
        items: {
          orderBy: { ordinal: 'asc' }
        }
      }
    });

    if (!plan) {
      return res.status(404).json({ error: 'Plan not found' });
    }

    res.json(plan);
  } catch (error) {
    console.error('Error fetching plan detail:', error);
    res.status(500).json({ error: 'Failed to fetch plan details' });
  }
});

// 4. PATCH /api/plans/:id/items/:itemId - Toggle complete status of an item
router.patch('/:id/items/:itemId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id, itemId } = req.params;
    const { completed } = req.body;
    const userId = req.user?.id;

    if (completed === undefined) {
      return res.status(400).json({ error: 'Completed parameter is required' });
    }

    // Verify ownership of the plan
    const plan = await prisma.plan.findFirst({
      where: { id, userId }
    });

    if (!plan) {
      return res.status(404).json({ error: 'Plan not found or unauthorized' });
    }

    // Update item status
    const updatedItem = await prisma.planItem.update({
      where: { id: itemId, planId: id },
      data: {
        completed,
        completedAt: completed ? new Date() : null
      }
    });

    res.json(updatedItem);
  } catch (error) {
    console.error('Error toggling item completion:', error);
    res.status(500).json({ error: 'Failed to update task progress' });
  }
});

// 5. POST /api/plans/:id/refine - Refine an existing plan
router.post('/:id/refine', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { instruction } = req.body;
    const userId = req.user?.id;

    if (!instruction) {
      return res.status(400).json({ error: 'Instruction is required for refinement' });
    }

    // Verify plan ownership & load details
    const plan = await prisma.plan.findFirst({
      where: { id, userId },
      include: {
        items: {
          orderBy: { ordinal: 'asc' }
        }
      }
    });

    if (!plan) {
      return res.status(404).json({ error: 'Plan not found or unauthorized' });
    }

    // Map existing records to GeneratedPlan format
    const existingPlanPayload: GeneratedPlan = {
      title: plan.title,
      summary: plan.summary,
      durationLabel: plan.rawPlan ? (plan.rawPlan as any).durationLabel || '20 days' : '20 days',
      items: plan.items.map(item => ({
        ordinal: item.ordinal,
        groupLabel: item.groupLabel,
        type: item.type as any,
        title: item.title,
        detail: item.detail,
        resources: item.resources as any
      }))
    };

    // Obtain refined plan from OpenAI
    const refined = await refinePlanWithInstructions(existingPlanPayload, instruction);

    // Apply updates inside a transaction
    const updatedPlan = await prisma.$transaction(async (tx) => {
      // Clear previous items
      await tx.planItem.deleteMany({
        where: { planId: id }
      });

      // Update parent plan metadata
      await tx.plan.update({
        where: { id },
        data: {
          title: refined.title,
          summary: refined.summary,
          rawPlan: refined as any,
        }
      });

      // Insert new items
      const newItemsData = refined.items.map(item => ({
        planId: id,
        ordinal: item.ordinal,
        groupLabel: item.groupLabel,
        type: item.type,
        title: item.title,
        detail: item.detail,
        resources: item.resources as any,
        completed: false
      }));

      await tx.planItem.createMany({
        data: newItemsData
      });

      return tx.plan.findUnique({
        where: { id },
        include: {
          items: {
            orderBy: { ordinal: 'asc' }
          }
        }
      });
    });

    res.json(updatedPlan);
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

    // Verify ownership and delete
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

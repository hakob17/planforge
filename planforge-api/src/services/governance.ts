// Deterministic governance engine for plans.
//
// Modeled after a tool-backed governance runtime: phase (stage) statuses are
// never stored by the UI's opinion — they are derived from item evidence by
// this module, and every transition is recorded in the plan's event ledger.

export type ItemStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED';
export type PhaseStatus = 'LOCKED' | 'ACTIVE' | 'COMPLETE';

export const ITEM_STATUSES: ItemStatus[] = ['TODO', 'IN_PROGRESS', 'DONE', 'SKIPPED'];

export interface PhaseWithItems {
  id: string;
  ordinal: number;
  label: string;
  gate: string;
  status: string;
  items: Array<{ id: string; ordinal: number; title: string; status: string }>;
}

export function isClosed(status: string): boolean {
  return status === 'DONE' || status === 'SKIPPED';
}

// A phase's gate passes when every item in it is closed (done or skipped).
// Phases unlock strictly in order: phase N is LOCKED until phase N-1 passes
// its gate. The first unlocked-but-unpassed phase is ACTIVE.
export function derivePhaseStatuses(phases: PhaseWithItems[]): PhaseStatus[] {
  const sorted = [...phases].sort((a, b) => a.ordinal - b.ordinal);
  let unlocked = true;
  return sorted.map(phase => {
    if (!unlocked) return 'LOCKED';
    const gatePassed = phase.items.every(i => isClosed(i.status));
    unlocked = gatePassed;
    return gatePassed ? 'COMPLETE' : 'ACTIVE';
  });
}

export interface NextAction {
  kind: 'FINISH_ITEM' | 'START_ITEM' | 'PLAN_COMPLETE';
  message: string;
  reason: string;
  phaseId?: string;
  phaseLabel?: string;
  itemId?: string;
  itemTitle?: string;
}

// Priority ladder for "what should I do right now":
//   1. An item already in motion in the active phase — finish before starting new work.
//   2. The first open item in the active phase.
//   3. All gates passed — the plan is complete.
export function computeNextAction(phases: PhaseWithItems[]): NextAction {
  const sorted = [...phases].sort((a, b) => a.ordinal - b.ordinal);
  const statuses = derivePhaseStatuses(sorted);
  const activeIdx = statuses.findIndex(s => s === 'ACTIVE');

  if (activeIdx === -1) {
    return {
      kind: 'PLAN_COMPLETE',
      message: 'Every gate has been passed. This plan is complete.',
      reason: 'No open phases remain.'
    };
  }

  const active = sorted[activeIdx];
  const items = [...active.items].sort((a, b) => a.ordinal - b.ordinal);

  const inProgress = items.find(i => i.status === 'IN_PROGRESS');
  if (inProgress) {
    return {
      kind: 'FINISH_ITEM',
      message: `Finish "${inProgress.title}"`,
      reason: 'Work already in motion outranks starting anything new.',
      phaseId: active.id,
      phaseLabel: active.label,
      itemId: inProgress.id,
      itemTitle: inProgress.title
    };
  }

  const nextTodo = items.find(i => i.status === 'TODO');
  if (nextTodo) {
    return {
      kind: 'START_ITEM',
      message: `Start "${nextTodo.title}"`,
      reason: `First open step in ${active.label}. Gate to pass: ${active.gate}`,
      phaseId: active.id,
      phaseLabel: active.label,
      itemId: nextTodo.id,
      itemTitle: nextTodo.title
    };
  }

  // Unreachable in practice: a phase with all items closed derives COMPLETE.
  return {
    kind: 'PLAN_COMPLETE',
    message: 'Every gate has been passed. This plan is complete.',
    reason: 'No open items remain.'
  };
}

export interface GovernanceEvent {
  type: string;
  message: string;
}

// Compare stored phase statuses against freshly derived ones and describe
// each transition as a ledger event. Returns the events plus the new plan status.
export function reconcilePhaseTransitions(
  phases: PhaseWithItems[]
): { updates: Array<{ phaseId: string; status: PhaseStatus }>; events: GovernanceEvent[]; planCompleted: boolean } {
  const sorted = [...phases].sort((a, b) => a.ordinal - b.ordinal);
  const derived = derivePhaseStatuses(sorted);
  const updates: Array<{ phaseId: string; status: PhaseStatus }> = [];
  const events: GovernanceEvent[] = [];

  sorted.forEach((phase, idx) => {
    const next = derived[idx];
    if (phase.status === next) return;
    updates.push({ phaseId: phase.id, status: next });

    if (next === 'COMPLETE') {
      events.push({ type: 'GATE_PASSED', message: `Gate passed: ${phase.label} — ${phase.gate}` });
    } else if (next === 'ACTIVE' && phase.status === 'LOCKED') {
      events.push({ type: 'PHASE_UNLOCKED', message: `${phase.label} unlocked.` });
    } else if (next === 'ACTIVE' && phase.status === 'COMPLETE') {
      events.push({ type: 'PHASE_REOPENED', message: `${phase.label} reopened — its gate no longer holds.` });
    }
  });

  const planCompleted = derived.every(s => s === 'COMPLETE');
  return { updates, events, planCompleted };
}

export function itemEvent(itemTitle: string, newStatus: ItemStatus): GovernanceEvent {
  switch (newStatus) {
    case 'IN_PROGRESS':
      return { type: 'ITEM_STARTED', message: `Started: ${itemTitle}` };
    case 'DONE':
      return { type: 'ITEM_COMPLETED', message: `Completed: ${itemTitle}` };
    case 'SKIPPED':
      return { type: 'ITEM_SKIPPED', message: `Skipped: ${itemTitle}` };
    case 'TODO':
    default:
      return { type: 'ITEM_REOPENED', message: `Reopened: ${itemTitle}` };
  }
}

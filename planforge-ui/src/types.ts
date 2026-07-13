export interface Resource {
  label: string;
  query: string;
}

export type ItemStatus = 'TODO' | 'IN_PROGRESS' | 'DONE' | 'SKIPPED';
export type PhaseStatus = 'LOCKED' | 'ACTIVE' | 'COMPLETE';
export type ItemType = 'task' | 'read' | 'milestone';

export interface PlanItem {
  id: string;
  ordinal: number;
  type: ItemType;
  title: string;
  detail: string;
  resources: Resource[];
  status: ItemStatus;
  completedAt?: string | null;
}

export interface PlanPhase {
  id: string;
  ordinal: number;
  label: string;
  objective: string;
  gate: string;
  status: PhaseStatus;
  items: PlanItem[];
}

export interface PlanEvent {
  id: string;
  type: string;
  message: string;
  createdAt: string;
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

export interface PlanDetail {
  id: string;
  title: string;
  summary: string;
  prompt: string;
  status: 'ACTIVE' | 'COMPLETED';
  durationLabel: string;
  createdAt: string;
  phases: PlanPhase[];
  events: PlanEvent[];
  nextAction: NextAction;
}

export interface PlanSummary {
  id: string;
  title: string;
  summary: string;
  status: 'ACTIVE' | 'COMPLETED';
  prompt: string;
  durationLabel: string;
  createdAt: string;
  totalItems: number;
  completedItems: number;
  totalPhases: number;
  completedPhases: number;
  currentPhaseLabel: string | null;
  nextAction: NextAction;
}

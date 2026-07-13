import { ArrowRight, Hammer, Trash2 } from 'lucide-react';
import { PlanSummary } from '../types';
import { HowItWorks } from './HowItWorks';

interface Props {
  plans: PlanSummary[];
  onOpenPlan: (id: string) => void;
  onDeletePlan: (id: string) => void;
  onCreate: () => void;
}

export function Dashboard({ plans, onOpenPlan, onDeletePlan, onCreate }: Props) {
  return (
    <div className="page">
      <div className="dash-head">
        <div>
          <div className="kicker">The floor</div>
          <h1 className="page-title">Your plans</h1>
          <p className="page-lede">
            Every plan is a sequence of phases separated by gates. Open a plan to see its
            board and the next action.
          </p>
        </div>
        <button className="btn btn--ember" onClick={onCreate}>
          <Hammer size={15} /> Forge a new plan
        </button>
      </div>

      {plans.length === 0 ? (
        <>
          <HowItWorks />
          <div className="empty-state">
            <h2>Nothing on the floor yet</h2>
            <p>
              Describe a goal and PlanForge will draft a phase-gated roadmap you can work
              through step by step.
            </p>
            <button className="btn btn--ember" onClick={onCreate}>
              <Hammer size={15} /> Forge your first plan
            </button>
          </div>
        </>
      ) : (
        <div className="plan-grid">
          {plans.map(plan => (
            <div key={plan.id} className="plan-card">
              <div className="plan-card-top">
                <h3 onClick={() => onOpenPlan(plan.id)}>{plan.title}</h3>
                <span className="mono-tag">
                  {plan.status === 'COMPLETED' ? '✓ complete' : plan.currentPhaseLabel || 'active'}
                </span>
              </div>

              <p className="plan-card-summary">{plan.summary}</p>

              <div>
                <div className="phase-track">
                  {Array.from({ length: plan.totalPhases }, (_, i) => {
                    const cls =
                      i < plan.completedPhases
                        ? 'complete'
                        : i === plan.completedPhases && plan.status !== 'COMPLETED'
                          ? 'active'
                          : '';
                    return <div key={i} className={`phase-track-seg ${cls}`} />;
                  })}
                </div>
                <div className="plan-card-meta" style={{ marginTop: 8 }}>
                  <span>
                    {plan.completedPhases}/{plan.totalPhases} gates passed
                  </span>
                  <span>·</span>
                  <span>
                    {plan.completedItems}/{plan.totalItems} steps
                  </span>
                  <span>·</span>
                  <span>{plan.durationLabel}</span>
                </div>
              </div>

              <div className="plan-card-next">
                <div className="plan-card-next-label">
                  {plan.status === 'COMPLETED' ? (
                    <b>All gates passed.</b>
                  ) : (
                    <>
                      next → <b>{plan.nextAction.itemTitle || plan.nextAction.message}</b>
                    </>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    className="btn btn--danger btn--sm"
                    onClick={() => onDeletePlan(plan.id)}
                    title="Delete plan"
                  >
                    <Trash2 size={13} />
                  </button>
                  <button className="btn btn--sm" onClick={() => onOpenPlan(plan.id)}>
                    Open <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

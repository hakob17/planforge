import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Flag,
  Lock,
  ScrollText,
  Search,
  Trash2,
  Wand2
} from 'lucide-react';
import { ItemStatus, ItemType, PlanDetail, PlanItem, PlanPhase } from '../types';

interface Props {
  plan: PlanDetail;
  busyItemId: string | null;
  refining: boolean;
  onBack: () => void;
  onItemStatus: (itemId: string, status: ItemStatus) => void;
  onRefine: (instruction: string) => void;
  onDelete: () => void;
}

const TYPE_ICONS: Record<ItemType, JSX.Element> = {
  task: <CheckCircle2 size={11} />,
  read: <BookOpen size={11} />,
  milestone: <Flag size={11} />
};

function ItemCard({
  item,
  locked,
  busy,
  onStatus
}: {
  item: PlanItem;
  locked: boolean;
  busy: boolean;
  onStatus: (status: ItemStatus) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const done = item.status === 'DONE';
  const skipped = item.status === 'SKIPPED';
  const inProgress = item.status === 'IN_PROGRESS';

  const stateClass = done
    ? 'phase-item--done'
    : skipped
      ? 'phase-item--skipped'
      : inProgress
        ? 'phase-item--in-progress'
        : '';

  return (
    <div className={`phase-item ${stateClass}`}>
      <div className="phase-item-top">
        <button
          className={`item-check ${done ? 'checked' : ''}`}
          disabled={locked || busy}
          title={done ? 'Reopen' : 'Mark done'}
          onClick={() => onStatus(done ? 'TODO' : 'DONE')}
        >
          <Check size={13} strokeWidth={3} />
        </button>
        <div className="phase-item-title" onClick={() => setExpanded(v => !v)}>
          {item.title}
        </div>
        <span className={`item-type item-type--${item.type}`}>
          {TYPE_ICONS[item.type]} {item.type}
        </span>
      </div>

      {expanded && (
        <>
          <p className="phase-item-detail">{item.detail}</p>
          {item.resources.length > 0 && (
            <div className="phase-item-resources">
              {item.resources.map((r, i) => (
                <a
                  key={i}
                  className="resource-link"
                  href={`https://www.google.com/search?q=${encodeURIComponent(r.query)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Search size={11} /> {r.label}
                </a>
              ))}
            </div>
          )}
        </>
      )}

      {!locked && !done && (
        <div className="phase-item-actions">
          {item.status === 'TODO' && (
            <>
              <button className="item-action item-action--primary" disabled={busy} onClick={() => onStatus('IN_PROGRESS')}>
                Start
              </button>
              <button className="item-action" disabled={busy} onClick={() => onStatus('SKIPPED')}>
                Skip
              </button>
            </>
          )}
          {inProgress && (
            <>
              <button className="item-action item-action--primary" disabled={busy} onClick={() => onStatus('DONE')}>
                Mark done
              </button>
              <button className="item-action" disabled={busy} onClick={() => onStatus('TODO')}>
                Pause
              </button>
            </>
          )}
          {skipped && (
            <button className="item-action" disabled={busy} onClick={() => onStatus('TODO')}>
              Reopen
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function PhaseColumn({
  phase,
  index,
  busyItemId,
  onItemStatus
}: {
  phase: PlanPhase;
  index: number;
  busyItemId: string | null;
  onItemStatus: (itemId: string, status: ItemStatus) => void;
}) {
  const locked = phase.status === 'LOCKED';
  const complete = phase.status === 'COMPLETE';
  const doneCount = phase.items.filter(i => i.status === 'DONE' || i.status === 'SKIPPED').length;

  return (
    <section
      className={`phase-col ${phase.status === 'ACTIVE' ? 'phase-col--active' : ''} ${locked ? 'phase-col--locked' : ''}`}
      style={{ animationDelay: `${index * 0.06}s` }}
    >
      <header className="phase-col-head">
        <div className="phase-ordinal">
          <span>Phase {String(index + 1).padStart(2, '0')}</span>
          <span className={`phase-status-chip phase-status-chip--${phase.status.toLowerCase()}`}>
            {locked && <Lock size={9} />}
            {phase.status === 'ACTIVE' ? 'in work' : phase.status.toLowerCase()}
          </span>
        </div>
        <h3>{phase.label}</h3>
        <p className="phase-objective">{phase.objective}</p>
      </header>

      {locked && (
        <div className="lock-note">
          <Lock size={12} /> Pass the previous gate to unlock ({doneCount}/{phase.items.length} pre-done)
        </div>
      )}

      <div className="phase-items">
        {phase.items.map(item => (
          <ItemCard
            key={item.id}
            item={item}
            locked={locked}
            busy={busyItemId === item.id}
            onStatus={status => onItemStatus(item.id, status)}
          />
        ))}
      </div>

      <footer className="phase-gate">
        {complete && <div className="gate-stamp">Gate passed</div>}
        <div className="phase-gate-label">
          <Flag size={11} /> Gate — exit criteria
        </div>
        <p className="phase-gate-rule">{phase.gate}</p>
      </footer>
    </section>
  );
}

export function Workspace({ plan, busyItemId, refining, onBack, onItemStatus, onRefine, onDelete }: Props) {
  const [instruction, setInstruction] = useState('');
  const next = plan.nextAction;
  const isComplete = next.kind === 'PLAN_COMPLETE';

  return (
    <div className="page page--wide">
      <div className="ws-head">
        <div className="ws-head-main">
          <button className="btn btn--ghost btn--sm" onClick={onBack} style={{ marginBottom: 14 }}>
            <ArrowLeft size={13} /> All plans
          </button>
          <div className="kicker">Work order</div>
          <h1 className="ws-title">{plan.title}</h1>
          <p className="ws-summary">{plan.summary}</p>
          <div className="ws-meta-row">
            <span className="mono-tag">{plan.durationLabel}</span>
            <span className="mono-tag">{plan.phases.length} phases</span>
            <span className="mono-tag">
              {plan.phases.filter(p => p.status === 'COMPLETE').length} gates passed
            </span>
          </div>
        </div>
        <div className="ws-actions">
          <button className="btn btn--danger btn--sm" onClick={onDelete}>
            <Trash2 size={13} /> Delete
          </button>
        </div>
      </div>

      <div className={`next-banner ${isComplete ? 'next-banner--done' : ''}`}>
        <span className="next-banner-tag">{isComplete ? 'Complete' : 'Up next'}</span>
        <div className="next-banner-body">
          <div className="next-banner-msg">{next.message}</div>
          <div className="next-banner-reason">{next.reason}</div>
        </div>
        {!isComplete && next.itemId && (
          <button
            className="btn btn--ember btn--sm"
            disabled={busyItemId !== null}
            onClick={() => onItemStatus(next.itemId!, next.kind === 'START_ITEM' ? 'IN_PROGRESS' : 'DONE')}
          >
            {next.kind === 'START_ITEM' ? 'Start it' : 'Mark done'}
          </button>
        )}
      </div>

      <div className="board-scroll">
        <div className="board">
          {plan.phases.map((phase, i) => (
            <PhaseColumn
              key={phase.id}
              phase={phase}
              index={i}
              busyItemId={busyItemId}
              onItemStatus={onItemStatus}
            />
          ))}
        </div>
      </div>

      <div className="ws-lower">
        <form
          className="sheet refine-box"
          onSubmit={e => {
            e.preventDefault();
            if (instruction.trim()) {
              onRefine(instruction.trim());
              setInstruction('');
            }
          }}
        >
          <h3>
            <Wand2 size={15} /> Refine this plan
          </h3>
          <p>
            Ask the AI to reshape the roadmap — add a phase, go deeper on a topic, compress
            the schedule. Progress on unchanged steps is preserved.
          </p>
          <textarea
            value={instruction}
            onChange={e => setInstruction(e.target.value)}
            placeholder='e.g. "Add a phase on testing, and make week 1 lighter"'
          />
          <button type="submit" className="btn" disabled={refining || !instruction.trim()}>
            <Wand2 size={14} /> {refining ? 'Re-forging…' : 'Refine'}
          </button>
        </form>

        <aside className="ledger">
          <div className="ledger-head">
            <ScrollText size={15} /> Ledger
          </div>
          <div className="ledger-list">
            {plan.events.map(ev => (
              <div key={ev.id} className="ledger-row">
                <span className={`ledger-dot ledger-dot--${ev.type}`} />
                <span className="ledger-msg">{ev.message}</span>
                <span className="ledger-time">
                  {new Date(ev.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{' '}
                  {new Date(ev.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

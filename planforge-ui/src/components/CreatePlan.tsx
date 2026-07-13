import { useState } from 'react';
import { Flag, Hammer, Layers, ListChecks } from 'lucide-react';

interface Props {
  onSubmit: (prompt: string, options: { duration: string; level: string }) => void;
  busy: boolean;
}

const DURATIONS = ['1 week', '2 weeks', '20 days', '1 month', '3 months'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

export function CreatePlan({ onSubmit, busy }: Props) {
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState('20 days');
  const [level, setLevel] = useState('Intermediate');

  return (
    <div className="page">
      <div className="kicker">The forge</div>
      <h1 className="page-title">Forge a plan</h1>
      <p className="page-lede">
        Describe the goal in plain language. PlanForge drafts a phase-gated roadmap: phases
        in sequence, each ending with verifiable exit criteria.
      </p>

      <div className="create-layout">
        <form
          className="sheet create-form"
          onSubmit={e => {
            e.preventDefault();
            if (prompt.trim()) onSubmit(prompt.trim(), { duration, level });
          }}
        >
          <div>
            <label className="field-label" htmlFor="goal">
              01 · What do you want to achieve?
            </label>
            <textarea
              id="goal"
              className="goal-input"
              placeholder='e.g. "Learn TypeScript well enough to build and ship a full-stack app"'
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              autoFocus
            />
          </div>

          <div>
            <span className="field-label">02 · Rough duration</span>
            <div className="chip-row">
              {DURATIONS.map(d => (
                <button
                  key={d}
                  type="button"
                  className={`chip ${duration === d ? 'selected' : ''}`}
                  onClick={() => setDuration(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="field-label">03 · Your current level</span>
            <div className="chip-row">
              {LEVELS.map(l => (
                <button
                  key={l}
                  type="button"
                  className={`chip ${level === l ? 'selected' : ''}`}
                  onClick={() => setLevel(l)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn--ember" disabled={busy || !prompt.trim()}>
              <Hammer size={15} /> {busy ? 'Forging…' : 'Forge plan'}
            </button>
          </div>
        </form>

        <aside className="spec-panel">
          <h3>
            <Layers size={15} /> What you'll get
          </h3>
          <div className="spec-item">
            <Layers size={16} />
            <div className="spec-item-body">
              <b>Sequential phases</b>
              <p>3–6 phases, worked strictly in order. Later phases stay locked.</p>
            </div>
          </div>
          <div className="spec-item">
            <Flag size={16} />
            <div className="spec-item-body">
              <b>A gate per phase</b>
              <p>
                Concrete exit criteria — "you can X" — that must hold before the next phase
                unlocks.
              </p>
            </div>
          </div>
          <div className="spec-item">
            <ListChecks size={16} />
            <div className="spec-item-body">
              <b>Tasks, readings, milestones</b>
              <p>
                Each phase holds 3–7 steps with curated search queries for resources — no
                invented links.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

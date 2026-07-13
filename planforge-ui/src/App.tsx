import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Hammer, LayoutDashboard, UserCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { api, setAuthToken } from './api';
import { ItemStatus, PlanDetail, PlanSummary } from './types';
import { Dashboard } from './components/Dashboard';
import { CreatePlan } from './components/CreatePlan';
import { Workspace } from './components/Workspace';

type View = 'dashboard' | 'create' | 'workspace';

const FORGE_MESSAGES = [
  'Analyzing the goal…',
  'Drafting phases and sequencing…',
  'Setting gate criteria per phase…',
  'Compiling resource search queries…',
  'Checking the plan against its schema…',
  'Inking the work order…'
];

function fireGateConfetti() {
  confetti({
    particleCount: 120,
    spread: 75,
    origin: { y: 0.75 },
    colors: ['#d9480f', '#1c2740', '#1e7a46', '#f2ede2']
  });
}

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [currentPlan, setCurrentPlan] = useState<PlanDetail | null>(null);
  const [token, setToken] = useState('dev-user-123');

  const [forging, setForging] = useState(false);
  const [forgeMsg, setForgeMsg] = useState(FORGE_MESSAGES[0]);
  const [refining, setRefining] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (!forging) return;
    let i = 0;
    const interval = window.setInterval(() => {
      i = (i + 1) % FORGE_MESSAGES.length;
      setForgeMsg(FORGE_MESSAGES[i]);
    }, 3500);
    return () => window.clearInterval(interval);
  }, [forging]);

  const refreshPlans = useCallback(async () => {
    try {
      setPlans(await api.listPlans());
      setError(null);
    } catch {
      setError('Could not reach the PlanForge API. Is the backend running on port 3001?');
    }
  }, []);

  useEffect(() => {
    setAuthToken(token);
    setCurrentPlan(null);
    setView('dashboard');
    refreshPlans();
  }, [token, refreshPlans]);

  const openPlan = async (id: string) => {
    try {
      setCurrentPlan(await api.getPlan(id));
      setView('workspace');
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const createPlan = async (prompt: string, options: { duration: string; level: string }) => {
    setForging(true);
    setError(null);
    try {
      const plan = await api.createPlan(prompt, options);
      setCurrentPlan(plan);
      setView('workspace');
      showToast('Plan forged. Phase 1 is open — everything else waits behind its gate.');
      refreshPlans();
    } catch (e: any) {
      setError(e.message || 'Generation failed. Check the backend OpenAI key.');
    } finally {
      setForging(false);
    }
  };

  const changeItemStatus = async (itemId: string, status: ItemStatus) => {
    if (!currentPlan) return;
    setBusyItemId(itemId);
    try {
      const before = new Set(currentPlan.events.map(e => e.id));
      const updated = await api.setItemStatus(currentPlan.id, itemId, status);
      setCurrentPlan(updated);

      const fresh = updated.events.filter(e => !before.has(e.id));
      if (fresh.some(e => e.type === 'PLAN_COMPLETED')) {
        fireGateConfetti();
        showToast('All gates passed — plan complete!');
      } else if (fresh.some(e => e.type === 'GATE_PASSED')) {
        fireGateConfetti();
        const unlock = fresh.find(e => e.type === 'PHASE_UNLOCKED');
        showToast(unlock ? `Gate passed. ${unlock.message}` : 'Gate passed!');
      }
      refreshPlans();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyItemId(null);
    }
  };

  const refinePlan = async (instruction: string) => {
    if (!currentPlan) return;
    setRefining(true);
    setError(null);
    try {
      setCurrentPlan(await api.refinePlan(currentPlan.id, instruction));
      showToast('Plan re-forged. Progress on unchanged steps carried over.');
      refreshPlans();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setRefining(false);
    }
  };

  const deletePlan = async (id: string) => {
    if (!window.confirm('Delete this plan? Its ledger and progress are removed permanently.')) return;
    try {
      await api.deletePlan(id);
      showToast('Plan deleted.');
      setCurrentPlan(null);
      setView('dashboard');
      refreshPlans();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="wordmark">
          <div className="wordmark-block">P</div>
          <span className="wordmark-name">PlanForge</span>
        </div>
        <div className="wordmark-sub">Goal foundry</div>

        <nav className="side-nav">
          <div className="side-nav-label">Rooms</div>
          <button
            className={`nav-btn ${view === 'dashboard' || view === 'workspace' ? 'active' : ''}`}
            onClick={() => {
              setView('dashboard');
              setError(null);
            }}
          >
            <LayoutDashboard /> The Floor
          </button>
          <button
            className={`nav-btn ${view === 'create' ? 'active' : ''}`}
            onClick={() => {
              setView('create');
              setError(null);
            }}
          >
            <Hammer /> The Forge
          </button>
        </nav>

        <div className="sidebar-spacer" />

        <div className="crew-badge">
          <div className="crew-badge-label">
            <UserCircle2 size={12} /> Crew badge
          </div>
          <input
            value={token}
            onChange={e => setToken(e.target.value)}
            placeholder="dev-user-123"
          />
          <div className="crew-badge-hint">
            Dev auth token — each badge sees its own plans.
          </div>
        </div>
      </aside>

      <main className="main-pane">
        {error && (
          <div className="page" style={{ paddingBottom: 0 }}>
            <div className="callout-error">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
              <button onClick={() => setError(null)}>dismiss</button>
            </div>
          </div>
        )}

        {view === 'dashboard' && (
          <Dashboard
            plans={plans}
            onOpenPlan={openPlan}
            onDeletePlan={deletePlan}
            onCreate={() => setView('create')}
          />
        )}
        {view === 'create' && <CreatePlan onSubmit={createPlan} busy={forging} />}
        {view === 'workspace' && currentPlan && (
          <Workspace
            plan={currentPlan}
            busyItemId={busyItemId}
            refining={refining}
            onBack={() => {
              setView('dashboard');
              refreshPlans();
            }}
            onItemStatus={changeItemStatus}
            onRefine={refinePlan}
            onDelete={() => deletePlan(currentPlan.id)}
          />
        )}
      </main>

      {(forging || refining) && (
        <div className="forge-overlay">
          <div className="forge-overlay-card">
            <div className="forge-spark" />
            <div className="forge-overlay-title">{refining ? 'Re-forging plan' : 'Forging plan'}</div>
            <div className="forge-overlay-msg">{forgeMsg}</div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  PlusCircle, 
  Check, 
  Search, 
  RefreshCw, 
  Trash2, 
  BookOpen, 
  Target, 
  ClipboardList, 
  Clock, 
  ExternalLink, 
  CheckCircle2, 
  TrendingUp, 
  User,
  AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';

const API_BASE = 'http://localhost:3001/api';

interface Resource {
  label: string;
  query: string;
}

interface PlanItem {
  id: string;
  ordinal: number;
  groupLabel: string;
  type: 'task' | 'read' | 'milestone';
  title: string;
  detail: string;
  resources: Resource[];
  completed: boolean;
  completedAt?: string;
}

interface Plan {
  id: string;
  title: string;
  summary: string;
  status: string;
  prompt: string;
  createdAt: string;
  items?: PlanItem[];
  totalItems?: number;
  completedItems?: number;
}

export default function App() {
  const [view, setView] = useState<'dashboard' | 'create' | 'workspace'>('dashboard');
  const [plans, setPlans] = useState<Plan[]>([]);
  const [currentPlan, setCurrentPlan] = useState<Plan | null>(null);
  
  // Auth Token (Simulating standard Bearer Auth)
  const [authToken, setAuthToken] = useState<string>('dev-user-123');
  
  // Creation form state
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState('20 days');
  const [level, setLevel] = useState('Intermediate');
  
  // Refinement state
  const [refineInstruction, setRefineInstruction] = useState('');
  
  // UI states
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Forging your plan...');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Common headers builder
  const getHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${authToken}`
  });

  // Loading messages loop during plan generation
  useEffect(() => {
    let interval: any;
    if (loading) {
      const messages = [
        'Analyzing learning objectives...',
        'Structuring tasks and phases...',
        'Designing step-by-step curriculum...',
        'Compiling high-quality study search queries...',
        'Optimizing workload allocation...',
        'Validating plan schema integrity...',
        'Finalizing PlanForge dashboard workspace...'
      ];
      let index = 0;
      interval = setInterval(() => {
        index = (index + 1) % messages.length;
        setLoadingMessage(messages[index]);
      }, 4000);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // Fetch all plans
  const fetchPlans = async () => {
    try {
      setError(null);
      const res = await fetch(`${API_BASE}/plans`, {
        headers: getHeaders()
      });
      if (!res.ok) throw new Error('Failed to load plans');
      const data = await res.json();
      setPlans(data);
    } catch (err: any) {
      console.error(err);
      setError('Could not connect to the PlanForge server. Please verify the API backend is running.');
    }
  };

  useEffect(() => {
    fetchPlans();
  }, [authToken]);

  // Fetch single plan details
  const fetchPlanDetails = async (id: string) => {
    try {
      setLoading(true);
      setLoadingMessage('Loading plan details...');
      setError(null);
      const res = await fetch(`${API_BASE}/plans/${id}`, {
        headers: getHeaders()
      });
      if (!res.ok) throw new Error('Failed to load plan workspace');
      const data = await res.json();
      setCurrentPlan(data);
      setView('workspace');
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch plan workspace details.');
    } finally {
      setLoading(false);
    }
  };

  // Create plan handler
  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    try {
      setLoading(true);
      setLoadingMessage('Forging your customized AI learning roadmap...');
      setError(null);
      
      const res = await fetch(`${API_BASE}/plans`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          prompt,
          options: { duration, level }
        })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Server failed to generate plan');
      }

      const createdPlan = await res.json();
      showToast('Plan created successfully!');
      
      // Clear form
      setPrompt('');
      
      // Load details & enter workspace
      setCurrentPlan(createdPlan);
      await fetchPlans(); // Refresh list
      setView('workspace');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Generation failed. Make sure your OpenAI API key is correct in the backend .env.');
    } finally {
      setLoading(false);
    }
  };

  // Toggle item completion
  const handleToggleItem = async (itemId: string, currentCompleted: boolean) => {
    if (!currentPlan) return;
    
    // Optimistic UI update
    const updatedItems = currentPlan.items?.map(item => {
      if (item.id === itemId) {
        return { ...item, completed: !currentCompleted };
      }
      return item;
    });
    
    setCurrentPlan({ ...currentPlan, items: updatedItems });

    try {
      const res = await fetch(`${API_BASE}/plans/${currentPlan.id}/items/${itemId}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ completed: !currentCompleted })
      });

      if (!res.ok) throw new Error('Failed to update task');
      
      const updatedBackendItem = await res.json();
      
      // Trigger Confetti explosion if task completed!
      if (updatedBackendItem.completed) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.8 },
          colors: ['#8b5cf6', '#3b82f6', '#10b981']
        });
        showToast('Step completed! Keep going!');
      }

      // Re-fetch detailed state to make sure database alignment is accurate
      const detailRes = await fetch(`${API_BASE}/plans/${currentPlan.id}`, {
        headers: getHeaders()
      });
      if (detailRes.ok) {
        const freshPlan = await detailRes.json();
        setCurrentPlan(freshPlan);
      }
      
      // Refresh dashboard background lists
      fetchPlans();

    } catch (err) {
      console.error(err);
      showToast('Failed to save progress.');
      // Revert optimistic update
      fetchPlanDetails(currentPlan.id);
    }
  };

  // Refine plan items handler
  const handleRefinePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPlan || !refineInstruction.trim()) return;

    try {
      setLoading(true);
      setLoadingMessage('Re-forging and optimizing plan items...');
      setError(null);

      const res = await fetch(`${API_BASE}/plans/${currentPlan.id}/refine`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ instruction: refineInstruction })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Server failed to refine plan');
      }

      const refinedPlan = await res.json();
      setCurrentPlan(refinedPlan);
      setRefineInstruction('');
      showToast('Plan refined successfully!');
      fetchPlans(); // Refresh lists
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to refine plan details.');
    } finally {
      setLoading(false);
    }
  };

  // Delete plan handler
  const handleDeletePlan = async (id: string) => {
    if (!confirm('Are you sure you want to delete this plan? All tracking history will be permanently removed.')) return;
    
    try {
      const res = await fetch(`${API_BASE}/plans/${id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });

      if (!res.ok) throw new Error('Deletion failed');
      
      showToast('Plan deleted.');
      setView('dashboard');
      fetchPlans();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete plan.');
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  // Calculate global completed rate helper
  const getTotalCompletionStats = () => {
    if (plans.length === 0) return { total: 0, completed: 0, percent: 0 };
    let total = 0;
    let completed = 0;
    plans.forEach(p => {
      total += p.totalItems || 0;
      completed += p.completedItems || 0;
    });
    return {
      total,
      completed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0
    };
  };

  const globalStats = getTotalCompletionStats();

  // Group current plan items on the fly
  const getGroupedItems = () => {
    if (!currentPlan?.items) return {};
    const groups: { [key: string]: PlanItem[] } = {};
    currentPlan.items.forEach(item => {
      if (!groups[item.groupLabel]) {
        groups[item.groupLabel] = [];
      }
      groups[item.groupLabel].push(item);
    });
    return groups;
  };

  const groupedItems = getGroupedItems();

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="logo-container">
          <div className="logo-icon">
            <ClipboardList size={20} />
          </div>
          <span className="logo-text">PlanForge</span>
        </div>

        <nav>
          <ul className="nav-menu">
            <li>
              <button 
                className={`nav-item ${view === 'dashboard' ? 'active' : ''}`}
                onClick={() => { setView('dashboard'); setError(null); }}
                style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
              >
                <LayoutDashboard />
                Dashboard
              </button>
            </li>
            <li>
              <button 
                className={`nav-item ${view === 'create' ? 'active' : ''}`}
                onClick={() => { setView('create'); setError(null); }}
                style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
              >
                <PlusCircle />
                Create Plan
              </button>
            </li>
          </ul>
        </nav>

        {/* Development Token Control */}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="sidebar-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: 'var(--text-primary)' }}>
              <User size={14} />
              <span style={{ fontWeight: 600 }}>Active User Profile</span>
            </div>
            <input 
              type="text" 
              value={authToken} 
              onChange={(e) => setAuthToken(e.target.value)}
              placeholder="e.g. dev-user-123"
              style={{
                width: '100%',
                background: 'rgba(0,0,0,0.2)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-sm)',
                padding: '6px 8px',
                color: 'white',
                fontSize: '12px'
              }}
            />
            <div style={{ fontSize: '11px', marginTop: '6px' }}>
              Changes the auth Bearer token context.
            </div>
          </div>
        </div>
      </aside>

      {/* Main Container */}
      <main className="main-content">
        
        {/* Error Callout */}
        {error && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: 'var(--radius-lg)',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            color: '#f87171'
          }}>
            <AlertCircle size={20} />
            <div style={{ fontSize: '14px', flexGrow: 1 }}>{error}</div>
            <button 
              onClick={() => setError(null)} 
              style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: '14px', fontWeight: 600 }}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* LOADING ANIMATION */}
        {loading ? (
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '300px' }}>
            <div className="loader-container">
              <div className="loader-spinner"></div>
              <div className="loading-text">{loadingMessage}</div>
            </div>
          </div>
        ) : (
          <>
            {/* 1. DASHBOARD VIEW */}
            {view === 'dashboard' && (
              <>
                <header>
                  <h1 style={{ fontSize: '32px', marginBottom: '8px' }}>Performance Workspace</h1>
                  <p style={{ color: 'var(--text-secondary)' }}>Forging step-by-step tracks to achieve complex goals.</p>
                </header>

                {/* Dashboard Metrics */}
                <section className="metrics-grid">
                  <div className="metric-card">
                    <span className="metric-label">Active Goal Roadmaps</span>
                    <span className="metric-value">{plans.length}</span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">Completed Tasks</span>
                    <span className="metric-value">{globalStats.completed} / {globalStats.total}</span>
                  </div>
                  <div className="metric-card">
                    <span className="metric-label">Global Target Progress</span>
                    <span className="metric-value" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary)' }}>
                      <TrendingUp size={24} />
                      {globalStats.percent}%
                    </span>
                  </div>
                </section>

                {/* Plans Grid */}
                <section>
                  <h2 style={{ fontSize: '20px', marginBottom: '16px', fontFamily: 'var(--font-display)' }}>My Generated Plans</h2>
                  {plans.length === 0 ? (
                    <div className="empty-state">
                      <CheckCircle2 size={48} style={{ color: 'var(--text-muted)' }} />
                      <h3 className="empty-title">No Goal Roadmaps Yet</h3>
                      <p className="empty-desc">Describe what you want to learn or achieve, and PlanForge will forge a trackable, step-by-step syllabus for you.</p>
                      <button className="btn" onClick={() => setView('create')} style={{ marginTop: '12px' }}>
                        <PlusCircle size={18} />
                        Forge First Plan
                      </button>
                    </div>
                  ) : (
                    <div className="plan-grid">
                      {plans.map(plan => {
                        const percent = plan.totalItems && plan.totalItems > 0 
                          ? Math.round(((plan.completedItems || 0) / plan.totalItems) * 100) 
                          : 0;

                        return (
                          <div 
                            key={plan.id} 
                            className="plan-card"
                            onClick={() => fetchPlanDetails(plan.id)}
                          >
                            <h3 className="plan-title">{plan.title}</h3>
                            <p className="plan-desc">{plan.summary}</p>
                            
                            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                                <span style={{ color: 'var(--text-secondary)' }}>Syllabus progress</span>
                                <span style={{ fontWeight: 600, color: 'var(--primary)' }}>{percent}%</span>
                              </div>
                              <div className="progress-bar-container">
                                <div className="progress-bar" style={{ width: `${percent}%` }}></div>
                              </div>
                              <div className="plan-meta" style={{ marginTop: '4px' }}>
                                <span>{plan.totalItems} checkpoints</span>
                                <span>{new Date(plan.createdAt).toLocaleDateString()}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* 2. CREATE PLAN VIEW */}
            {view === 'create' && (
              <>
                <header>
                  <h1 style={{ fontSize: '32px', marginBottom: '8px' }}>Forge New Learning Track</h1>
                  <p style={{ color: 'var(--text-secondary)' }}>Outline your goal, and our OpenAI planner will structure a daily checklist for you.</p>
                </header>

                <div className="card">
                  <form onSubmit={handleCreatePlan}>
                    <div className="form-group">
                      <label className="form-label">What is your goal or subject you want to master?</label>
                      <textarea
                        className="form-input"
                        rows={4}
                        placeholder="e.g. Learn how to write secure REST APIs with Node.js and deploy them to Railway; or Build a simple iOS Pomodoro application using SwiftUI"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        required
                        style={{ resize: 'vertical' }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '32px' }}>
                      <div className="form-group">
                        <label className="form-label">Syllabus Depth / Duration</label>
                        <div className="form-select-grid">
                          {['7 days', '14 days', '20 days', '30 days'].map(opt => (
                            <div 
                              key={opt}
                              className={`select-card ${duration === opt ? 'selected' : ''}`}
                              onClick={() => setDuration(opt)}
                            >
                              {opt}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Experience Intensity</label>
                        <div className="form-select-grid">
                          {['Beginner', 'Intermediate', 'Advanced'].map(opt => (
                            <div 
                              key={opt}
                              className={`select-card ${level === opt ? 'selected' : ''}`}
                              onClick={() => setLevel(opt)}
                            >
                              {opt}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <button type="submit" className="btn" style={{ width: '100%' }}>
                      <PlusCircle size={20} />
                      Forge Structured Plan
                    </button>
                  </form>
                </div>
              </>
            )}

            {/* 3. WORKSPACE PLAN VIEW */}
            {view === 'workspace' && currentPlan && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button 
                    onClick={() => { setView('dashboard'); setCurrentPlan(null); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 500
                    }}
                  >
                    &larr; Back to Dashboard
                  </button>
                </div>

                <div className="plan-header">
                  <div className="plan-header-info">
                    <h1 style={{ fontSize: '32px', color: 'white', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {currentPlan.title}
                    </h1>
                    <p className="plan-summary">{currentPlan.summary}</p>
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                      <span className="badge">
                        <Clock size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                        {currentPlan.items && (currentPlan.items[0] as any)?.durationLabel || 'Syllabus Plan'}
                      </span>
                      <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                        Checkpoints: {currentPlan.items?.length || 0}
                      </span>
                    </div>
                  </div>

                  <div className="header-actions">
                    <button 
                      className="btn-icon" 
                      onClick={() => handleDeletePlan(currentPlan.id)}
                      title="Delete Plan"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>

                {/* Workspace Body */}
                <div className="workspace-layout">
                  
                  {/* Items List Column */}
                  <div className="plan-items-section">
                    {Object.keys(groupedItems).map(groupName => (
                      <div key={groupName} className="group-section">
                        <h3 className="group-title">{groupName}</h3>
                        <div className="item-list">
                          {groupedItems[groupName].map(item => {
                            // Icon based on type
                            const getItemIcon = (type: string) => {
                              switch (type) {
                                case 'read': return <BookOpen size={16} />;
                                case 'milestone': return <Target size={16} />;
                                default: return <ClipboardList size={16} />;
                              }
                            };

                            return (
                              <div 
                                key={item.id} 
                                className={`item-row ${item.completed ? 'completed' : ''}`}
                                onClick={() => handleToggleItem(item.id, item.completed)}
                              >
                                <div className="item-checkbox-container" onClick={(e) => e.stopPropagation()}>
                                  <button 
                                    className="checkbox-custom" 
                                    onClick={() => handleToggleItem(item.id, item.completed)}
                                  >
                                    <Check />
                                  </button>
                                </div>

                                <div className="item-content">
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span className={`item-badge badge-${item.type}`} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                      {getItemIcon(item.type)}
                                      {item.type}
                                    </span>
                                    <h4 className="item-title">{item.title}</h4>
                                  </div>
                                  <p className="item-detail">{item.detail}</p>
                                  
                                  {/* Resources chips */}
                                  {item.resources && item.resources.length > 0 && (
                                    <div className="resources-container" onClick={(e) => e.stopPropagation()}>
                                      {item.resources.map((res, rIdx) => (
                                        <a 
                                          key={rIdx}
                                          href={`https://google.com/search?q=${encodeURIComponent(res.query)}`}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="resource-chip"
                                        >
                                          <Search />
                                          <span>{res.label}</span>
                                          <ExternalLink />
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Refinement Panel */}
                  <div className="refine-sidebar">
                    <h3 className="refine-title">Refine This Plan</h3>
                    <p className="refine-desc">
                      Type instructions to customize this plan (e.g. "Focus more on security testing", "Change timeline to 7 days", "Add React context API").
                    </p>
                    <form onSubmit={handleRefinePlan} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <textarea
                        className="refine-textarea"
                        placeholder="e.g. Expand Week 2 to focus deeper on Prisma relational transactions..."
                        value={refineInstruction}
                        onChange={(e) => setRefineInstruction(e.target.value)}
                        required
                      />
                      <button 
                        type="submit" 
                        className="btn" 
                        disabled={!refineInstruction.trim()}
                        style={{ padding: '12px 20px', fontSize: '14px' }}
                      >
                        <RefreshCw size={16} />
                        Apply Refinement
                      </button>
                    </form>
                  </div>

                </div>
              </>
            )}
          </>
        )}
      </main>

      {/* Toast popup */}
      {toast && (
        <div className="toast">
          <CheckCircle2 size={18} style={{ color: 'var(--accent)' }} />
          <span style={{ fontSize: '14px', fontWeight: 500 }}>{toast}</span>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line } from 'recharts';
import api from '../../utils/api';

const COLORS = ['#06b6d4', '#0ea5e9', '#6366f1', '#38bdf8', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];
const RATING_COLORS = { 1: '#ef4444', 2: '#f59e0b', 3: '#eab308', 4: '#10b981', 5: '#06b6d4' };

export default function AdminReports() {
  const { formId } = useParams();
  const navigate = useNavigate();
  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState(formId || '');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => { loadForms(); }, []);
  useEffect(() => { if (selectedFormId) loadAnalysis(selectedFormId); }, [selectedFormId]);
  useEffect(() => { if (formId) setSelectedFormId(formId); }, [formId]);

  const loadForms = async () => {
    try { const data = await api.get('/feedback/forms'); setForms(data); }
    catch (err) { console.error(err); }
  };

  const loadAnalysis = async (id) => {
    setLoading(true);
    try { const data = await api.get(`/analysis/form/${id}`); setAnalysis(data); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const exportCSV = () => {
    if (!analysis) return;
    let csv = 'Question,CO,Average Rating,Weighted Avg,Percentage Score,Responses\n';
    analysis.questionAnalysis.forEach(q => {
      csv += `"${q.questionText}",${q.courseOutcome.code},${q.averageRating},${q.weightedAverageRating},${q.percentageScore}%,${q.totalAnswers}\n`;
    });
    csv += '\nCO Attainment\nCO Code,Description,Avg Rating,Weighted Avg,Percentage,Weighted %,Attained\n';
    analysis.coAttainment.forEach(co => {
      csv += `${co.code},"${co.description}",${co.averageRating},${co.weightedAverageRating},${co.percentageScore}%,${co.weightedPercentageScore}%,${co.attained ? 'Yes' : 'No'}\n`;
    });
    csv += `\nReliability Score,${analysis.reliability?.averageScore}\n`;
    csv += `Flagged Responses,${analysis.reliability?.totalFlagged}\n`;
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `feedback-report-${analysis.formTitle.replace(/\s+/g, '_')}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  const coChartData = analysis?.coAttainment?.map(co => ({ name: co.code, percentage: co.percentageScore, weighted: co.weightedPercentageScore, threshold: co.threshold })) || [];
  const questionChartData = analysis?.questionAnalysis?.map(q => ({ name: `Q${q.questionOrder}`, rating: q.averageRating, weighted: q.weightedAverageRating })) || [];

  const overallDistribution = [];
  if (analysis) {
    for (let r = 1; r <= 5; r++) {
      const count = analysis.questionAnalysis.reduce((sum, q) => sum + (q.distribution[r] || 0), 0);
      overallDistribution.push({ name: `${r} Star`, value: count, rating: r });
    }
  }

  const reliabilityChartData = analysis?.reliability ? [
    { name: 'Excellent', value: analysis.reliability.distribution.excellent, color: '#10b981' },
    { name: 'Good', value: analysis.reliability.distribution.good, color: '#06b6d4' },
    { name: 'Questionable', value: analysis.reliability.distribution.questionable, color: '#f59e0b' },
    { name: 'Unreliable', value: analysis.reliability.distribution.unreliable, color: '#ef4444' },
  ].filter(d => d.value > 0) : [];

  const tabs = [
    { id: 'overview', label: '📊 Overview' },
    { id: 'reliability', label: '🛡️ Reliability' },
    { id: 'insights', label: '🧠 AI Insights' },
    { id: 'details', label: '📋 Details' },
  ];

  return (
    <div>
      <div className="page-header">
        <h2>Reports & Analysis</h2>
        <p>Detailed feedback analysis with reliability scoring and AI insights</p>
      </div>

      <div className="card mb-24">
        <div className="flex-between">
          <div className="form-group" style={{ flex: 1, marginBottom: 0, marginRight: '16px' }}>
            <label className="form-label">Select Feedback Form</label>
            <select className="form-select" value={selectedFormId}
              onChange={e => { setSelectedFormId(e.target.value); navigate(`/admin/reports/${e.target.value}`); }}>
              <option value="">Choose a form to view report...</option>
              {forms.map(f => (
                <option key={f.id} value={f.id}>{f.title} — {f.subject?.name} ({f._count?.responses || 0} responses)</option>
              ))}
            </select>
          </div>
          {analysis && <button className="btn btn-secondary" onClick={exportCSV} style={{ marginTop: '20px' }}>📥 Export CSV</button>}
        </div>
      </div>

      {loading && <div className="spinner"></div>}

      {analysis && !loading && (
        <>
          {/* Tab Navigation */}
          <div className="actions-bar mb-24">
            {tabs.map(tab => (
              <button key={tab.id} className={`btn btn-sm ${activeTab === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab(tab.id)}>{tab.label}</button>
            ))}
          </div>

          {/* Summary Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-value">{analysis.totalResponses}</div>
              <div className="stat-label">Total Responses</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{analysis.overallAverage}/5</div>
              <div className="stat-label">Overall Average</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ color: 'var(--accent-success)' }}>
                {analysis.coAttainment.filter(c => c.attained).length}/{analysis.coAttainment.length}
              </div>
              <div className="stat-label">COs Attained (≥75%)</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ color: analysis.reliability?.averageScore >= 0.7 ? 'var(--accent-success)' : 'var(--accent-warning)' }}>
                {Math.round((analysis.reliability?.averageScore || 0) * 100)}%
              </div>
              <div className="stat-label">Avg Reliability</div>
            </div>
          </div>

          {/* ==================== OVERVIEW TAB ==================== */}
          {activeTab === 'overview' && (
            <>
              <div className="grid-2 mb-24">
                <div className="chart-container">
                  <h3>📊 CO Attainment vs Threshold</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={coChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,153,176,0.1)" />
                      <XAxis dataKey="name" stroke="#8b99b0" fontSize={12} />
                      <YAxis stroke="#8b99b0" fontSize={12} domain={[0, 100]} />
                      <Tooltip contentStyle={{ background: '#151d2e', border: '1px solid rgba(6,182,212,0.2)', borderRadius: '8px', color: '#e8edf5' }} />
                      <Legend />
                      <Bar dataKey="percentage" name="Raw %" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="weighted" name="Weighted %" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="threshold" name="Threshold" fill="rgba(239,68,68,0.3)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-container">
                  <h3>🥧 Rating Distribution</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={overallDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                        {overallDistribution.map((entry, i) => (<Cell key={i} fill={RATING_COLORS[entry.rating]} />))}
                      </Pie>
                      <Tooltip contentStyle={{ background: '#151d2e', border: '1px solid rgba(6,182,212,0.2)', borderRadius: '8px', color: '#e8edf5' }} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="chart-container mb-24">
                <h3>📈 Question-wise Performance (Raw vs Weighted)</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={questionChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,153,176,0.1)" />
                    <XAxis dataKey="name" stroke="#8b99b0" fontSize={12} />
                    <YAxis stroke="#8b99b0" fontSize={12} domain={[0, 5]} />
                    <Tooltip contentStyle={{ background: '#151d2e', border: '1px solid rgba(6,182,212,0.2)', borderRadius: '8px', color: '#e8edf5' }} />
                    <Legend />
                    <Line type="monotone" dataKey="rating" name="Raw Avg" stroke="#06b6d4" strokeWidth={2} dot={{ fill: '#06b6d4', r: 4 }} />
                    <Line type="monotone" dataKey="weighted" name="Weighted Avg" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1', r: 4 }} strokeDasharray="5 5" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {/* ==================== RELIABILITY TAB ==================== */}
          {activeTab === 'reliability' && (
            <>
              <div className="reliability-panel">
                <h3>🛡️ Feedback Reliability Engine</h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                  Detects random, biased, or low-quality responses and assigns reliability scores to weight feedback in analytics.
                </p>
                <div className="grid-2 mb-24">
                  <div>
                    <div className="stats-grid" style={{ marginBottom: '16px' }}>
                      <div className="stat-card">
                        <div className="stat-value" style={{ color: analysis.reliability.averageScore >= 0.7 ? 'var(--accent-success)' : 'var(--accent-warning)' }}>
                          {Math.round(analysis.reliability.averageScore * 100)}%
                        </div>
                        <div className="stat-label">Average Reliability</div>
                      </div>
                      <div className="stat-card">
                        <div className="stat-value" style={{ color: 'var(--accent-warning)' }}>{analysis.reliability.totalFlagged}</div>
                        <div className="stat-label">Flagged Responses</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {[
                        { label: 'Excellent (≥90%)', count: analysis.reliability.distribution.excellent, color: '#10b981' },
                        { label: 'Good (70-89%)', count: analysis.reliability.distribution.good, color: '#06b6d4' },
                        { label: 'Questionable (40-69%)', count: analysis.reliability.distribution.questionable, color: '#f59e0b' },
                        { label: 'Unreliable (<40%)', count: analysis.reliability.distribution.unreliable, color: '#ef4444' },
                      ].map(item => (
                        <div key={item.label} className="reliability-stat">
                          <div className="dot" style={{ background: item.color }}></div>
                          <span style={{ flex: 1 }}>{item.label}</span>
                          <strong>{item.count}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="chart-container" style={{ marginBottom: 0 }}>
                    <h3>Response Quality Distribution</h3>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie data={reliabilityChartData} cx="50%" cy="50%" innerRadius={50} outerRadius={90} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                          {reliabilityChartData.map((entry, i) => (<Cell key={i} fill={entry.color} />))}
                        </Pie>
                        <Tooltip contentStyle={{ background: '#151d2e', border: '1px solid rgba(6,182,212,0.2)', borderRadius: '8px', color: '#e8edf5' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Flagged Responses */}
              {analysis.reliability.details.filter(r => r.score < 0.7).length > 0 && (
                <div className="reliability-panel">
                  <h3>⚠️ Flagged Responses ({analysis.reliability.details.filter(r => r.score < 0.7).length})</h3>
                  {analysis.reliability.details.filter(r => r.score < 0.7).sort((a, b) => a.score - b.score).slice(0, 15).map(r => (
                    <div key={r.responseId} className="reliability-flag">
                      <span style={{ fontWeight: 700, color: r.score < 0.4 ? 'var(--accent-danger)' : 'var(--accent-warning)', minWidth: '45px' }}>
                        {Math.round(r.score * 100)}%
                      </span>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
                          Response #{r.responseId} · Mean: {r.mean} · StdDev: {r.stdDev} · Unique values: {r.uniqueValues}
                        </div>
                        {r.flags.map((flag, i) => (
                          <span key={i} style={{ display: 'block', fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>• {flag}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ==================== AI INSIGHTS TAB ==================== */}
          {activeTab === 'insights' && (
            <div className="ai-insight-panel">
              <h3>🧠 AI Insight Engine</h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
                Automated analysis explaining why COs are low, with human-readable explanations and actionable improvement suggestions.
              </p>
              {analysis.aiInsights?.map((insight, idx) => (
                <div key={idx} className={`insight-card ${insight.priority}`}>
                  <div className="insight-header">
                    <span className="icon">{insight.icon}</span>
                    <span className="title">{insight.title}</span>
                    <span className="priority-badge">
                      <span className={`badge ${
                        insight.priority === 'critical' ? 'badge-danger' :
                        insight.priority === 'high' ? 'badge-warning' :
                        insight.priority === 'medium' ? 'badge-info' :
                        insight.priority === 'info' ? 'badge-cyan' : 'badge-success'
                      }`}>{insight.priority}</span>
                    </span>
                  </div>
                  <div className="insight-body">
                    <p>{insight.description}</p>
                    {insight.actions && (
                      <div className="insight-actions">
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent-primary)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          Recommended Actions:
                        </div>
                        {insight.actions.map((action, ai) => (
                          <div key={ai} className="insight-action">
                            <span className="action-category">{action.category}</span>
                            <span className="action-text">{action.action}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {insight.questions && (
                      <div style={{ marginTop: '12px' }}>
                        {insight.questions.map((q, qi) => (
                          <div key={qi} style={{ padding: '8px 12px', background: 'rgba(6,182,212,0.05)', borderRadius: '6px', marginTop: '6px', fontSize: '0.8125rem' }}>
                            <div style={{ fontWeight: 600, marginBottom: '4px' }}>{q.question} <span className="badge badge-info" style={{ marginLeft: '8px' }}>{q.co}</span></div>
                            <div style={{ color: 'var(--text-muted)' }}>Rating: {q.rating}/5 — {q.suggestion}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {(!analysis.aiInsights || analysis.aiInsights.length === 0) && (
                <div className="empty-state"><h3>No insights generated</h3><p>Not enough data to generate meaningful insights.</p></div>
              )}
            </div>
          )}

          {/* ==================== DETAILS TAB ==================== */}
          {activeTab === 'details' && (
            <>
              <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📋 CO Attainment Details</h3>
              <div className="grid-2 mb-24">
                {analysis.coAttainment.map(co => (
                  <div key={co.id} className="card">
                    <div className="flex-between mb-12">
                      <strong>{co.code}</strong>
                      <span className={`badge ${co.attained ? 'badge-success' : 'badge-danger'}`}>
                        {co.attained ? '✅ Attained' : '❌ Not Attained'}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>{co.description}</p>
                    <div className="flex-between mb-12" style={{ fontSize: '0.875rem' }}>
                      <span>Raw: <strong>{co.averageRating}/5</strong></span>
                      <span>Weighted: <strong>{co.weightedAverageRating}/5</strong></span>
                      <span style={{ fontWeight: 700, color: co.attained ? 'var(--accent-success)' : 'var(--accent-danger)' }}>{co.percentageScore}%</span>
                    </div>
                    <div className="progress-bar">
                      <div className={`progress-fill ${co.attained ? 'success' : 'danger'}`} style={{ width: `${Math.min(co.percentageScore, 100)}%` }}></div>
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📝 Detailed Question Analysis</h3>
              <div className="data-table-wrapper mb-24">
                <table className="data-table">
                  <thead>
                    <tr><th>#</th><th>Question</th><th>CO</th><th>Raw</th><th>Weighted</th><th>Score</th><th>Distribution</th></tr>
                  </thead>
                  <tbody>
                    {analysis.questionAnalysis.map(q => (
                      <tr key={q.questionId}>
                        <td>{q.questionOrder}</td>
                        <td style={{ maxWidth: '280px', color: 'var(--text-primary)' }}>{q.questionText}</td>
                        <td><span className="badge badge-info">{q.courseOutcome.code}</span></td>
                        <td style={{ fontWeight: 700 }}>{q.averageRating}</td>
                        <td style={{ fontWeight: 700, color: 'var(--accent-info)' }}>{q.weightedAverageRating}</td>
                        <td style={{ fontWeight: 700, color: q.percentageScore >= 75 ? 'var(--accent-success)' : 'var(--accent-danger)' }}>{q.percentageScore}%</td>
                        <td>
                          <div className="flex-row gap-8" style={{ fontSize: '0.6875rem' }}>
                            {[1,2,3,4,5].map(r => (<span key={r} style={{ color: RATING_COLORS[r] }}>{r}★:{q.distribution[r]}</span>))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {analysis.suggestions.length > 0 && (
                <>
                  <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>💡 Improvement Suggestions</h3>
                  {analysis.suggestions.map((s, i) => (
                    <div key={i} className="suggestion-card">
                      <div className="suggestion-type">{s.area ? `CO: ${s.area}` : 'Question'}</div>
                      <p>{s.suggestion}</p>
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}

      {!selectedFormId && !loading && (
        <div className="empty-state">
          <div style={{ fontSize: '3rem' }}>📊</div>
          <h3>Select a feedback form</h3>
          <p>Choose a form from the dropdown above to view its report and analysis.</p>
        </div>
      )}
    </div>
  );
}

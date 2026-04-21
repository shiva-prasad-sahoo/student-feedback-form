import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import api from '../../utils/api';

const RATING_COLORS = { 1: '#ef4444', 2: '#f59e0b', 3: '#eab308', 4: '#10b981', 5: '#06b6d4' };

export default function FacultyAnalysis() {
  const { formId } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showInsights, setShowInsights] = useState(false);

  useEffect(() => { loadAnalysis(); }, [formId]);

  const loadAnalysis = async () => {
    try { const data = await api.get(`/analysis/form/${formId}`); setAnalysis(data); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  if (loading) return <div className="spinner"></div>;
  if (!analysis) return <div className="alert alert-error">Analysis not found.</div>;

  const coChartData = analysis.coAttainment.map(co => ({ name: co.code, percentage: co.percentageScore, weighted: co.weightedPercentageScore, threshold: co.threshold }));
  const overallDistribution = [];
  for (let r = 1; r <= 5; r++) {
    const count = analysis.questionAnalysis.reduce((sum, q) => sum + (q.distribution[r] || 0), 0);
    overallDistribution.push({ name: `${r} Star`, value: count, rating: r });
  }

  return (
    <div>
      <div className="page-header">
        <button className="btn btn-secondary btn-sm mb-12" onClick={() => navigate('/faculty')}>← Back</button>
        <h2>{analysis.formTitle}</h2>
        <p>{analysis.subject.name} ({analysis.subject.code}) — {analysis.course.name}</p>
      </div>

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
          <div className="stat-value">{analysis.coAttainment.filter(c => c.attained).length}/{analysis.coAttainment.length}</div>
          <div className="stat-label">COs Attained</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: analysis.reliability?.averageScore >= 0.7 ? 'var(--accent-success)' : 'var(--accent-warning)' }}>
            {Math.round((analysis.reliability?.averageScore || 0) * 100)}%
          </div>
          <div className="stat-label">Reliability Score</div>
        </div>
      </div>

      {/* Toggle AI Insights */}
      <div className="mb-24">
        <button className="btn btn-primary" onClick={() => setShowInsights(!showInsights)}>
          🧠 {showInsights ? 'Hide' : 'Show'} AI Insights & Reliability
        </button>
      </div>

      {showInsights && (
        <>
          {/* Reliability Summary */}
          {analysis.reliability && (
            <div className="reliability-panel">
              <h3>🛡️ Response Reliability</h3>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
                {[
                  { label: 'Excellent', count: analysis.reliability.distribution.excellent, color: '#10b981' },
                  { label: 'Good', count: analysis.reliability.distribution.good, color: '#06b6d4' },
                  { label: 'Questionable', count: analysis.reliability.distribution.questionable, color: '#f59e0b' },
                  { label: 'Unreliable', count: analysis.reliability.distribution.unreliable, color: '#ef4444' },
                ].map(item => (
                  <div key={item.label} className="reliability-stat">
                    <div className="dot" style={{ background: item.color }}></div>
                    <span>{item.label}: <strong>{item.count}</strong></span>
                  </div>
                ))}
              </div>
              {analysis.reliability.totalFlagged > 0 && (
                <div className="alert alert-warning" style={{ marginBottom: 0 }}>
                  ⚠️ {analysis.reliability.totalFlagged} response(s) flagged as potentially unreliable. Weighted scores adjust for this.
                </div>
              )}
            </div>
          )}

          {/* AI Insights */}
          {analysis.aiInsights?.length > 0 && (
            <div className="ai-insight-panel">
              <h3>🧠 AI-Generated Insights</h3>
              {analysis.aiInsights.map((insight, idx) => (
                <div key={idx} className={`insight-card ${insight.priority}`}>
                  <div className="insight-header">
                    <span className="icon">{insight.icon}</span>
                    <span className="title">{insight.title}</span>
                    <span className="priority-badge">
                      <span className={`badge ${
                        insight.priority === 'critical' ? 'badge-danger' :
                        insight.priority === 'high' ? 'badge-warning' :
                        insight.priority === 'medium' ? 'badge-info' : 'badge-success'
                      }`}>{insight.priority}</span>
                    </span>
                  </div>
                  <div className="insight-body">
                    <p>{insight.description}</p>
                    {insight.actions && (
                      <div className="insight-actions">
                        {insight.actions.map((a, ai) => (
                          <div key={ai} className="insight-action">
                            <span className="action-category">{a.category}</span>
                            <span className="action-text">{a.action}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Charts */}
      <div className="grid-2 mb-24">
        <div className="chart-container">
          <h3>📊 CO Attainment (Raw vs Weighted)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={coChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,153,176,0.1)" />
              <XAxis dataKey="name" stroke="#8b99b0" fontSize={12} />
              <YAxis stroke="#8b99b0" fontSize={12} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#151d2e', border: '1px solid rgba(6,182,212,0.2)', borderRadius: '8px', color: '#e8edf5' }} />
              <Legend />
              <Bar dataKey="percentage" name="Raw %" fill="#06b6d4" radius={[4,4,0,0]} />
              <Bar dataKey="weighted" name="Weighted %" fill="#6366f1" radius={[4,4,0,0]} />
              <Bar dataKey="threshold" fill="rgba(239,68,68,0.3)" name="Threshold" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-container">
          <h3>🥧 Overall Rating Distribution</h3>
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

      {/* CO Details */}
      <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📋 CO Attainment Details</h3>
      <div className="grid-2 mb-24">
        {analysis.coAttainment.map(co => (
          <div key={co.id} className="card">
            <div className="flex-between mb-12">
              <strong style={{ fontSize: '1rem' }}>{co.code}</strong>
              <span className={`badge ${co.attained ? 'badge-success' : 'badge-danger'}`}>
                {co.attained ? 'Attained' : 'Not Attained'}
              </span>
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>{co.description}</p>
            <div className="flex-between mb-12" style={{ fontSize: '0.8125rem' }}>
              <span>Raw: <strong>{co.percentageScore}%</strong></span>
              <span>Weighted: <strong style={{ color: 'var(--accent-info)' }}>{co.weightedPercentageScore}%</strong></span>
              <span style={{ color: 'var(--text-muted)' }}>Threshold: {co.threshold}%</span>
            </div>
            <div className="progress-bar">
              <div className={`progress-fill ${co.attained ? 'success' : 'danger'}`} style={{ width: `${Math.min(co.percentageScore, 100)}%` }}></div>
            </div>
          </div>
        ))}
      </div>

      {/* Question Table */}
      <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📝 Question-wise Analysis</h3>
      <div className="data-table-wrapper mb-24">
        <table className="data-table">
          <thead><tr><th>#</th><th>Question</th><th>CO</th><th>Raw</th><th>Weighted</th><th>Score %</th><th>Responses</th></tr></thead>
          <tbody>
            {analysis.questionAnalysis.map(q => (
              <tr key={q.questionId}>
                <td>{q.questionOrder}</td>
                <td style={{ maxWidth: '300px', color: 'var(--text-primary)' }}>{q.questionText}</td>
                <td><span className="badge badge-info">{q.courseOutcome.code}</span></td>
                <td style={{ fontWeight: 600 }}>{q.averageRating}/5</td>
                <td style={{ fontWeight: 600, color: 'var(--accent-info)' }}>{q.weightedAverageRating}/5</td>
                <td><span style={{ color: q.percentageScore >= 75 ? 'var(--accent-success)' : 'var(--accent-danger)', fontWeight: 600 }}>{q.percentageScore}%</span></td>
                <td>{q.totalAnswers}</td>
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
              <div className="suggestion-type">{s.area ? `CO: ${s.area}` : `Question: ${s.courseOutcome}`}</div>
              <p>{s.suggestion}</p>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

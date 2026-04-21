import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';

export default function StudentDashboard() {
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadForms();
  }, []);

  const loadForms = async () => {
    try {
      const data = await api.get('/feedback/forms');
      setForms(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const pendingForms = forms.filter(f => !f.hasSubmitted);
  const submittedForms = forms.filter(f => f.hasSubmitted);

  if (loading) return <div className="spinner"></div>;

  return (
    <div>
      <div className="page-header">
        <h2>Student Dashboard</h2>
        <p>View and submit feedback for your courses</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-primary-glow)', color: 'var(--accent-primary)' }}>📝</div>
          <div className="stat-value">{pendingForms.length}</div>
          <div className="stat-label">Pending Feedback</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-success-glow)', color: 'var(--accent-success)' }}>✅</div>
          <div className="stat-value">{submittedForms.length}</div>
          <div className="stat-label">Submitted</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(59,130,246,0.15)', color: 'var(--accent-info)' }}>📚</div>
          <div className="stat-value">{forms.length}</div>
          <div className="stat-label">Total Forms</div>
        </div>
      </div>

      {pendingForms.length > 0 && (
        <>
          <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>⏳ Pending Feedback</h3>
          <div className="grid-2 mb-24">
            {pendingForms.map(form => (
              <div key={form.id} className="card" style={{ cursor: 'pointer' }} onClick={() => navigate(`/student/feedback/${form.id}`)}>
                <div className="flex-between mb-12">
                  <span className="badge badge-warning">Pending</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{form.questions?.length || 0} questions</span>
                </div>
                <h3 style={{ fontSize: '1rem', marginBottom: '4px' }}>{form.title}</h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                  {form.subject?.name} — {form.subject?.course?.name}
                </p>
                {form.description && (
                  <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{form.description}</p>
                )}
                <button className="btn btn-primary btn-sm mt-12">Fill Feedback →</button>
              </div>
            ))}
          </div>
        </>
      )}

      {submittedForms.length > 0 && (
        <>
          <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>✅ Submitted Feedback</h3>
          <div className="grid-2">
            {submittedForms.map(form => (
              <div key={form.id} className="card" style={{ opacity: 0.7 }}>
                <div className="flex-between mb-12">
                  <span className="badge badge-success">Submitted</span>
                </div>
                <h3 style={{ fontSize: '1rem', marginBottom: '4px' }}>{form.title}</h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                  {form.subject?.name} — {form.subject?.course?.name}
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {forms.length === 0 && (
        <div className="empty-state">
          <h3>No feedback forms available</h3>
          <p>Check back later for new feedback forms.</p>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';

export default function FacultyDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const result = await api.get('/analysis/faculty-dashboard');
      setData(result);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="spinner"></div>;

  return (
    <div>
      <div className="page-header">
        <h2>Faculty Dashboard</h2>
        <p>View feedback results and CO attainment for your subjects</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-primary-glow)', color: 'var(--accent-primary)' }}>📚</div>
          <div className="stat-value">{data?.subjects?.length || 0}</div>
          <div className="stat-label">Assigned Subjects</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-success-glow)', color: 'var(--accent-success)' }}>📝</div>
          <div className="stat-value">{data?.subjects?.reduce((s, sub) => s + sub.totalForms, 0) || 0}</div>
          <div className="stat-label">Total Forms</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(59,130,246,0.15)', color: 'var(--accent-info)' }}>👨‍🎓</div>
          <div className="stat-value">{data?.subjects?.reduce((s, sub) => s + sub.totalResponses, 0) || 0}</div>
          <div className="stat-label">Total Responses</div>
        </div>
      </div>

      <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>Your Subjects</h3>

      {data?.subjects?.length === 0 && (
        <div className="empty-state">
          <h3>No subjects assigned</h3>
          <p>Contact the admin to get assigned to subjects.</p>
        </div>
      )}

      <div className="grid-2">
        {data?.subjects?.map(subject => (
          <div key={subject.id} className="card">
            <div className="flex-between mb-12">
              <span className="badge badge-info">{subject.code}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Semester {subject.semester}</span>
            </div>
            <h3 style={{ fontSize: '1.0625rem', marginBottom: '4px' }}>{subject.name}</h3>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
              {subject.course?.name}
            </p>

            <div className="flex-row gap-24 mb-12" style={{ fontSize: '0.8125rem' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>COs: </span>
                <strong>{subject.courseOutcomes?.length || 0}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Forms: </span>
                <strong>{subject.totalForms}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Responses: </span>
                <strong>{subject.totalResponses}</strong>
              </div>
            </div>

            {subject.feedbackForms?.map(form => (
              <div key={form.id} style={{ padding: '10px 14px', background: 'var(--bg-input)', borderRadius: 'var(--radius-sm)', marginBottom: '8px' }}>
                <div className="flex-between">
                  <span style={{ fontSize: '0.8125rem', fontWeight: 500 }}>{form.title}</span>
                  <span className="badge badge-success">{form._count?.responses || 0} responses</span>
                </div>
                <button
                  className="btn btn-primary btn-sm mt-12"
                  onClick={() => navigate(`/faculty/analysis/${form.id}`)}
                  disabled={!form._count?.responses}
                >
                  View Analysis →
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

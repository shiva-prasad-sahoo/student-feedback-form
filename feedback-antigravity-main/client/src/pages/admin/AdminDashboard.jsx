import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/api';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const result = await api.get('/analysis/dashboard');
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
        <h2>Admin Dashboard</h2>
        <p>System overview and quick actions</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-primary-glow)', color: 'var(--accent-primary)' }}>🎓</div>
          <div className="stat-value">{data?.stats?.totalStudents || 0}</div>
          <div className="stat-label">Students</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-success-glow)', color: 'var(--accent-success)' }}>👨‍🏫</div>
          <div className="stat-value">{data?.stats?.totalFaculty || 0}</div>
          <div className="stat-label">Faculty</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(59,130,246,0.15)', color: 'var(--accent-info)' }}>📚</div>
          <div className="stat-value">{data?.stats?.totalSubjects || 0}</div>
          <div className="stat-label">Subjects</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--accent-warning-glow)', color: 'var(--accent-warning)' }}>📝</div>
          <div className="stat-value">{data?.stats?.activeForms || 0}</div>
          <div className="stat-label">Active Forms</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'rgba(236,72,153,0.15)', color: '#ec4899' }}>📊</div>
          <div className="stat-value">{data?.stats?.totalResponses || 0}</div>
          <div className="stat-label">Total Responses</div>
        </div>
      </div>

      {/* Quick Actions */}
      <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>⚡ Quick Actions</h3>
      <div className="grid-3 mb-24">
        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: '32px' }} onClick={() => navigate('/admin/forms')}>
          <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📝</div>
          <h4>Manage Forms</h4>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Create & manage feedback forms</p>
        </div>
        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: '32px' }} onClick={() => navigate('/admin/upload')}>
          <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📤</div>
          <h4>Import Data</h4>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Upload spreadsheets or scan folder</p>
        </div>
        <div className="card" style={{ cursor: 'pointer', textAlign: 'center', padding: '32px' }} onClick={() => navigate('/admin/reports')}>
          <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📈</div>
          <h4>View Reports</h4>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>Analysis & CO attainment reports</p>
        </div>
      </div>

      {/* Recent Forms */}
      <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📋 Recent Feedback Forms</h3>
      {data?.recentForms?.length > 0 ? (
        <div className="data-table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Form Title</th>
                <th>Subject</th>
                <th>Course</th>
                <th>Responses</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.recentForms.map(form => (
                <tr key={form.id}>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{form.title}</td>
                  <td>{form.subject?.name}</td>
                  <td>{form.subject?.course?.name}</td>
                  <td><span className="badge badge-info">{form._count?.responses || 0}</span></td>
                  <td>
                    <button className="btn btn-primary btn-sm" onClick={() => navigate(`/admin/reports/${form.id}`)}>
                      View Report
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state"><h3>No forms created yet</h3></div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('email'); // 'email' or 'regNo'
  const [form, setForm] = useState({ email: '', password: '', registrationNumber: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const credentials = mode === 'regNo'
        ? { registrationNumber: form.registrationNumber, password: form.password }
        : { email: form.email, password: form.password };
      const user = await login(credentials);
      navigate(`/${user.role.toLowerCase()}`);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>FeedbackIQ</h1>
        <p className="subtitle">University Feedback & CO Analysis System</p>

        {error && <div className="alert alert-error">⚠️ {error}</div>}

        <div className="flex-row mb-24" style={{ justifyContent: 'center' }}>
          <button
            className={`btn ${mode === 'email' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            onClick={() => setMode('email')}
            type="button"
          >
            Email Login
          </button>
          <button
            className={`btn ${mode === 'regNo' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            onClick={() => setMode('regNo')}
            type="button"
          >
            Registration No.
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === 'email' ? (
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                id="login-email"
                className="form-input"
                type="email"
                placeholder="you@university.edu"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label">Registration Number</label>
              <input
                id="login-regno"
                className="form-input"
                type="text"
                placeholder="REG2026001"
                value={form.registrationNumber}
                onChange={e => setForm({ ...form, registrationNumber: e.target.value })}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              id="login-password"
              className="form-input"
              type="password"
              placeholder="Enter your password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <button
            id="login-submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%', justifyContent: 'center', marginTop: '8px' }}
            type="submit"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: '32px', padding: '16px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          <strong style={{ color: 'var(--text-secondary)' }}>Demo Credentials</strong> (password: password123)
          <div style={{ marginTop: '8px', display: 'grid', gap: '4px' }}>
            <span>👨‍💼 Admin: admin@university.edu</span>
            <span>👨‍🏫 Faculty: prof.sharma@university.edu</span>
            <span>🎓 Student: student1@university.edu</span>
          </div>
        </div>
      </div>
    </div>
  );
}

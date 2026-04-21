import { useState, useEffect } from 'react';
import api from '../../utils/api';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState({ email: '', password: '', name: '', role: 'STUDENT', registrationNumber: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    try {
      const data = await api.get('/users');
      setUsers(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const createUser = async () => {
    setError('');
    try {
      if (!form.email || !form.password || !form.name) {
        setError('Email, password, and name are required.');
        return;
      }
      await api.post('/auth/register', form);
      setShowModal(false);
      setForm({ email: '', password: '', name: '', role: 'STUDENT', registrationNumber: '' });
      setSuccess('User created!');
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); }
  };

  const deleteUser = async (id) => {
    if (!confirm('Delete this user?')) return;
    try {
      await api.delete(`/users/${id}`);
      loadUsers();
    } catch (err) { setError(err.message); }
  };

  const filtered = filter ? users.filter(u => u.role === filter) : users;

  if (loading) return <div className="spinner"></div>;

  return (
    <div>
      <div className="page-header">
        <div className="flex-between">
          <div>
            <h2>User Management</h2>
            <p>Manage students, faculty, and administrators</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Add User</button>
        </div>
      </div>

      {success && <div className="alert alert-success">✅ {success}</div>}
      {error && <div className="alert alert-error">⚠️ {error}</div>}

      <div className="actions-bar">
        {['', 'STUDENT', 'FACULTY', 'ADMIN'].map(role => (
          <button key={role} className={`btn btn-sm ${filter === role ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setFilter(role)}>
            {role || 'All'} {role ? `(${users.filter(u => u.role === role).length})` : `(${users.length})`}
          </button>
        ))}
      </div>

      <div className="data-table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Reg No.</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(u => (
              <tr key={u.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <span className={`badge ${u.role === 'ADMIN' ? 'badge-danger' : u.role === 'FACULTY' ? 'badge-warning' : 'badge-info'}`}>
                    {u.role}
                  </span>
                </td>
                <td>{u.registrationNumber || '—'}</td>
                <td style={{ fontSize: '0.8125rem' }}>{new Date(u.createdAt).toLocaleDateString()}</td>
                <td>
                  <button className="btn btn-danger btn-sm" onClick={() => deleteUser(u.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal-content">
            <div className="modal-header"><h3>Add New User</h3><button className="modal-close" onClick={() => setShowModal(false)}>×</button></div>
            {error && <div className="alert alert-error">⚠️ {error}</div>}
            <div className="form-group">
              <label className="form-label">Name</label>
              <input className="form-input" placeholder="Full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input className="form-input" type="email" placeholder="user@university.edu" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" placeholder="Temporary password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-select" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                <option value="STUDENT">Student</option>
                <option value="FACULTY">Faculty</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            {form.role === 'STUDENT' && (
              <div className="form-group">
                <label className="form-label">Registration Number</label>
                <input className="form-input" placeholder="e.g., REG2026001" value={form.registrationNumber} onChange={e => setForm({ ...form, registrationNumber: e.target.value })} />
              </div>
            )}
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createUser}>Create User</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

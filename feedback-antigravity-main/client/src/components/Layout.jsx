import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const navConfig = {
  STUDENT: [
    { path: '/student', label: 'Dashboard', icon: '📊' },
  ],
  FACULTY: [
    { path: '/faculty', label: 'Dashboard', icon: '📊' },
  ],
  ADMIN: [
    { path: '/admin', label: 'Dashboard', icon: '📊' },
    { path: '/admin/forms', label: 'Feedback Forms', icon: '📝' },
    { path: '/admin/courses', label: 'Courses & COs', icon: '📚' },
    { path: '/admin/users', label: 'Users', icon: '👥' },
    { path: '/admin/upload', label: 'Import Data', icon: '📤' },
    { path: '/admin/reports', label: 'Reports', icon: '📈' },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const links = navConfig[user.role] || [];
  const initials = user.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h1>FeedbackIQ</h1>
          <p>{user.role} Portal</p>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-title">Navigation</div>
          {links.map(link => (
            <NavLink
              key={link.path}
              to={link.path}
              end={link.path === `/${user.role.toLowerCase()}`}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <span>{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{initials}</div>
            <div className="user-details">
              <div className="name">{user.name}</div>
              <div className="role">{user.role}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>
            🚪 Sign Out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

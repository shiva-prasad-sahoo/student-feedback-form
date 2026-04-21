import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import StudentDashboard from './pages/student/StudentDashboard';
import StudentFeedback from './pages/student/StudentFeedback';
import FacultyDashboard from './pages/faculty/FacultyDashboard';
import FacultyAnalysis from './pages/faculty/FacultyAnalysis';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminForms from './pages/admin/AdminForms';
import AdminCourses from './pages/admin/AdminCourses';
import AdminUsers from './pages/admin/AdminUsers';
import AdminUpload from './pages/admin/AdminUpload';
import AdminReports from './pages/admin/AdminReports';
import Layout from './components/Layout';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    // Redirect to role-specific dashboard
    const dashboardMap = { STUDENT: '/student', FACULTY: '/faculty', ADMIN: '/admin' };
    return <Navigate to={dashboardMap[user.role] || '/login'} replace />;
  }

  return children;
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner"></div>
        <p>Loading FeedbackIQ...</p>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={`/${user.role.toLowerCase()}`} replace /> : <Login />} />

      {/* Student Routes */}
      <Route path="/student" element={<ProtectedRoute roles={['STUDENT']}><Layout /></ProtectedRoute>}>
        <Route index element={<StudentDashboard />} />
        <Route path="feedback/:formId" element={<StudentFeedback />} />
      </Route>

      {/* Faculty Routes */}
      <Route path="/faculty" element={<ProtectedRoute roles={['FACULTY']}><Layout /></ProtectedRoute>}>
        <Route index element={<FacultyDashboard />} />
        <Route path="analysis/:formId" element={<FacultyAnalysis />} />
      </Route>

      {/* Admin Routes */}
      <Route path="/admin" element={<ProtectedRoute roles={['ADMIN']}><Layout /></ProtectedRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="forms" element={<AdminForms />} />
        <Route path="courses" element={<AdminCourses />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="upload" element={<AdminUpload />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="reports/:formId" element={<AdminReports />} />
      </Route>

      {/* Default redirect */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

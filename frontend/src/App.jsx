import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import TeacherDashboard from './pages/TeacherDashboard';
import TeacherCourses from './pages/TeacherCourses';
import TeacherSession from './pages/TeacherSession';
import TeacherReports from './pages/TeacherReports';
import StudentDashboard from './pages/StudentDashboard';
import StudentCourses from './pages/StudentCourses';
import StudentScan from './pages/StudentScan';
import StudentHistory from './pages/StudentHistory';
import Classroom from './pages/Classroom';
import Routine from './pages/Routine';
import Leave from './pages/Leave';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Messages from './pages/Messages';
import Campus from './pages/Campus';
import Canteen from './pages/Canteen';
import Tools from './pages/Tools';
import ManageUsers from './pages/ManageUsers';
import { useLanguage } from './context/LanguageContext';
import { roleHome } from './services/roleHome';
import Loading from './components/Loading';

function HomeRedirect() {
  const { t } = useLanguage();
  const { user, loading } = useAuth();
  if (loading) return <div className="mx-auto max-w-3xl p-6 sm:p-10"><Loading /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={roleHome(user.role)} replace />;
}

// Pages shared by both roles (the page itself adapts to the role).
const sharedRoutes = (
  <>
    <Route path="classroom" element={<Classroom />} />
    <Route path="routine" element={<Routine />} />
    <Route path="leave" element={<Leave />} />
    <Route path="notifications" element={<Notifications />} />
    <Route path="messages" element={<Messages />} />
    <Route path="campus" element={<Campus />} />
    <Route path="canteen" element={<Canteen />} />
    <Route path="profile" element={<Profile />} />
  </>
);

export default function App() {
  const { t } = useLanguage();
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/teacher" element={<ProtectedRoute role="teacher"><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<TeacherDashboard />} />
        <Route path="courses" element={<TeacherCourses />} />
        <Route path="session" element={<TeacherSession />} />
        <Route path="reports" element={<TeacherReports />} />
        <Route path="users" element={<ManageUsers />} />
        {sharedRoutes}
      </Route>

      {/* Canteen manager: canteen management + profile only. */}
      <Route path="/canteen" element={<ProtectedRoute role="canteen"><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<Canteen />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      <Route path="/student" element={<ProtectedRoute role="student"><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<StudentDashboard />} />
        <Route path="courses" element={<StudentCourses />} />
        <Route path="scan" element={<StudentScan />} />
        <Route path="history" element={<StudentHistory />} />
        <Route path="tools" element={<Tools />} />
        {sharedRoutes}
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

import { Routes, Route, Navigate } from 'react-router';
import { AuthProvider } from './context/AuthProvider';
import { useAuth } from './context/authContext';
import { GuestRoute, ProtectedRoute } from './components/RouteGuards';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';

// temporary home until the dashboard is in
function Home() {
  const { user, logout } = useAuth();
  return (
    <main className="page">
      <h1>Hi {user?.name}</h1>
      <button className="btn btn-ghost" onClick={logout}>
        Log out
      </button>
    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
        <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

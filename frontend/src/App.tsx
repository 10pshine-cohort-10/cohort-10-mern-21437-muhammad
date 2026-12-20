import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import { AuthProvider } from './context/AuthProvider';
import { AppShell } from './components/AppShell';
import { GuestRoute, ProtectedRoute } from './components/RouteGuards';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import NotesPage from './pages/NotesPage';
import ProfilePage from './pages/ProfilePage';

// the rich text editor is the heaviest dependency, only load it when someone opens a note
const NoteEditorPage = lazy(() => import('./pages/NoteEditorPage'));

function PageSpinner() {
  return (
    <div className="center" aria-label="Loading">
      <div className="spinner" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
        <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/notes" element={<NotesPage />} />
          <Route path="/notes/new" element={<Suspense fallback={<PageSpinner />}><NoteEditorPage /></Suspense>} />
          <Route path="/notes/:id" element={<Suspense fallback={<PageSpinner />}><NoteEditorPage /></Suspense>} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

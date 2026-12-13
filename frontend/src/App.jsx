import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Navbar from './components/Navbar.jsx';
import Problems from './pages/Problems.jsx';
import ProblemDetail from './pages/ProblemDetail.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Admin from './pages/Admin.jsx';
import ProblemForm from './pages/ProblemForm.jsx';
import Contests from './pages/Contests.jsx';
import ContestDetail from './pages/ContestDetail.jsx';
import ContestForm from './pages/ContestForm.jsx';
import StudyPlans from './pages/StudyPlans.jsx';
import StudyPlanDetail from './pages/StudyPlanDetail.jsx';
import Leaderboards from './pages/Leaderboards.jsx';

function Guard({ children, admin }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <p className="p-8 text-mute">Loading…</p>;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Problems />} />
        <Route path="/problems/:slug" element={<ProblemDetail />} />
        <Route path="/contests" element={<Contests />} />
        <Route path="/contests/:slug" element={<ContestDetail />} />
        <Route path="/contests/:slug/problems/:problemSlug" element={<ProblemDetail />} />
        <Route path="/study-plans" element={<StudyPlans />} />
        <Route path="/study-plans/:slug" element={<StudyPlanDetail />} />
        <Route path="/leaderboards" element={<Leaderboards />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
        <Route path="/admin" element={<Guard admin><Admin /></Guard>} />
        <Route path="/admin/contests" element={<Guard admin><ContestForm /></Guard>} />
        <Route path="/admin/contests/new" element={<Guard admin><ContestForm newContest /></Guard>} />
        <Route path="/admin/contests/:id" element={<Guard admin><ContestForm /></Guard>} />
        <Route path="/admin/new" element={<Guard admin><ProblemForm /></Guard>} />
        <Route path="/admin/:id" element={<Guard admin><ProblemForm /></Guard>} />
        <Route path="*" element={<p className="p-8 text-mute">Page not found.</p>} />
      </Routes>
    </>
  );
}

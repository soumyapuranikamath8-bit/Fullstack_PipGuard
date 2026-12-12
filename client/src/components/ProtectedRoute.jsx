
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = () => {
  const { user, loading, authError, fetchUser } = useAuth();

  if (loading) {
    return <div className="loading-screen">Loading PipGuard...</div>;
  }

  if (authError) {
    return (
      <div className="loading-screen" role="alert">
        <p>Unable to verify your session. Check your connection and try again.</p>
        <button type="button" onClick={fetchUser}>Retry</button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;

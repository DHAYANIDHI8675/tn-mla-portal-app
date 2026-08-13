import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from './AdminAuthContext.jsx';

export default function AdminRoute({ children }) {
  const { isAuthenticated, loading } = useAdminAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="admin-route-loader" role="status" aria-live="polite">
        <span className="admin-loader-mark">TN</span>
        <span>Verifying your secure session…</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}


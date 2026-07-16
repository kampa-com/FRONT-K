import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { selectCurrentUser, selectIsAuthenticated } from '@store/slices/authSlice';

/**
 * allowedRoles — белый список: пускаем только эти роли.
 * deniedRoles  — чёрный список: закрываем раздел конкретным ролям, не трогая остальных.
 *
 * Чёрный список нужен там, где раздел исторически открыт всем: перечислять всех
 * разрешённых было бы легко ошибиться и отобрать доступ у тех, кто им уже пользуется.
 */
const ProtectedRoute = ({ children, allowedRoles, deniedRoles }) => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const currentUser = useSelector(selectCurrentUser);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const role = currentUser?.role;

  if (deniedRoles?.length && deniedRoles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles?.length && !allowedRoles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;

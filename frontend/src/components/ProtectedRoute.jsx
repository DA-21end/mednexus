import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/** allowedRoles is optional, e.g. ['DOCTOR', 'NURSE'] */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, isAuthenticated } = useAuth()

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}
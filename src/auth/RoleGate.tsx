import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth, type AppRole } from './AuthContext'

export function RoleHome({ role }: { role: AppRole }) {
  if (role === 'business_owner') return <Navigate to="/owner" replace />
  if (role === 'reviewer') return <Navigate to="/reviewer" replace />
  return <Navigate to="/customer" replace />
}

export function RequireAuth({ roles }: { roles?: AppRole[] }) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <div className="route-loading" role="status">Loading secure workspace…</div>
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!profile) return <div className="route-error" role="alert">Your account profile could not be loaded. Contact the workspace owner.</div>
  if (roles && !roles.includes(profile.role)) return <RoleHome role={profile.role} />
  return <Outlet />
}

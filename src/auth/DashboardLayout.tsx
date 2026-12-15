import { Link, NavLink, useLocation } from 'react-router'
import type { ReactNode } from 'react'
import type { AppRole, UserProfile } from './AuthContext'

export type DashboardNavItem = {
  label: string
  to: string
  anchor?: boolean
}

const roleLabels: Record<AppRole, string> = {
  customer: 'Customer',
  reviewer: 'Reviewer / Assessor',
  business_owner: 'Business Owner',
}

export function DashboardLayout({
  profile,
  onSignOut,
  navigation,
  children,
}: {
  profile: UserProfile
  onSignOut: () => Promise<void>
  navigation: DashboardNavItem[]
  children: ReactNode
}) {
  const location = useLocation()
  const name = profile.display_name.trim() || profile.email
  const initial = name.charAt(0).toLocaleUpperCase() || 'U'

  return <div className="dashboard-layout">
    <aside className="dashboard-sidebar">
      <Link className="dashboard-brand" to="/" aria-label="Waypoint home">
        <span className="dashboard-brand-mark">W</span>
        <span>WAYPOINT<span>.</span></span>
      </Link>
      <div className="dashboard-role-label">
        <span>WORKSPACE</span>
        <strong>{roleLabels[profile.role]}</strong>
      </div>
      <nav className="dashboard-navigation" aria-label={`${roleLabels[profile.role]} navigation`}>
        {navigation.map((item, index) => {
          const number = String(index + 1).padStart(2, '0')
          if (item.anchor) {
            const active = location.hash === item.to
            return <Link
              className={active ? 'dashboard-nav-link is-active' : 'dashboard-nav-link'}
              to={{ pathname: location.pathname, search: location.search, hash: item.to }}
              key={item.label}
              aria-current={active ? 'location' : undefined}
              onClick={() => document.getElementById(item.to.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <span>{number}</span><strong>{item.label}</strong>
            </Link>
          }
          return <NavLink className={({ isActive }) => isActive && !(location.hash && location.pathname === item.to) ? 'dashboard-nav-link is-active' : 'dashboard-nav-link'} to={item.to} end key={item.label}>
            <span>{number}</span><strong>{item.label}</strong>
          </NavLink>
        })}
      </nav>
      <div className="dashboard-sidebar-account">
        <span className="dashboard-avatar" aria-hidden="true">{initial}</span>
        <span className="dashboard-account-copy"><strong>{name}</strong><small>{roleLabels[profile.role]}</small></span>
        <button className="dashboard-signout" onClick={() => void onSignOut()}>Sign out</button>
      </div>
    </aside>
    <div className="dashboard-main">
      <header className="dashboard-topbar">
        <span>Workspace <span aria-hidden="true">/</span> {roleLabels[profile.role]}</span>
        <span className="dashboard-topbar-email">{profile.email}</span>
      </header>
      <main className="dashboard-content">{children}</main>
    </div>
  </div>
}

export function DashboardMetrics({ metrics }: { metrics: Array<{ label: string; value: number; detail?: string }> }) {
  return <section className="dashboard-metrics" aria-label="Workspace summary">
    {metrics.map((metric, index) => <article className="dashboard-metric" key={metric.label}>
      <span className="dashboard-metric-index">{String(index + 1).padStart(2, '0')}</span>
      <span className="dashboard-metric-label">{metric.label}</span>
      <strong>{metric.value.toLocaleString()}</strong>
      {metric.detail && <small>{metric.detail}</small>}
    </article>)}
  </section>
}

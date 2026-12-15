import { Link } from 'react-router'
import { useAuth } from './AuthContext'
import { WorkspaceHeader } from './OwnerInvitePage'

const labels = {
  customer: 'Customer',
  reviewer: 'Reviewer / Assessor',
  business_owner: 'Business Owner',
}

export function WorkspacePage() {
  const { profile, signOut } = useAuth()
  if (!profile) return null
  const isCustomer = profile.role === 'customer'
  return <main className="workspace-page page-grid">
    <WorkspaceHeader name={profile.display_name || profile.email} onSignOut={signOut} />
    <section className="workspace-content">
      <p className="eyebrow"><span>01</span> {labels[profile.role]} workspace</p>
      <h1 className="workspace-title">{isCustomer ? <>Your next move<br /><em>starts here.</em></> : <>Good to have<br /><em>you here.</em></>}</h1>
      <p className="hero-description">{isCustomer ? 'Your customer account is ready. Application intake will be available in the next development unit.' : 'Your account is ready. Role-specific assessment tools are being added in the next development units.'}</p>
      {profile.role === 'business_owner' && <Link className="primary-button invite-link" to="/owner/users">Manage team invitations <span aria-hidden="true">↗</span></Link>}
      <div className="workspace-meta"><span>ACCOUNT</span><span>{profile.email}</span><span>ROLE</span><span>{labels[profile.role]}</span></div>
    </section>
  </main>
}

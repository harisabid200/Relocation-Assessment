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
      <p className="hero-description">{isCustomer ? 'Your customer account is ready. Continue with your relocation assessment from your customer workspace.' : profile.role === 'business_owner' ? 'Manage the assessment team and configure the scoring rubric used for new applications.' : 'Reviewer tools are being prepared for your assessment queue.'}</p>
      {profile.role === 'business_owner' && <div className="owner-action-links"><Link className="primary-button invite-link" to="/owner/rubric">Configure scoring rubric <span aria-hidden="true">↗</span></Link><Link className="secondary-button invite-link" to="/owner/assignments">Manage reviewer assignments</Link><Link className="secondary-button invite-link" to="/owner/users">Manage team invitations</Link></div>}
      <div className="workspace-meta"><span>ACCOUNT</span><span>{profile.email}</span><span>ROLE</span><span>{labels[profile.role]}</span></div>
    </section>
  </main>
}

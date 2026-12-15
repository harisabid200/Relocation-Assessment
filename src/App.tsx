import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router'
import { isSupabaseConfigured } from './lib/supabase'
import { AuthPage, ForgotPasswordPage, UpdatePasswordPage } from './auth/AuthPage'
import { OwnerInvitePage } from './auth/OwnerInvitePage'
import { RequireAuth, RoleHome } from './auth/RoleGate'
import { WorkspacePage } from './auth/WorkspacePage'
import { useAuth } from './auth/AuthContext'
import { CustomerDashboard } from './applications/CustomerDashboard'
import { ApplicationProfileForm } from './applications/ApplicationProfileForm'
import { RubricManagementPage } from './scoring/RubricManagementPage'
import { ReviewerWorkspace } from './review/ReviewerWorkspace'
import { OwnerAssignmentPage } from './review/OwnerAssignmentPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/update-password" element={<UpdatePasswordPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/workspace" element={<WorkspaceRedirect />} />
        </Route>
        <Route element={<RequireAuth roles={['customer']} />}>
          <Route path="/customer" element={<CustomerDashboard />} />
          <Route path="/customer/applications/:applicationId" element={<ApplicationProfileForm />} />
        </Route>
        <Route element={<RequireAuth roles={['reviewer']} />}>
          <Route path="/reviewer" element={<ReviewerWorkspace />} />
          <Route path="/reviewer/applications/:applicationId" element={<ReviewerWorkspace />} />
        </Route>
        <Route element={<RequireAuth roles={['business_owner']} />}>
          <Route path="/owner" element={<WorkspacePage />} />
          <Route path="/owner/users" element={<OwnerInvitePage />} />
          <Route path="/owner/rubric" element={<RubricManagementPage />} />
          <Route path="/owner/assignments" element={<OwnerAssignmentPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function WorkspaceRedirect() {
  const { profile } = useAuth()
  if (!profile) return null
  return <RoleHome role={profile.role} />
}

function LandingPage() {
  return (
    <main className="page-grid">
      <header className="topbar">
        <a className="wordmark" href="#top" aria-label="Waypoint home">
          <span className="wordmark-mark" aria-hidden="true">W</span>
          <span>WAYPOINT<span className="wordmark-period">.</span></span>
        </a>
        <nav className="topnav" aria-label="Main navigation">
          <a href="#approach">Our approach</a>
          <span className="nav-divider" aria-hidden="true" />
          <span className="nav-label">RELOCATION ASSESSMENT</span>
        </nav>
        <div className="landing-actions">
          <div className="connection-state">
          <span className={isSupabaseConfigured ? 'status-dot is-connected' : 'status-dot'} />
          <span>{isSupabaseConfigured ? 'SYSTEM CONNECTED' : 'LOCAL PREVIEW'}</span>
          </div>
          <Link className="header-signin" to="/login">Sign in <span aria-hidden="true">↗</span></Link>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow"><span>01</span> A clearer route forward</p>
          <h1>Make your<br />next move<br /><em>with clarity.</em></h1>
          <p className="hero-description">
            A grounded assessment of relocation pathways, shaped around your profile,
            evidence, and priorities.
          </p>
          <div className="hero-footnote">
            <span className="footnote-rule" />
            <span>Human reviewed. Evidence led.</span>
          </div>
          <Link className="primary-button landing-cta" to="/signup">Start your assessment <span aria-hidden="true">↗</span></Link>
        </div>

        <aside className="route-card" aria-label="How the assessment works">
          <div className="card-topline">
            <span>THE ASSESSMENT</span>
            <span className="card-index">01 — 03</span>
          </div>
          <div className="route-graphic" aria-hidden="true">
            <div className="route-ring ring-one" />
            <div className="route-ring ring-two" />
            <div className="route-ring ring-three" />
            <div className="route-line" />
            <span className="route-node node-start" />
            <span className="route-node node-mid" />
            <span className="route-node node-end" />
            <span className="route-label label-start">YOUR PROFILE</span>
            <span className="route-label label-end">YOUR OPTIONS</span>
            <span className="route-stamp">ASSESS<br />REVIEW<br />DECIDE</span>
          </div>
          <div className="card-caption">
            <span>BUILT AROUND YOUR CIRCUMSTANCES</span>
            <span className="caption-arrow" aria-hidden="true">↗</span>
          </div>
        </aside>
        <div className="hero-number" aria-hidden="true">01</div>
      </section>

      <section className="approach" id="approach">
        <div className="section-heading">
          <p className="eyebrow"><span>02</span> A considered process</p>
          <p className="section-intro">From personal details to a reviewed report, each step is made to be clear.</p>
        </div>
        <div className="steps">
          <article className="step">
            <span className="step-number">01</span>
            <h2>Share your<br />circumstances</h2>
            <p>Tell us about your education, work, family, budget, and supporting documents.</p>
            <span className="step-mark" aria-hidden="true">＋</span>
          </article>
          <article className="step">
            <span className="step-number">02</span>
            <h2>Explore possible<br />pathways</h2>
            <p>Review relevant options across countries, with evidence and source coverage made visible.</p>
            <span className="step-mark" aria-hidden="true">↗</span>
          </article>
          <article className="step">
            <span className="step-number">03</span>
            <h2>Receive a human<br />reviewed report</h2>
            <p>An authorized assessor checks the findings before recommendations are released.</p>
            <span className="step-mark" aria-hidden="true">✓</span>
          </article>
        </div>
      </section>

      <footer className="footer">
        <a className="wordmark footer-wordmark" href="#top">
          <span className="wordmark-mark" aria-hidden="true">W</span>
          <span>WAYPOINT<span className="wordmark-period">.</span></span>
        </a>
        <span>RELOCATION ASSESSMENT PLATFORM</span>
        <span>© 2026 WAYPOINT</span>
      </footer>
    </main>
  )
}

export default App

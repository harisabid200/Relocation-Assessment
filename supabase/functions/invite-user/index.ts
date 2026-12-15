import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function readKeySet(currentName: string, legacyName: string) {
  const current = Deno.env.get(currentName)
  if (current) {
    try {
      const keys = JSON.parse(current) as Record<string, string>
      if (keys.default) return keys.default
    } catch {
      // Continue to the legacy variable for older local/hosted Supabase runtimes.
    }
  }
  return Deno.env.get(legacyName)
}

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'Method not allowed.' })

  const authorization = request.headers.get('Authorization')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const publishableKey = readKeySet('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
  const secretKey = readKeySet('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
  const appSiteUrl = Deno.env.get('APP_SITE_URL')
  if (!authorization?.startsWith('Bearer ') || !supabaseUrl || !publishableKey || !secretKey || !appSiteUrl) {
    return respond(500, { error: 'Invitation service is not configured.' })
  }

  let body: { email?: unknown; role?: unknown }
  try {
    const length = Number(request.headers.get('Content-Length') || 0)
    if (length > 4096) return respond(413, { error: 'Request is too large.' })
    body = await request.json()
  } catch {
    return respond(400, { error: 'Invalid JSON request.' })
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const role = body.role
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return respond(400, { error: 'Enter a valid email address.' })
  }
  if (role !== 'reviewer' && role !== 'business_owner') {
    return respond(400, { error: 'Only reviewer and business owner roles can be invited.' })
  }

  const token = authorization.slice('Bearer '.length)
  const callerClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: callerData, error: callerError } = await callerClient.auth.getUser(token)
  if (callerError || !callerData.user) return respond(401, { error: 'Please sign in again.' })

  const adminClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: callerProfile, error: profileError } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', callerData.user.id)
    .single()
  if (profileError || callerProfile?.role !== 'business_owner') {
    return respond(403, { error: 'Business owner access is required to invite staff.' })
  }

  const { data: invitation, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${appSiteUrl.replace(/\/$/, '')}/login`,
  })
  if (inviteError || !invitation.user) {
    return respond(400, { error: inviteError?.message || 'Invitation could not be created.' })
  }

  const { error: roleError } = await adminClient
    .from('profiles')
    .update({ role })
    .eq('id', invitation.user.id)
  if (roleError) {
    await adminClient.auth.admin.deleteUser(invitation.user.id)
    return respond(500, { error: 'Invitation role could not be assigned. No account was retained.' })
  }

  return respond(200, { invited: true })
})

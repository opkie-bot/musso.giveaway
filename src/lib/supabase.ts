import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Server-only. This module must never be imported by a client component.
// It uses the Supabase secret (service role) key, which bypasses row level security,
// so the database tables have no public (anon) policies at all and every read and
// write goes through the server actions in src/app/actions.ts.
// Set SUPABASE_URL as a Worker variable and SUPABASE_SERVICE_KEY as a Worker secret.
let client: SupabaseClient | null = null

function getClient(): SupabaseClient {
  if (client) return client
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_KEY
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY.')
  }
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return client
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const c = getClient()
    const v = (c as unknown as Record<string | symbol, unknown>)[prop]
    return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(c) : v
  },
})

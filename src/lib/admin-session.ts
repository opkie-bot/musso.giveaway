import 'server-only'
import { cookies } from 'next/headers'

// Admin session = a cookie holding "<expiry ms>.<HMAC-SHA256 of expiry>", signed with a key
// derived from ADMIN_PASSWORD. A hand-typed cookie cannot pass the check.
const COOKIE = 'admin_auth'
const MAX_AGE_SECONDS = 60 * 60 * 8

async function sign(message: string): Promise<string> {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret) throw new Error('Admin password not configured.')
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(`musso-giveaway-admin-session:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder()
  const x = enc.encode(a)
  const y = enc.encode(b)
  let diff = x.length ^ y.length
  const n = Math.max(x.length, y.length)
  for (let i = 0; i < n; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

export async function startAdminSession(): Promise<void> {
  const expires = String(Date.now() + MAX_AGE_SECONDS * 1000)
  const value = `${expires}.${await sign(expires)}`
  const cookieStore = await cookies()
  cookieStore.set(COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: MAX_AGE_SECONDS,
  })
}

export async function isAdminSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies()
    const value = cookieStore.get(COOKIE)?.value
    if (!value) return false
    const [expires, sig] = value.split('.')
    if (!expires || !sig || !/^\d+$/.test(expires)) return false
    if (Number(expires) < Date.now()) return false
    return safeEqual(sig, await sign(expires))
  } catch {
    return false
  }
}

export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE)
}

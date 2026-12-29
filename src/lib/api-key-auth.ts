import { NextRequest } from 'next/server'
import { db } from '@/db'
import { api_keys } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { hashApiKey } from '@/lib/api-keys'

// Resolves a request's Authorization: Bearer <key> header to a user id for
// the public v1 API — separate from the browser's session cookie and from
// the internal API_SECRET used by the web app's own client-to-server calls.
export async function resolveApiKeyUser(req: NextRequest): Promise<string | null> {
  const auth = req.headers.get('authorization')
  if (!auth?.startsWith('Bearer ')) return null
  const key = auth.slice(7).trim()
  if (!key) return null

  const hash = hashApiKey(key)
  const [row] = await db.select({ id: api_keys.id, user_id: api_keys.user_id })
    .from(api_keys)
    .where(eq(api_keys.key_hash, hash))
    .limit(1)
  if (!row) return null

  void db.update(api_keys).set({ last_used_at: new Date() }).where(eq(api_keys.id, row.id))
  return row.user_id
}

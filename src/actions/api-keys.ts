'use server'

import { db } from '@/db'
import { api_keys } from '@/db/schema'
import { eq, and, desc, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/session'
import { generateApiKey } from '@/lib/api-keys'

async function requireUserId(): Promise<string> {
  const session = await getSession()
  if (!session) throw new Error('Not authenticated')
  return session.userId
}

// One-tap setup for when the api_keys table doesn't exist yet (schema changes normally
// need `npm run db:push` from a machine with the DB credentials — this lets it be created
// from the deployed app itself instead, so it doesn't require a computer).
export async function ensureApiKeysTable(): Promise<void> {
  await requireUserId()
  await db.run(sql`
    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      name TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      key_prefix TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      last_used_at INTEGER
    )
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS api_keys_user_id_idx ON api_keys(user_id)`)
  revalidatePath('/settings')
}

export async function listApiKeys() {
  const userId = await requireUserId()
  return db
    .select({
      id: api_keys.id,
      name: api_keys.name,
      key_prefix: api_keys.key_prefix,
      created_at: api_keys.created_at,
      last_used_at: api_keys.last_used_at,
    })
    .from(api_keys)
    .where(eq(api_keys.user_id, userId))
    .orderBy(desc(api_keys.created_at))
}

// Returns the plaintext key — only ever available at creation time, never again after this.
export async function createApiKey(name: string): Promise<string> {
  const userId = await requireUserId()
  const { key, hash, prefix } = generateApiKey()
  await db.insert(api_keys).values({
    user_id: userId,
    name: name.trim() || 'Unnamed key',
    key_hash: hash,
    key_prefix: prefix,
  })
  revalidatePath('/settings')
  return key
}

export async function revokeApiKey(id: string): Promise<void> {
  const userId = await requireUserId()
  await db.delete(api_keys).where(and(eq(api_keys.id, id), eq(api_keys.user_id, userId)))
  revalidatePath('/settings')
}

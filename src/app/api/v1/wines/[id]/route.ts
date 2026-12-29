import { NextRequest, NextResponse } from 'next/server'
import { resolveApiKeyUser } from '@/lib/api-key-auth'
import { db } from '@/db'
import { wines, type NewWine } from '@/db/schema'
import { eq, and } from 'drizzle-orm'

// Fields an external app is allowed to change — no winery/wine_name rewrites, no id/user_id,
// keeps the write surface deliberately small for a key that's left in a 3rd-party app's hands.
const WRITABLE_FIELDS = ['quantity_remaining', 'cellar_section', 'notes', 'price', 'priority'] as const

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await resolveApiKeyUser(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [wine] = await db.select().from(wines)
    .where(and(eq(wines.id, params.id), eq(wines.user_id, userId)))
    .limit(1)
  if (!wine) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json({ wine })
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await resolveApiKeyUser(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const data: Partial<NewWine> = {}
  for (const field of WRITABLE_FIELDS) {
    if (body[field] !== undefined) (data as any)[field] = body[field]
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: `No writable fields provided. Allowed: ${WRITABLE_FIELDS.join(', ')}` }, { status: 400 })
  }

  const [updated] = await db.update(wines)
    .set({ ...data, updated_at: new Date() })
    .where(and(eq(wines.id, params.id), eq(wines.user_id, userId)))
    .returning()
  if (!updated) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json({ wine: updated })
}

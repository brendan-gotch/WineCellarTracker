import { NextRequest, NextResponse } from 'next/server'
import { resolveApiKeyUser } from '@/lib/api-key-auth'
import { db } from '@/db'
import { wines, drank_log } from '@/db/schema'
import { eq, and, gt, sql } from 'drizzle-orm'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const userId = await resolveApiKeyUser(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const dateDrank = body.date_drank ? new Date(body.date_drank) : new Date()
  if (isNaN(dateDrank.getTime())) {
    return NextResponse.json({ error: 'Invalid date_drank' }, { status: 400 })
  }

  const [wine] = await db.select().from(wines)
    .where(and(eq(wines.id, params.id), eq(wines.user_id, userId)))
    .limit(1)
  if (!wine) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (wine.quantity_remaining <= 0) {
    return NextResponse.json({ error: 'No bottles remaining for this wine' }, { status: 400 })
  }

  const [entry] = await db.insert(drank_log).values({
    user_id: userId,
    wine_id: wine.id,
    date_drank: dateDrank,
    rating: body.rating ?? null,
    notes: body.notes ?? null,
    occasion: body.occasion ?? null,
  }).returning()

  await db.update(wines)
    .set({ quantity_remaining: sql`${wines.quantity_remaining} - 1`, updated_at: new Date() })
    .where(and(eq(wines.id, wine.id), eq(wines.user_id, userId), gt(wines.quantity_remaining, 0)))

  return NextResponse.json({ drank_log: entry, quantity_remaining: wine.quantity_remaining - 1 })
}

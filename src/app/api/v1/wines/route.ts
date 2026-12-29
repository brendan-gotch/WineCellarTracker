import { NextRequest, NextResponse } from 'next/server'
import { resolveApiKeyUser } from '@/lib/api-key-auth'
import { db } from '@/db'
import { wines } from '@/db/schema'
import { eq, and, gt } from 'drizzle-orm'

export async function GET(req: NextRequest) {
  const userId = await resolveApiKeyUser(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')?.toLowerCase().trim()
  const includeEmpty = searchParams.get('all') === 'true'

  const allWines = await db.select().from(wines).where(
    includeEmpty ? eq(wines.user_id, userId) : and(eq(wines.user_id, userId), gt(wines.quantity_remaining, 0))
  )

  const filtered = q
    ? allWines.filter(w => [w.winery, w.wine_name, w.varietal_blend, w.region, w.country]
        .filter(Boolean)
        .some(f => f!.toLowerCase().includes(q)))
    : allWines

  return NextResponse.json({ wines: filtered })
}

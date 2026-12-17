'use server'

import { db } from '@/db'
import { wines, drank_log, type NewWine } from '@/db/schema'
import { eq, desc, sql, and, inArray, gt } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/session'
import { computeSectionLabels, assignSection } from '@/lib/cellar-sections'
import { normalizeCountry, normalizeRegion } from '@/lib/geo-normalize'

async function requireUserId(): Promise<string> {
  const session = await getSession()
  if (!session) throw new Error('Not authenticated')
  return session.userId
}

export async function getWines() {
  const userId = await requireUserId()
  return db.select().from(wines).where(eq(wines.user_id, userId)).orderBy(desc(wines.created_at))
}

export async function getWine(id: string) {
  const userId = await requireUserId()
  const results = await db.select().from(wines).where(and(eq(wines.id, id), eq(wines.user_id, userId))).limit(1)
  return results[0] ?? null
}

export async function createWine(data: Omit<NewWine, 'id' | 'created_at' | 'updated_at'>) {
  const userId = await requireUserId()
  const result = await db.insert(wines).values({
    ...data,
    user_id: userId,
    quantity_remaining: data.quantity_remaining ?? data.quantity_added ?? 1,
  }).returning()
  revalidatePath('/')
  return result[0]
}

export async function updateWine(id: string, data: Partial<NewWine>) {
  const userId = await requireUserId()
  const result = await db
    .update(wines)
    .set({ ...data, updated_at: new Date() })
    .where(and(eq(wines.id, id), eq(wines.user_id, userId)))
    .returning()
  revalidatePath('/')
  return result[0]
}

export async function deleteWine(id: string) {
  const userId = await requireUserId()
  await db.delete(wines).where(and(eq(wines.id, id), eq(wines.user_id, userId)))
  revalidatePath('/')
}

export async function markVerified(id: string) {
  const userId = await requireUserId()
  await db.update(wines).set({ last_verified: new Date(), updated_at: new Date() }).where(and(eq(wines.id, id), eq(wines.user_id, userId)))
  revalidatePath('/')
}

export async function getCellarContext() {
  const userId = await requireUserId()
  return db
    .select({ winery: wines.winery, region: wines.region, varietal_blend: wines.varietal_blend, why_interesting: wines.why_interesting })
    .from(wines)
    .where(eq(wines.user_id, userId))
    .orderBy(desc(wines.quantity_remaining), desc(wines.created_at))
    .limit(30)
}

export async function getSectionCounts(): Promise<Record<number, number>> {
  const userId = await requireUserId()
  const rows = await db
    .select({ section: wines.cellar_section, bottles: sql<number>`sum(${wines.quantity_remaining})` })
    .from(wines)
    .where(eq(wines.user_id, userId))
    .groupBy(wines.cellar_section)
  const counts: Record<number, number> = {}
  for (const row of rows) {
    const n = parseInt(row.section ?? '')
    if (n >= 1 && n <= 10) counts[n] = Number(row.bottles)
  }
  return counts
}

export async function previewSectionReassignment(): Promise<Array<{
  id: string
  winery: string
  wine_name: string
  varietal_blend: string | null
  currentSection: string | null
  proposedSection: string | null
}>> {
  const userId = await requireUserId()
  const allWines = await db.select().from(wines).where(eq(wines.user_id, userId))
  const sectionLabels = computeSectionLabels(allWines)

  return allWines
    .filter(w => w.quantity_remaining > 0)
    .map(w => ({
      id: w.id,
      winery: w.winery,
      wine_name: w.wine_name,
      varietal_blend: w.varietal_blend,
      currentSection: w.cellar_section,
      proposedSection: assignSection(w.varietal_blend, sectionLabels, { region: w.region, wineName: w.wine_name }),
    }))
    .filter(w => w.currentSection !== '1' && w.proposedSection !== null && w.proposedSection !== w.currentSection)
}

export async function applySectionReassignment(changes: Array<{ id: string; cellar_section: string }>) {
  const userId = await requireUserId()
  for (const { id, cellar_section } of changes) {
    await db.update(wines)
      .set({ cellar_section, updated_at: new Date() })
      .where(and(eq(wines.id, id), eq(wines.user_id, userId)))
  }
  revalidatePath('/')
}

export async function updateWineFact(id: string, why_interesting: string, perfect_pairing?: string): Promise<void> {
  const userId = await requireUserId()
  await db.update(wines)
    .set({ why_interesting, ...(perfect_pairing ? { perfect_pairing } : {}), updated_at: new Date() })
    .where(and(eq(wines.id, id), eq(wines.user_id, userId)))
  revalidatePath('/')
}

export async function previewGeoNormalization(): Promise<Array<{
  id: string
  winery: string
  wine_name: string
  oldCountry: string | null
  newCountry: string | null
  oldRegion: string | null
  newRegion: string | null
}>> {
  const userId = await requireUserId()
  const allWines = await db.select().from(wines).where(eq(wines.user_id, userId))

  return allWines
    .map(w => ({
      id: w.id,
      winery: w.winery,
      wine_name: w.wine_name,
      oldCountry: w.country,
      newCountry: normalizeCountry(w.country),
      oldRegion: w.region,
      newRegion: normalizeRegion(w.region),
    }))
    .filter(w => w.newCountry !== w.oldCountry || w.newRegion !== w.oldRegion)
}

export async function applyGeoNormalization(ids: string[]) {
  const userId = await requireUserId()
  const rows = await db.select({ id: wines.id, country: wines.country, region: wines.region })
    .from(wines)
    .where(and(eq(wines.user_id, userId), inArray(wines.id, ids)))

  for (const w of rows) {
    await db.update(wines)
      .set({ country: normalizeCountry(w.country), region: normalizeRegion(w.region), updated_at: new Date() })
      .where(and(eq(wines.id, w.id), eq(wines.user_id, userId)))
  }
  revalidatePath('/')
  return rows.length
}

export interface DuplicateCandidate {
  id: string
  winery: string
  wine_name: string
  vintage: number | null
  non_vintage: boolean | null
  format: string | null
  quantity_remaining: number
  quantity_added: number
  price: number | null
  created_at: Date
  hasLogEntries: boolean
}

export async function previewDuplicates(): Promise<Array<{ key: string; wines: DuplicateCandidate[] }>> {
  const userId = await requireUserId()
  const activeWines = await db.select().from(wines).where(and(eq(wines.user_id, userId), gt(wines.quantity_remaining, 0)))
  const logRows = await db.select({ wine_id: drank_log.wine_id }).from(drank_log).where(eq(drank_log.user_id, userId))
  const loggedWineIds = new Set(logRows.map(r => r.wine_id))

  const groups = new Map<string, DuplicateCandidate[]>()
  for (const w of activeWines) {
    const key = [
      w.winery.toLowerCase().trim(),
      w.wine_name.toLowerCase().trim(),
      w.non_vintage ? 'nv' : (w.vintage ?? 'unk'),
      w.format ?? '750ml',
    ].join('|')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push({
      id: w.id,
      winery: w.winery,
      wine_name: w.wine_name,
      vintage: w.vintage,
      non_vintage: w.non_vintage,
      format: w.format,
      quantity_remaining: w.quantity_remaining,
      quantity_added: w.quantity_added,
      price: w.price,
      created_at: w.created_at,
      hasLogEntries: loggedWineIds.has(w.id),
    })
  }

  return Array.from(groups.entries())
    .filter(([, group]) => group.length > 1)
    .map(([key, group]) => ({
      key,
      wines: group.sort((a, b) => a.created_at.getTime() - b.created_at.getTime()),
    }))
}

// Merges the mergeIds wines into keepId: sums quantities onto keepId, reassigns
// any drank_log history off the merged-away rows first so it isn't lost, then deletes them.
export async function mergeDuplicates(keepId: string, mergeIds: string[]): Promise<void> {
  const userId = await requireUserId()
  if (mergeIds.length === 0) return

  const toMerge = await db.select().from(wines)
    .where(and(eq(wines.user_id, userId), inArray(wines.id, mergeIds)))
  if (toMerge.length === 0) return

  const extraRemaining = toMerge.reduce((s, w) => s + w.quantity_remaining, 0)
  const extraAdded = toMerge.reduce((s, w) => s + w.quantity_added, 0)

  await db.update(drank_log)
    .set({ wine_id: keepId })
    .where(and(eq(drank_log.user_id, userId), inArray(drank_log.wine_id, mergeIds)))

  await db.update(wines)
    .set({
      quantity_remaining: sql`${wines.quantity_remaining} + ${extraRemaining}`,
      quantity_added: sql`${wines.quantity_added} + ${extraAdded}`,
      updated_at: new Date(),
    })
    .where(and(eq(wines.id, keepId), eq(wines.user_id, userId)))

  await db.delete(wines).where(and(eq(wines.user_id, userId), inArray(wines.id, mergeIds)))
  revalidatePath('/')
}

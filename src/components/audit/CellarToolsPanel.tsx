'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Loader2, RefreshCw, Sparkles, MapPinned, Copy, ListChecks } from 'lucide-react'
import { previewSectionReassignment, applySectionReassignment, updateWineFact, previewGeoNormalization, applyGeoNormalization, updateWine, previewDuplicates, mergeDuplicates, previewWindowConsistency, type DuplicateCandidate, type WindowInconsistency } from '@/actions/wines'
import { apiHeaders } from '@/lib/api-auth'
import type { Wine } from '@/db/schema'

type ReassignChange = {
  id: string
  winery: string
  wine_name: string
  varietal_blend: string | null
  currentSection: string | null
  proposedSection: string | null
}

function ReassignTool() {
  const [state, setState] = useState<'idle' | 'previewing' | 'preview' | 'applying' | 'done'>('idle')
  const [changes, setChanges] = useState<ReassignChange[]>([])

  const preview = async () => {
    setState('previewing')
    const result = await previewSectionReassignment()
    setChanges(result)
    setState('preview')
  }

  const apply = async () => {
    setState('applying')
    await applySectionReassignment(changes.map(c => ({ id: c.id, cellar_section: c.proposedSection! })))
    setState('done')
  }

  if (state === 'idle') return (
    <Button variant="outline" onClick={preview} className="flex items-center gap-2">
      <RefreshCw className="h-4 w-4" /> Re-assign Sections
    </Button>
  )
  if (state === 'previewing') return <Button variant="outline" disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Analysing cellar...</Button>
  if (state === 'done') return <p className="text-sm text-green-600 dark:text-green-400">✓ {changes.length} wines reassigned.</p>
  if (state === 'applying') return <Button disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Applying...</Button>

  if (state === 'preview') {
    if (changes.length === 0) return <p className="text-sm text-muted-foreground">All sections look correct — no changes needed.</p>
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium">{changes.length} wines would move:</p>
        <div className="rounded-lg border border-border overflow-hidden max-h-56 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 sticky top-0">
              <tr>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Wine</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Varietal</th>
                <th className="text-center px-3 py-2 font-medium text-muted-foreground">From</th>
                <th className="text-center px-3 py-2 font-medium text-muted-foreground">To</th>
              </tr>
            </thead>
            <tbody>
              {changes.map(c => (
                <tr key={c.id} className="border-t border-border/50">
                  <td className="px-3 py-2">{c.winery} {c.wine_name}</td>
                  <td className="px-3 py-2 text-muted-foreground">{c.varietal_blend ?? '—'}</td>
                  <td className="px-3 py-2 text-center text-muted-foreground">{c.currentSection ?? '—'}</td>
                  <td className="px-3 py-2 text-center font-medium text-primary">{c.proposedSection}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setState('idle')}>Cancel</Button>
          <Button onClick={apply}>Apply {changes.length} Changes</Button>
        </div>
      </div>
    )
  }

  return null
}

type GeoChange = {
  id: string
  winery: string
  wine_name: string
  oldCountry: string | null
  newCountry: string | null
  oldRegion: string | null
  newRegion: string | null
}

function GeoCleanupTool() {
  const [state, setState] = useState<'idle' | 'previewing' | 'preview' | 'applying' | 'done'>('idle')
  const [changes, setChanges] = useState<GeoChange[]>([])

  const preview = async () => {
    setState('previewing')
    const result = await previewGeoNormalization()
    setChanges(result)
    setState('preview')
  }

  const apply = async () => {
    setState('applying')
    await applyGeoNormalization(changes.map(c => c.id))
    setState('done')
  }

  if (state === 'idle') return (
    <Button variant="outline" onClick={preview} className="flex items-center gap-2">
      <MapPinned className="h-4 w-4" /> Clean Up Country/Region Names
    </Button>
  )
  if (state === 'previewing') return <Button variant="outline" disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Scanning cellar...</Button>
  if (state === 'done') return <p className="text-sm text-green-600 dark:text-green-400">✓ {changes.length} wines updated.</p>
  if (state === 'applying') return <Button disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Applying...</Button>

  if (state === 'preview') {
    if (changes.length === 0) return <p className="text-sm text-muted-foreground">All country/region names already look consistent — no changes needed.</p>
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium">{changes.length} wines would be cleaned up:</p>
        <div className="rounded-lg border border-border overflow-hidden max-h-56 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 sticky top-0">
              <tr>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Wine</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Country</th>
                <th className="text-left px-3 py-2 font-medium text-muted-foreground">Region</th>
              </tr>
            </thead>
            <tbody>
              {changes.map(c => (
                <tr key={c.id} className="border-t border-border/50">
                  <td className="px-3 py-2">{c.winery} {c.wine_name}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {c.oldCountry !== c.newCountry
                      ? <>{c.oldCountry ?? '—'} → <span className="font-medium text-primary">{c.newCountry ?? '—'}</span></>
                      : (c.oldCountry ?? '—')}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {c.oldRegion !== c.newRegion
                      ? <>{c.oldRegion ?? '—'} → <span className="font-medium text-primary">{c.newRegion ?? '—'}</span></>
                      : (c.oldRegion ?? '—')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setState('idle')}>Cancel</Button>
          <Button onClick={apply}>Apply {changes.length} Changes</Button>
        </div>
      </div>
    )
  }

  return null
}

function RefreshFactsTool({ wines }: { wines: Wine[] }) {
  const [state, setState] = useState<'idle' | 'running' | 'done'>('idle')
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [errors, setErrors] = useState(0)

  const run = async () => {
    const activeWines = wines.filter(w => w.quantity_remaining > 0)
    setState('running')
    setProgress({ done: 0, total: activeWines.length })
    setErrors(0)

    const CONCURRENCY = 2
    for (let i = 0; i < activeWines.length; i += CONCURRENCY) {
      await Promise.all(activeWines.slice(i, i + CONCURRENCY).map(async (wine) => {
        try {
          const res = await fetch('/api/enrich-wine', {
            method: 'POST',
            headers: apiHeaders(),
            body: JSON.stringify({ ...wine, _refreshFact: true }),
          })
          const data = await res.json()
          if (data.why_interesting) {
            await updateWineFact(wine.id, data.why_interesting, data.perfect_pairing)
          }
        } catch {
          setErrors(e => e + 1)
        }
        setProgress(p => ({ ...p, done: p.done + 1 }))
      }))
    }
    setState('done')
  }

  if (state === 'idle') return (
    <Button variant="outline" onClick={run} className="flex items-center gap-2">
      <Sparkles className="h-4 w-4" /> Refresh All Facts
    </Button>
  )

  if (state === 'running') return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Refreshing facts… {progress.done} / {progress.total}
      </div>
      <div className="w-full bg-muted rounded-full h-1.5">
        <div
          className="bg-primary h-1.5 rounded-full transition-all"
          style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
        />
      </div>
    </div>
  )

  return (
    <p className="text-sm text-green-600 dark:text-green-400">
      ✓ Done — {progress.total - errors} facts updated{errors > 0 ? `, ${errors} failed` : ''}.
    </p>
  )
}

type WindowChange = {
  id: string
  label: string
  oldStart: number | null
  oldEnd: number | null
  newStart: number | null
  newEnd: number | null
  rationale: string | null
  confidence: Record<string, number>
}

function RecomputeWindowsTool({ wines }: { wines: Wine[] }) {
  const [state, setState] = useState<'idle' | 'running' | 'preview' | 'applying' | 'done'>('idle')
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [errors, setErrors] = useState(0)
  const [applied, setApplied] = useState(0)
  const [changes, setChanges] = useState<WindowChange[]>([])

  const run = async () => {
    const activeWines = wines.filter(w => w.quantity_remaining > 0)
    setState('running')
    setProgress({ done: 0, total: activeWines.length })
    setErrors(0)
    const found: WindowChange[] = []

    const CONCURRENCY = 2
    for (let i = 0; i < activeWines.length; i += CONCURRENCY) {
      await Promise.all(activeWines.slice(i, i + CONCURRENCY).map(async (wine) => {
        try {
          const { drinking_window_start, drinking_window_end, drinking_window_rationale, ai_confidence, ...rest } = wine as any
          const res = await fetch('/api/enrich-wine', {
            method: 'POST',
            headers: apiHeaders(),
            body: JSON.stringify({ ...rest, _recomputeWindow: true }),
          })
          const data = await res.json()
          if (data.drinking_window_start != null || data.drinking_window_end != null) {
            const newStart = data.drinking_window_start ?? null
            const newEnd = data.drinking_window_end ?? null
            if (newStart !== drinking_window_start || newEnd !== drinking_window_end) {
              found.push({
                id: wine.id,
                label: `${wine.non_vintage ? 'NV' : wine.vintage ?? '?'} ${wine.winery} ${wine.wine_name}`,
                oldStart: drinking_window_start ?? null,
                oldEnd: drinking_window_end ?? null,
                newStart,
                newEnd,
                rationale: data.drinking_window_rationale ?? null,
                confidence: {
                  ...(ai_confidence ?? {}),
                  ...(data.ai_confidence?.drinking_window_start != null ? { drinking_window_start: data.ai_confidence.drinking_window_start } : {}),
                  ...(data.ai_confidence?.drinking_window_end != null ? { drinking_window_end: data.ai_confidence.drinking_window_end } : {}),
                },
              })
            }
          }
        } catch {
          setErrors(e => e + 1)
        }
        setProgress(p => ({ ...p, done: p.done + 1 }))
      }))
    }
    setChanges(found)
    setState('preview')
  }

  const apply = async () => {
    setState('applying')
    for (const c of changes) {
      await updateWine(c.id, {
        drinking_window_start: c.newStart,
        drinking_window_end: c.newEnd,
        drinking_window_rationale: c.rationale,
        ai_confidence: c.confidence,
      })
      setApplied(n => n + 1)
    }
    setState('done')
  }

  if (state === 'idle') return (
    <Button variant="outline" onClick={run} className="flex items-center gap-2">
      <RefreshCw className="h-4 w-4" /> Recompute All Drinking Windows
    </Button>
  )

  if (state === 'running') return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Recomputing windows… {progress.done} / {progress.total}
      </div>
      <div className="w-full bg-muted rounded-full h-1.5">
        <div
          className="bg-primary h-1.5 rounded-full transition-all"
          style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
        />
      </div>
    </div>
  )

  if (state === 'applying') return <Button disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Applying {applied}/{changes.length}...</Button>

  if (state === 'done') return (
    <p className="text-sm text-green-600 dark:text-green-400">
      ✓ Done — {applied} window{applied === 1 ? '' : 's'} updated{errors > 0 ? `, ${errors} failed` : ''}.
    </p>
  )

  // preview
  if (changes.length === 0) {
    return <p className="text-sm text-muted-foreground">No windows changed{errors > 0 ? ` (${errors} failed to recompute)` : ''} — ran against {progress.total} wines.</p>
  }
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">{changes.length} window{changes.length === 1 ? '' : 's'} would change:</p>
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {changes.map(c => (
          <div key={c.id} className="rounded-lg border border-border p-3 text-sm">
            <div className="font-medium">{c.label}</div>
            <div className="text-muted-foreground mt-1">
              {c.oldStart ? `${c.oldStart}–${c.oldEnd ?? '?'}` : '—'}
              {' → '}
              <span className="font-medium text-primary">{c.newStart ? `${c.newStart}–${c.newEnd ?? '?'}` : '—'}</span>
            </div>
            {c.rationale && <div className="text-xs text-muted-foreground/70 mt-1">{c.rationale}</div>}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => setState('idle')}>Cancel</Button>
        <Button onClick={apply}>Apply {changes.length} Change{changes.length === 1 ? '' : 's'}</Button>
      </div>
    </div>
  )
}

function WindowConsistencyTool() {
  const [state, setState] = useState<'idle' | 'checking' | 'done'>('idle')
  const [flags, setFlags] = useState<WindowInconsistency[]>([])

  const run = async () => {
    setState('checking')
    const result = await previewWindowConsistency()
    setFlags(result)
    setState('done')
  }

  if (state === 'idle') return (
    <Button variant="outline" onClick={run} className="flex items-center gap-2">
      <ListChecks className="h-4 w-4" /> Check Vertical Consistency
    </Button>
  )
  if (state === 'checking') return <Button variant="outline" disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Checking...</Button>

  if (flags.length === 0) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-green-600 dark:text-green-400">✓ No inconsistencies found across your verticals.</p>
        <Button variant="outline" size="sm" onClick={() => setState('idle')}>Check Again</Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">{flags.length} potential inconsistenc{flags.length === 1 ? 'y' : 'ies'} found:</p>
      <div className="space-y-2 max-h-72 overflow-y-auto">
        {flags.map((f, i) => (
          <div key={i} className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm">
            <div className="font-medium">{f.winery} — {f.wine_name}</div>
            <div className="text-muted-foreground text-xs mt-1">
              {f.newerVintage}: {f.newerWindow} vs. {f.olderVintage}: {f.olderWindow}
            </div>
            <div className="text-amber-700 dark:text-amber-300 text-xs mt-1">{f.note}</div>
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" onClick={() => setState('idle')}>Check Again</Button>
    </div>
  )
}

function DuplicatesTool() {
  const [state, setState] = useState<'idle' | 'previewing' | 'preview' | 'applying' | 'done'>('idle')
  const [groups, setGroups] = useState<Array<{ key: string; wines: DuplicateCandidate[] }>>([])
  const [keepChoice, setKeepChoice] = useState<Record<string, string>>({})
  const [mergedCount, setMergedCount] = useState(0)

  const preview = async () => {
    setState('previewing')
    const result = await previewDuplicates()
    setGroups(result)
    // Default: keep whichever in each group has drank history, else the earliest-added
    const defaults: Record<string, string> = {}
    for (const g of result) {
      const withLog = g.wines.find(w => w.hasLogEntries)
      defaults[g.key] = (withLog ?? g.wines[0]).id
    }
    setKeepChoice(defaults)
    setState('preview')
  }

  const apply = async () => {
    setState('applying')
    for (const g of groups) {
      const keepId = keepChoice[g.key]
      const mergeIds = g.wines.map(w => w.id).filter(id => id !== keepId)
      await mergeDuplicates(keepId, mergeIds)
    }
    setMergedCount(groups.length)
    setState('done')
  }

  const label = (w: DuplicateCandidate) =>
    `${w.non_vintage ? 'NV' : w.vintage ?? '?'} · ${w.quantity_remaining} btl${w.quantity_remaining !== 1 ? 's' : ''}${w.price != null ? ` · $${w.price}` : ''} · added ${w.created_at.toLocaleDateString()}${w.hasLogEntries ? ' · has drink history' : ''}`

  if (state === 'idle') return (
    <Button variant="outline" onClick={preview} className="flex items-center gap-2">
      <Copy className="h-4 w-4" /> Find Duplicate Wines
    </Button>
  )
  if (state === 'previewing') return <Button variant="outline" disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Scanning cellar...</Button>
  if (state === 'done') return (
    <p className="text-sm text-green-600 dark:text-green-400">
      ✓ Merged {mergedCount} duplicate group{mergedCount === 1 ? '' : 's'}.
    </p>
  )
  if (state === 'applying') return <Button disabled><Loader2 className="h-4 w-4 animate-spin mr-2" />Merging...</Button>

  if (state === 'preview') {
    if (groups.length === 0) return <p className="text-sm text-muted-foreground">No duplicates found — your cellar looks clean.</p>
    return (
      <div className="space-y-4">
        <p className="text-sm font-medium">{groups.length} possible duplicate{groups.length > 1 ? 's' : ''} found. Pick which bottle to keep in each — the others are merged into it (quantities combined, drink history preserved).</p>
        <div className="space-y-3 max-h-72 overflow-y-auto">
          {groups.map(g => (
            <div key={g.key} className="rounded-lg border border-border p-3">
              <div className="font-medium text-sm mb-2">{g.wines[0].winery} — {g.wines[0].wine_name}</div>
              <div className="space-y-1.5">
                {g.wines.map(w => (
                  <label key={w.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="radio"
                      name={`dup-${g.key}`}
                      checked={keepChoice[g.key] === w.id}
                      onChange={() => setKeepChoice(prev => ({ ...prev, [g.key]: w.id }))}
                    />
                    <span className="text-muted-foreground">{label(w)}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setState('idle')}>Cancel</Button>
          <Button onClick={apply}>Merge {groups.length} Group{groups.length > 1 ? 's' : ''}</Button>
        </div>
      </div>
    )
  }

  return null
}

export function CellarToolsPanel({ wines }: { wines: Wine[] }) {
  return (
    <div className="rounded-lg border border-border p-4 space-y-6">
      <div>
        <div className="font-medium text-sm mb-1">Re-assign Sections</div>
        <div className="text-xs text-muted-foreground mb-3">Run body-weight section rules against your cellar and preview what would move.</div>
        <ReassignTool />
      </div>
      <div className="border-t border-border/50 pt-4">
        <div className="font-medium text-sm mb-1">Find Duplicate Wines</div>
        <div className="text-xs text-muted-foreground mb-3">Finds wines that match on winery, name, vintage, and format — common after a batch save partially fails and gets re-run. Merges quantities and preserves drink history.</div>
        <DuplicatesTool />
      </div>
      <div className="border-t border-border/50 pt-4">
        <div className="font-medium text-sm mb-1">Clean Up Country/Region Names</div>
        <div className="text-xs text-muted-foreground mb-3">Normalizes inconsistent country names (e.g. "USA" vs "United States") and collapses region names to just the specific appellation (e.g. "Alexander Valley, Sonoma County" → "Alexander Valley").</div>
        <GeoCleanupTool />
      </div>
      <div className="border-t border-border/50 pt-4">
        <div className="font-medium text-sm mb-1">Recompute All Drinking Windows</div>
        <div className="text-xs text-muted-foreground mb-3">Re-researches the drinking window for every wine using the improved format-aware logic (magnums and larger age more slowly). Worth running once after this update, especially if you have any larger-format bottles. Runs 2 at a time — may take a few minutes.</div>
        <RecomputeWindowsTool wines={wines} />
      </div>
      <div className="border-t border-border/50 pt-4">
        <div className="font-medium text-sm mb-1">Check Vertical Consistency</div>
        <div className="text-xs text-muted-foreground mb-3">Flags wines where a younger vintage of the same wine is set to be ready noticeably sooner than an older one already in your cellar — worth a manual look, not auto-corrected.</div>
        <WindowConsistencyTool />
      </div>
      <div className="border-t border-border/50 pt-4">
        <div className="font-medium text-sm mb-1">Refresh All "Why Interesting" Facts</div>
        <div className="text-xs text-muted-foreground mb-3">Re-generates the interesting fact for every wine in your cellar. Runs 2 at a time — may take a few minutes.</div>
        <RefreshFactsTool wines={wines} />
      </div>
    </div>
  )
}

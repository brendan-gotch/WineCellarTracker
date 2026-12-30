'use client'

import { useState, useMemo } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { WineForm } from '@/components/add-wine/WineForm'
import { updateWine, deleteWine } from '@/actions/wines'
import { DrinkingStatusBadge } from './DrinkingStatusBadge'
import type { Wine } from '@/db/schema'
import { computeStickerColor, STICKER_COLORS, STICKER_YEAR_RANGES } from '@/lib/cellar-stickers'
import { cn } from '@/lib/utils'
import { apiHeaders } from '@/lib/api-auth'
import { RefreshCw, Layers } from 'lucide-react'
import { computeVerticals, indexVerticals } from '@/lib/verticals'
import { computeDrinkingStatus, DRINKING_STATUS_LABELS, DRINKING_STATUS_BADGE_STYLES, isLowWindowConfidence } from '@/lib/drinking-status'

interface Props {
  wine: Wine
  open: boolean
  onClose: () => void
  onDrank: () => void
  sectionLabels?: Record<number, string>
  allWines?: Wine[]
  onNavigate?: (wine: Wine) => void
}

export function WineDetailSheet({ wine, open, onClose, onDrank, sectionLabels, allWines, onNavigate }: Props) {
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [refreshingFact, setRefreshingFact] = useState(false)
  const [localFact, setLocalFact] = useState<string | null | undefined>(undefined)
  const [localPairing, setLocalPairing] = useState<string | null | undefined>(undefined)
  const [recomputingWindow, setRecomputingWindow] = useState(false)
  const [localWindow, setLocalWindow] = useState<{ start: number | null; end: number | null } | undefined>(undefined)
  const [localRationale, setLocalRationale] = useState<string | null | undefined>(undefined)
  const [localConfidence, setLocalConfidence] = useState<Record<string, number> | null | undefined>(undefined)

  const vertical = useMemo(() => {
    if (!allWines?.length) return null
    const verticals = computeVerticals(allWines)
    const index = indexVerticals(verticals)
    return index.get(wine.id) ?? null
  }, [wine.id, allWines])

  const displayFact = localFact !== undefined ? localFact : wine.why_interesting
  const displayPairing = localPairing !== undefined ? localPairing : wine.perfect_pairing
  const displayWindowStart = localWindow !== undefined ? localWindow.start : wine.drinking_window_start
  const displayWindowEnd = localWindow !== undefined ? localWindow.end : wine.drinking_window_end
  const displayRationale = localRationale !== undefined ? localRationale : wine.drinking_window_rationale
  const displayConfidence = localConfidence !== undefined ? localConfidence : wine.ai_confidence
  const lowWindowConfidence = isLowWindowConfidence(displayConfidence)

  const refreshFact = async () => {
    setRefreshingFact(true)
    try {
      const res = await fetch('/api/enrich-wine', {
        method: 'POST',
        headers: apiHeaders(),
        body: JSON.stringify({ ...wine, _refreshFact: true }),
      })
      const data = await res.json()
      const updates: Record<string, unknown> = {}
      if (data.why_interesting) {
        setLocalFact(data.why_interesting)
        updates.why_interesting = data.why_interesting
      }
      if (data.perfect_pairing) {
        setLocalPairing(data.perfect_pairing)
        updates.perfect_pairing = data.perfect_pairing
      }
      if (Object.keys(updates).length > 0) {
        await updateWine(wine.id, updates)
      }
    } finally {
      setRefreshingFact(false)
    }
  }

  const recomputeWindow = async () => {
    setRecomputingWindow(true)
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
        const newRationale = data.drinking_window_rationale ?? null
        setLocalWindow({ start: newStart, end: newEnd })
        setLocalRationale(newRationale)
        const mergedConfidence = {
          ...(ai_confidence ?? {}),
          ...(data.ai_confidence?.drinking_window_start != null ? { drinking_window_start: data.ai_confidence.drinking_window_start } : {}),
          ...(data.ai_confidence?.drinking_window_end != null ? { drinking_window_end: data.ai_confidence.drinking_window_end } : {}),
        }
        setLocalConfidence(mergedConfidence)
        await updateWine(wine.id, {
          drinking_window_start: newStart,
          drinking_window_end: newEnd,
          drinking_window_rationale: newRationale,
          ai_confidence: mergedConfidence,
        })
      }
    } finally {
      setRecomputingWindow(false)
    }
  }

  const handleUpdate = async (data: any) => {
    await updateWine(wine.id, data)
    setEditing(false)
    onClose()
  }

  const handleDelete = async () => {
    await deleteWine(wine.id)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-6">
            <span>{(wine.non_vintage ?? false) ? 'NV ' : wine.vintage ? `${wine.vintage} ` : ''}{wine.winery}</span>
            <div className="flex items-center gap-2">
              {(() => {
                const sticker = computeStickerColor(displayWindowStart, displayWindowEnd)
                return sticker ? (
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={cn('inline-block h-3 w-3 rounded-full', STICKER_COLORS[sticker])} />
                    {STICKER_YEAR_RANGES[sticker]}
                  </span>
                ) : null
              })()}
              <DrinkingStatusBadge windowStart={displayWindowStart} windowEnd={displayWindowEnd} />
            </div>
          </DialogTitle>
          <p className="text-muted-foreground">{wine.wine_name}</p>
        </DialogHeader>

        {!editing ? (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
              <Detail label="Varietal / Blend" value={wine.varietal_blend} />
              <Detail label="Country" value={wine.country} />
              <Detail label="Region" value={wine.region} />
              <Detail label="Format" value={wine.format ?? '750ml'} />
              <Detail label="Bottles Remaining" value={`${wine.quantity_remaining} of ${wine.quantity_added}`} />
              <Detail label="Cellar Section" value={wine.cellar_section ? (sectionLabels?.[parseInt(wine.cellar_section)] ?? wine.cellar_section) : null} />
              <div>
                <div className="flex items-center gap-1.5">
                  <div className="text-xs font-medium text-muted-foreground">Drinking Window</div>
                  <button
                    onClick={recomputeWindow}
                    disabled={recomputingWindow}
                    className="text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                    title="Recompute drinking window"
                  >
                    <RefreshCw className={cn('h-3 w-3', recomputingWindow && 'animate-spin')} />
                  </button>
                  {lowWindowConfidence && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400" title="Low confidence — no strong source found, this is mostly an estimate">
                      ~ low confidence
                    </span>
                  )}
                </div>
                <div>
                  {displayWindowStart
                    ? `${displayWindowStart}–${displayWindowEnd ?? '?'}`
                    : <span className="text-muted-foreground/40">—</span>}
                </div>
                {displayRationale && (
                  <div className="text-xs text-muted-foreground/70 mt-0.5">{displayRationale}</div>
                )}
              </div>
              <Detail label="Price" value={wine.price != null ? `$${wine.price % 1 === 0 ? wine.price : wine.price.toFixed(2)}` : null} />
            </div>

            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md text-sm">
              <div className="flex items-center justify-between mb-1">
                <div className="font-medium text-amber-800 dark:text-amber-200">✨ Why interesting</div>
                <button
                  onClick={refreshFact}
                  disabled={refreshingFact}
                  className="text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-200 disabled:opacity-40 transition-colors"
                  title="Refresh this fact"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', refreshingFact && 'animate-spin')} />
                </button>
              </div>
              {displayFact
                ? <p className="text-amber-700 dark:text-amber-300">{displayFact}</p>
                : <p className="text-amber-600/60 dark:text-amber-400/60 italic">No interesting fact yet — click ↻ to generate one.</p>
              }
            </div>

            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-md text-sm">
              <div className="flex items-center justify-between mb-1">
                <div className="font-medium text-emerald-800 dark:text-emerald-200">🍽️ Perfect pairing</div>
                <button
                  onClick={refreshFact}
                  disabled={refreshingFact}
                  className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-200 disabled:opacity-40 transition-colors"
                  title="Refresh pairing"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', refreshingFact && 'animate-spin')} />
                </button>
              </div>
              {displayPairing
                ? <p className="text-emerald-700 dark:text-emerald-300">{displayPairing}</p>
                : <p className="text-emerald-600/60 dark:text-emerald-400/60 italic">No pairing yet — click ↻ to generate one.</p>
              }
            </div>

            {vertical && (
              <div className="p-3 bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800 rounded-md">
                <div className="flex items-center gap-1.5 mb-2">
                  <Layers className="h-3.5 w-3.5 text-violet-500" />
                  <span className="text-xs font-medium text-violet-700 dark:text-violet-300">
                    Vertical · {vertical.vintages.length} vintages ({vertical.vintages[0]}–{vertical.vintages[vertical.vintages.length - 1]})
                  </span>
                </div>
                <div className="space-y-0.5">
                  {vertical.wines.map(w => {
                    const isCurrent = w.id === wine.id
                    const status = computeDrinkingStatus(w.drinking_window_start, w.drinking_window_end)
                    const styles = DRINKING_STATUS_BADGE_STYLES[status]
                    return (
                      <div
                        key={w.id}
                        className={cn(
                          'flex items-center gap-2 rounded px-2 py-1 text-sm',
                          isCurrent
                            ? 'bg-violet-100 dark:bg-violet-900/30'
                            : 'hover:bg-violet-100/50 dark:hover:bg-violet-900/20 cursor-pointer'
                        )}
                        onClick={() => !isCurrent && onNavigate?.(w)}
                      >
                        <span className={cn('font-mono w-10 text-right shrink-0', isCurrent ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                          {w.vintage}
                        </span>
                        <span
                          className="rounded-full text-[10px] font-medium px-2 py-0.5 shrink-0"
                          style={{ background: styles.background, color: styles.color }}
                        >
                          {DRINKING_STATUS_LABELS[status]}
                        </span>
                        <span className="text-xs text-muted-foreground ml-auto shrink-0">{w.quantity_remaining} btl</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {wine.notes && (
              <div>
                <div className="text-xs font-medium text-muted-foreground mb-1">Notes</div>
                <p className="text-sm">{wine.notes}</p>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <Button onClick={onDrank} className="flex-1 bg-rose-600 hover:bg-rose-700 text-white">
                🍷 Drank It
              </Button>
              <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>
              {!confirmDelete ? (
                <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>Delete</Button>
              ) : (
                <Button variant="destructive" onClick={handleDelete}>Confirm Delete</Button>
              )}
            </div>
          </div>
        ) : (
          <div className="py-2">
            <WineForm
              initial={wine as any}
              aiConfidence={wine.ai_confidence ?? undefined}
              isEditMode={true}
              sectionLabels={sectionLabels}
              onSubmit={handleUpdate}
              submitLabel="Save Changes"
            />
            <Button variant="ghost" className="w-full mt-2" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div>{value}</div>
    </div>
  )
}

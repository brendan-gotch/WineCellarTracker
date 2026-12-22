'use client'

import { useMemo } from 'react'
import type { Wine, DrankLog } from '@/db/schema'
import { computeDrinkingStatus, DRINKING_STATUS_LABELS } from '@/lib/drinking-status'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts'
import { computeSectionLabels, SECTION_COUNT } from '@/lib/cellar-sections'
import { computeVerticals } from '@/lib/verticals'
import { DRINKING_STATUS_BADGE_STYLES } from '@/lib/drinking-status'
import { Layers } from 'lucide-react'

const COLORS = ['#be123c', '#e11d48', '#f43f5e', '#fb7185', '#fda4af', '#fecdd3']

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="p-4 rounded-lg border border-border bg-card">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-muted-foreground mt-0.5">{label}</div>
    </div>
  )
}

interface Props {
  wines: Wine[]
  drankLog: DrankLog[]
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

export function AnalyticsDashboard({ wines, drankLog }: Props) {
  const activeWines = wines.filter(w => w.quantity_remaining > 0)

  // Build map from ALL wines (including consumed) for drank log lookups
  const wineMap = useMemo(() => {
    const map: Record<string, Wine> = {}
    wines.forEach(w => { map[w.id] = w })
    return map
  }, [wines])

  const sortedDrankLog = useMemo(() => {
    return [...drankLog].sort((a, b) => b.date_drank.getTime() - a.date_drank.getTime())
  }, [drankLog])
  const totalBottles = activeWines.reduce((s, w) => s + w.quantity_remaining, 0)

  const byVarietal = useMemo(() => {
    const map: Record<string, number> = {}
    activeWines.forEach(w => {
      const key = w.varietal_blend || 'Unknown'
      map[key] = (map[key] || 0) + w.quantity_remaining
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, value]) => ({ name, value }))
  }, [activeWines])

  const byCountry = useMemo(() => {
    const map: Record<string, number> = {}
    activeWines.forEach(w => {
      const key = w.country || 'Unknown'
      map[key] = (map[key] || 0) + w.quantity_remaining
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }))
  }, [activeWines])

  const byStatus = useMemo(() => {
    const map: Record<string, number> = {}
    activeWines.forEach(w => {
      const s = computeDrinkingStatus(w.drinking_window_start, w.drinking_window_end)
      map[s] = (map[s] || 0) + 1
    })
    return Object.entries(map).map(([key, value]) => ({ name: DRINKING_STATUS_LABELS[key as keyof typeof DRINKING_STATUS_LABELS] || key, value }))
  }, [activeWines])

  const consumptionByYear = useMemo(() => {
    const map: Record<string, number> = {}
    drankLog.forEach(d => {
      const year = new Date(d.date_drank).getFullYear().toString()
      map[year] = (map[year] || 0) + 1
    })
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => ({ name, value }))
  }, [drankLog])

  const avgRating = drankLog.length > 0
    ? (drankLog.filter(d => d.rating).reduce((s, d) => s + (d.rating ?? 0), 0) / drankLog.filter(d => d.rating).length).toFixed(1)
    : '—'

  const pricedWines = activeWines.filter(w => w.price != null)
  const cellarValue = pricedWines.reduce((s, w) => s + (w.price ?? 0) * w.quantity_remaining, 0)
  const pricedBottles = pricedWines.reduce((s, w) => s + w.quantity_remaining, 0)
  const avgPricePerBottle = pricedBottles > 0 ? cellarValue / pricedBottles : null

  // Weighted median — expand each wine into individual bottle prices, find middle
  const medianPrice = useMemo(() => {
    const prices: number[] = []
    pricedWines.forEach(w => {
      for (let i = 0; i < w.quantity_remaining; i++) prices.push(w.price!)
    })
    if (!prices.length) return null
    prices.sort((a, b) => a - b)
    const mid = Math.floor(prices.length / 2)
    return prices.length % 2 === 0 ? (prices[mid - 1] + prices[mid]) / 2 : prices[mid]
  }, [pricedWines])

  const minPrice = pricedWines.length ? Math.min(...pricedWines.map(w => w.price!)) : null
  const maxPrice = pricedWines.length ? Math.max(...pricedWines.map(w => w.price!)) : null

  const byVintage = useMemo(() => {
    const map: Record<number, number> = {}
    activeWines.forEach(w => {
      if (w.vintage) map[w.vintage] = (map[w.vintage] || 0) + w.quantity_remaining
    })
    return Object.entries(map)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([name, value]) => ({ name, value }))
  }, [activeWines])

  const topByValue = useMemo(() => {
    return pricedWines
      .map(w => ({ ...w, totalValue: (w.price ?? 0) * w.quantity_remaining }))
      .sort((a, b) => b.totalValue - a.totalValue)
      .slice(0, 10)
  }, [pricedWines])

  const sectionLabels = useMemo(() => computeSectionLabels(activeWines), [activeWines])
  const verticals = useMemo(() => computeVerticals(activeWines), [activeWines])

  const bySection = useMemo(() => {
    return Array.from({ length: SECTION_COUNT }, (_, i) => i + 1).map(n => {
      const sectionWines = activeWines.filter(w => w.cellar_section === String(n))
      const bottles = sectionWines.reduce((s, w) => s + w.quantity_remaining, 0)
      const value = sectionWines.filter(w => w.price != null).reduce((s, w) => s + (w.price ?? 0) * w.quantity_remaining, 0)
      const pricedBtl = sectionWines.filter(w => w.price != null).reduce((s, w) => s + w.quantity_remaining, 0)
      return {
        n,
        label: sectionLabels[n] ?? `${n}`,
        wines: sectionWines.length,
        bottles,
        value,
        avgPrice: pricedBtl > 0 ? value / pricedBtl : null,
      }
    }).filter(s => s.bottles > 0)
  }, [activeWines, sectionLabels])

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Analytics</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Wines in cellar" value={activeWines.length} />
        <StatCard label="Total bottles" value={totalBottles} />
        <StatCard label="Bottles consumed" value={drankLog.length} />
        <StatCard label="Avg rating" value={avgRating} />
        <StatCard label="Cellar value" value={`$${cellarValue.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`} />
        <StatCard label="Avg $ / bottle" value={avgPricePerBottle != null ? `$${avgPricePerBottle.toFixed(0)}` : '—'} />
        <StatCard label="Median $ / bottle" value={medianPrice != null ? `$${medianPrice.toFixed(0)}` : '—'} />
        <StatCard label="Price range" value={minPrice != null ? `$${minPrice}–$${maxPrice}` : '—'} />
      </div>

      {/* By Section */}
      {bySection.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold">By Section</h2>
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Section</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Wines</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">%</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Bottles</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">%</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Value</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Avg $/btl</th>
                </tr>
              </thead>
              <tbody>
                {bySection.map(s => (
                  <tr key={s.n} className="border-b border-border/50 last:border-0">
                    <td className="px-4 py-2.5">{s.label}</td>
                    <td className="px-4 py-2.5 text-right text-muted-foreground">{s.wines}</td>
                    <td className="px-4 py-2.5 text-right text-muted-foreground/60 text-xs">{Math.round(s.wines / activeWines.length * 100)}%</td>
                    <td className="px-4 py-2.5 text-right font-medium">{s.bottles}</td>
                    <td className="px-4 py-2.5 text-right text-muted-foreground/60 text-xs">{totalBottles > 0 ? Math.round(s.bottles / totalBottles * 100) : 0}%</td>
                    <td className="px-4 py-2.5 text-right text-muted-foreground">
                      {s.value > 0 ? `$${s.value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-muted-foreground">
                      {s.avgPrice != null ? `$${s.avgPrice.toFixed(0)}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* Verticals */}
      {verticals.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">Verticals</h2>
            <span className="text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">{verticals.length}</span>
          </div>
          <div className="space-y-2">
            {verticals.map(v => (
              <div key={v.key} className="rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-950/10 p-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-start gap-2">
                    <Layers className="h-4 w-4 text-violet-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-medium text-sm">{v.winery}</div>
                      <div className="text-xs text-muted-foreground">{v.wine_name}</div>
                    </div>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <div className="font-medium text-violet-700 dark:text-violet-300">{v.vintages.length} vintages</div>
                    <div className="text-muted-foreground">{v.totalBottles} btl</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {v.wines.map(w => {
                    const styles = DRINKING_STATUS_BADGE_STYLES[computeDrinkingStatus(w.drinking_window_start, w.drinking_window_end)]
                    return (
                      <span
                        key={w.id}
                        className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                        style={{ background: styles.background, color: styles.color }}
                        title={`${w.quantity_remaining} btl`}
                      >
                        {w.vintage}
                        <span className="opacity-60">· {w.quantity_remaining}</span>
                      </span>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-3">
          <h2 className="font-semibold">By Varietal</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byVarietal} layout="vertical" margin={{ left: 80 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={80} />
                <Tooltip />
                <Bar dataKey="value" fill="#be123c" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-semibold">By Country</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byCountry} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name ?? ''} ${Math.round(((percent as number) ?? 0) * 100)}%`}>
                  {byCountry.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-semibold">Drinking Status</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byStatus}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#be123c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {consumptionByYear.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-semibold">Bottles Consumed by Year</h2>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={consumptionByYear}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#be123c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {byVintage.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-semibold">Bottles by Vintage</h2>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byVintage}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#be123c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Top wines by total value */}
      {topByValue.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold">Most Valuable Holdings</h2>
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Wine</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Vintage</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">$/btl</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Qty</th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Total</th>
                </tr>
              </thead>
              <tbody>
                {topByValue.map(w => (
                  <tr key={w.id} className="border-b border-border/50 last:border-0">
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{w.winery}</div>
                      <div className="text-xs text-muted-foreground">{w.wine_name}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">
                      {w.non_vintage ? 'NV' : (w.vintage ?? '—')}
                    </td>
                    <td className="px-4 py-2.5 text-right text-muted-foreground">${w.price?.toFixed(0)}</td>
                    <td className="px-4 py-2.5 text-right text-muted-foreground">{w.quantity_remaining}</td>
                    <td className="px-4 py-2.5 text-right font-medium">
                      ${w.totalValue.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* Drinking History */}
      <div className="space-y-3">
        <h2 className="font-semibold text-lg">Drinking History</h2>
        {drankLog.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
            No bottles logged yet — hit 🍷 on any wine to start your history
          </div>
        ) : (
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground whitespace-nowrap">Date</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Wine</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Vintage</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Rating</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Occasion</th>
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedDrankLog.map((entry) => {
                    const wine = wineMap[entry.wine_id]
                    return (
                      <tr key={entry.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                          {formatDate(entry.date_drank)}
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          {wine ? (
                            <>
                              <div className="font-medium truncate">{wine.winery}</div>
                              <div className="text-xs text-muted-foreground truncate">{wine.wine_name}</div>
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">
                          {wine?.non_vintage ? 'NV' : (wine?.vintage ?? '—')}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                          {entry.rating != null ? `${entry.rating} / 5` : '—'}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {entry.occasion ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">
                          {entry.notes ?? '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

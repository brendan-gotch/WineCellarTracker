'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createApiKey, revokeApiKey } from '@/actions/api-keys'
import { Copy, Check, Trash2, Loader2, KeyRound } from 'lucide-react'

interface ApiKeyRow {
  id: string
  name: string
  key_prefix: string
  created_at: Date
  last_used_at: Date | null
}

interface Props {
  initialKeys: ApiKeyRow[]
}

export function ApiKeysPanel({ initialKeys }: Props) {
  const [keys, setKeys] = useState(initialKeys)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null)

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''

  const handleCreate = async () => {
    setCreating(true)
    try {
      const key = await createApiKey(name || 'Unnamed key')
      setNewKey(key)
      setName('')
      setKeys(prev => [{ id: crypto.randomUUID(), name: name || 'Unnamed key', key_prefix: key.slice(0, 10), created_at: new Date(), last_used_at: null }, ...prev])
    } finally {
      setCreating(false)
    }
  }

  const handleRevoke = async (id: string) => {
    await revokeApiKey(id)
    setKeys(prev => prev.filter(k => k.id !== id))
    setConfirmRevoke(null)
  }

  const copyKey = () => {
    if (!newKey) return
    navigator.clipboard.writeText(newKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border p-4 space-y-4">
        <div>
          <div className="font-medium text-sm mb-1 flex items-center gap-2"><KeyRound className="h-4 w-4" /> API Keys</div>
          <div className="text-xs text-muted-foreground">
            Generate a key to let a third-party app (Shortcuts, a voice assistant, your own script) read and update your cellar.
          </div>
        </div>

        {newKey && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md text-sm space-y-2">
            <div className="font-medium text-amber-800 dark:text-amber-200">
              Copy this key now — it won't be shown again.
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-background/60 rounded px-2 py-1.5 text-xs break-all">{newKey}</code>
              <button
                onClick={copyKey}
                className="shrink-0 p-1.5 rounded hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
                title="Copy to clipboard"
              >
                {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4 text-amber-700 dark:text-amber-300" />}
              </button>
            </div>
            <button onClick={() => setNewKey(null)} className="text-xs text-amber-700 dark:text-amber-300 underline">
              Done, I've saved it
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <Input
            placeholder="Key name (e.g. Shortcuts, Alexa Skill)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreate() }}
          />
          <Button onClick={handleCreate} disabled={creating} className="shrink-0">
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Generate Key'}
          </Button>
        </div>

        {keys.length > 0 && (
          <div className="rounded-lg border border-border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">Name</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">Key</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">Created</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">Last used</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {keys.map(k => (
                  <tr key={k.id} className="border-t border-border/50">
                    <td className="px-3 py-2">{k.name}</td>
                    <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{k.key_prefix}…</td>
                    <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">{new Date(k.created_at).toLocaleDateString()}</td>
                    <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell">
                      {k.last_used_at ? new Date(k.last_used_at).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {confirmRevoke === k.id ? (
                        <button onClick={() => handleRevoke(k.id)} className="text-xs text-destructive underline">Confirm</button>
                      ) : (
                        <button onClick={() => setConfirmRevoke(k.id)} className="text-muted-foreground hover:text-destructive transition-colors" title="Revoke">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border p-4 space-y-3 text-sm">
        <div className="font-medium">Using the API</div>
        <p className="text-muted-foreground">
          Send your key as a bearer token: <code className="bg-muted px-1 rounded">Authorization: Bearer &lt;your key&gt;</code>
        </p>
        <div className="space-y-2">
          <Endpoint method="GET" path="/api/v1/wines" desc="List your active wines. Add ?q=search to filter, or ?all=true to include emptied bottles." />
          <Endpoint method="GET" path="/api/v1/wines/:id" desc="Get a single wine." />
          <Endpoint method="PATCH" path="/api/v1/wines/:id" desc="Update quantity_remaining, cellar_section, notes, price, or priority." />
          <Endpoint method="POST" path="/api/v1/wines/:id/drink" desc="Log a bottle drunk (decrements quantity). Body: { rating?, notes?, occasion?, date_drank? }" />
        </div>
        {baseUrl && (
          <pre className="bg-muted rounded-md p-3 text-xs overflow-x-auto">
{`curl ${baseUrl}/api/v1/wines \\
  -H "Authorization: Bearer YOUR_KEY_HERE"`}
          </pre>
        )}
      </div>
    </div>
  )
}

function Endpoint({ method, path, desc }: { method: string; path: string; desc: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-baseline gap-x-2 gap-y-0.5">
      <span className="font-mono text-xs shrink-0">
        <span className="font-semibold">{method}</span> {path}
      </span>
      <span className="text-muted-foreground text-xs">{desc}</span>
    </div>
  )
}

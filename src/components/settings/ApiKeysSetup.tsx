'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ensureApiKeysTable } from '@/actions/api-keys'
import { Loader2, KeyRound } from 'lucide-react'

export function ApiKeysSetup() {
  const router = useRouter()
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')

  const run = async () => {
    setRunning(true)
    setError('')
    try {
      await ensureApiKeysTable()
      router.refresh()
    } catch {
      setError('Something went wrong setting this up. Try again in a minute.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <div className="font-medium text-sm flex items-center gap-2"><KeyRound className="h-4 w-4" /> API Access</div>
      <p className="text-sm text-muted-foreground">
        One-time setup needed before you can generate API keys. Just tap the button — no computer required.
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={run} disabled={running}>
        {running ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Setting up...</> : 'Set Up API Access'}
      </Button>
    </div>
  )
}

export const dynamic = 'force-dynamic'

import { listApiKeys } from '@/actions/api-keys'
import { ApiKeysPanel } from '@/components/settings/ApiKeysPanel'
import { ApiKeysSetup } from '@/components/settings/ApiKeysSetup'

export default async function SettingsPage() {
  let keys: Awaited<ReturnType<typeof listApiKeys>> = []
  let needsSetup = false
  try {
    keys = await listApiKeys()
  } catch {
    needsSetup = true
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Manage API access to your cellar</p>
      </div>
      {needsSetup ? <ApiKeysSetup /> : <ApiKeysPanel initialKeys={keys} />}
    </div>
  )
}

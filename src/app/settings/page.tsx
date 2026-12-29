export const dynamic = 'force-dynamic'

import { listApiKeys } from '@/actions/api-keys'
import { ApiKeysPanel } from '@/components/settings/ApiKeysPanel'

export default async function SettingsPage() {
  const keys = await listApiKeys()

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">Manage API access to your cellar</p>
      </div>
      <ApiKeysPanel initialKeys={keys} />
    </div>
  )
}

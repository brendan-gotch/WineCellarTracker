import { randomBytes, createHash } from 'crypto'

export function generateApiKey(): { key: string; hash: string; prefix: string } {
  const raw = randomBytes(24).toString('hex')
  const key = `wct_${raw}`
  const hash = hashApiKey(key)
  const prefix = key.slice(0, 10)
  return { key, hash, prefix }
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

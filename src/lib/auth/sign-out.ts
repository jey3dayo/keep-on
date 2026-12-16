'use client'

import { ACCESS_LOGOUT_URL } from '@/constants/auth'
import { clearUserCachesBestEffort } from '@/lib/pwa/clear-user-caches'
import { clearOfflineCheckins, getAllQueuedCheckins } from '@/lib/pwa/offline-queue'

const INSPECT_TIMEOUT_MS = 700
const PURGE_TIMEOUT_MS = 700

export type SignOutQueueState = { type: 'empty' } | { type: 'pending'; count: number } | { type: 'unknown' }

export async function inspectSignOutQueue(userId: string | null): Promise<SignOutQueueState> {
  let timer: number | undefined
  try {
    const items = await Promise.race([
      getAllQueuedCheckins(),
      new Promise<undefined>((resolve) => {
        timer = window.setTimeout(resolve, INSPECT_TIMEOUT_MS)
      }),
    ])
    if (!items || (items.length > 0 && !userId)) {
      return { type: 'unknown' }
    }

    const count = items.filter((item) => item.userId === userId).length
    return count > 0 ? { count, type: 'pending' } : { type: 'empty' }
  } catch {
    return { type: 'unknown' }
  } finally {
    window.clearTimeout(timer)
  }
}

function clearLocalIdentityCache(): void {
  try {
    localStorage.removeItem('ko_identity')
  } catch {
    // localStorage 不可でもログアウト遷移は続行する。
  }
}

async function purgeThenRedirect(): Promise<void> {
  try {
    await Promise.race([
      Promise.allSettled([clearUserCachesBestEffort(), clearOfflineCheckins()]),
      new Promise<void>((resolve) => setTimeout(resolve, PURGE_TIMEOUT_MS)),
    ])
  } finally {
    // purge が失敗・timeout しても Access のログアウトへは必ず遷移する
    window.location.assign(ACCESS_LOGOUT_URL)
  }
}

/** Access 遷移前に、現在ユーザーのローカル identity・キャッシュ・オフラインキューを破棄する。 */
export function signOut(): Promise<void> {
  clearLocalIdentityCache()
  return purgeThenRedirect().catch(() => undefined)
}

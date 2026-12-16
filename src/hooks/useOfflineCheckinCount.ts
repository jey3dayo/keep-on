'use client'

import { useEffect, useState } from 'react'
import { OFFLINE_CHECKINS_CHANGED, SW_MSG_SYNC_COMPLETE } from '@/constants/pwa'
import { useIdentity } from '@/contexts/IdentityContext'
import { getAllQueuedCheckins } from '@/lib/pwa/offline-queue'

type PendingCount = number | 'unavailable'

interface QueueSnapshot {
  count: PendingCount
  owner: string
}

export function useOfflineCheckinCount(): PendingCount | null {
  const { isLoaded, userId } = useIdentity()
  const owner = isLoaded ? userId : null
  const [snapshot, setSnapshot] = useState<QueueSnapshot | null>(null)

  useEffect(() => {
    if (!owner) {
      return
    }

    let active = true
    let revision = 0

    const refresh = () => {
      const requested = ++revision
      const publish = (count: PendingCount) => {
        if (active && requested === revision) {
          setSnapshot({ count, owner })
        }
      }

      getAllQueuedCheckins().then(
        (items) => publish(items.filter((item) => item.userId === owner).length),
        () => publish('unavailable')
      )
    }

    const onWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === OFFLINE_CHECKINS_CHANGED || event.data?.type === SW_MSG_SYNC_COMPLETE) {
        refresh()
      }
    }
    const worker = navigator.serviceWorker
    worker?.addEventListener('message', onWorkerMessage)
    window.addEventListener(OFFLINE_CHECKINS_CHANGED, refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    refresh()

    return () => {
      active = false
      worker?.removeEventListener('message', onWorkerMessage)
      window.removeEventListener(OFFLINE_CHECKINS_CHANGED, refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [owner])

  return snapshot?.owner === owner ? snapshot.count : null
}

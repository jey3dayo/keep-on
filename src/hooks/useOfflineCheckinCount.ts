'use client'

import { useEffect, useState } from 'react'
import { OFFLINE_CHECKINS_CHANGED, SW_MSG_QUEUE_CHANGES_SUPPORTED, SW_MSG_SYNC_COMPLETE } from '@/constants/pwa'
import { useIdentity } from '@/contexts/IdentityContext'
import { openOfflineCheckinChangesChannel } from '@/lib/pwa/offline-checkin-changes'
import { getAllQueuedCheckins } from '@/lib/pwa/offline-queue'

const LEGACY_REFRESH_DELAYS_MS = [750, 2500, 7500, 20_000]

type PendingCount = number | 'unavailable' | { lastKnownCount: number }

interface QueueSnapshot {
  count: PendingCount
  owner: string
}

export function useOfflineCheckinCount(): PendingCount | null {
  const { isLoaded, userId } = useIdentity()
  const owner = isLoaded ? userId : null
  const [snapshot, setSnapshot] = useState<QueueSnapshot | null>(null)
  const [previousOwner, setPreviousOwner] = useState(owner)

  if (previousOwner !== owner) {
    setPreviousOwner(owner)
    setSnapshot(null)
  }

  useEffect(() => {
    if (!owner) {
      return
    }

    const worker = navigator.serviceWorker
    const channel = openOfflineCheckinChangesChannel()
    let active = true
    let revision = 0
    let fallbackAttempt = 0
    let fallbackTimer: number | undefined
    let receivesQueueChanges = false

    const stopFallback = () => window.clearTimeout(fallbackTimer)
    const shouldCheckLegacyWorker = () =>
      !receivesQueueChanges &&
      !!worker?.controller &&
      'SyncManager' in window &&
      navigator.onLine &&
      document.visibilityState === 'visible'

    const readQueue = () => {
      const requested = ++revision
      getAllQueuedCheckins().then(
        (items) => {
          if (!active || requested !== revision) {
            return
          }

          const count = items.filter((item) => item.userId === owner).length
          if (count > 0 && shouldCheckLegacyWorker()) {
            const delay = LEGACY_REFRESH_DELAYS_MS[fallbackAttempt++]
            if (delay === undefined) {
              setSnapshot({ count: { lastKnownCount: count }, owner })
              return
            }
            fallbackTimer = window.setTimeout(readQueue, delay)
          }
          setSnapshot({ count, owner })
        },
        () => {
          if (active && requested === revision) {
            setSnapshot({ count: 'unavailable', owner })
          }
        }
      )
    }

    const invalidate = () => {
      stopFallback()
      fallbackAttempt = 0
      readQueue()
    }

    const onWorkerMessage = (event: MessageEvent<unknown>) => {
      const { data } = event
      if (typeof data !== 'object' || data === null || !('type' in data)) {
        return
      }

      const fromController = event.source !== null && event.source === worker?.controller
      if (data.type === SW_MSG_QUEUE_CHANGES_SUPPORTED && fromController && !receivesQueueChanges) {
        receivesQueueChanges = true
        invalidate()
      }
      if (data.type === OFFLINE_CHECKINS_CHANGED && fromController) {
        receivesQueueChanges = true
      }
      if (data.type === OFFLINE_CHECKINS_CHANGED || data.type === SW_MSG_SYNC_COMPLETE) {
        invalidate()
      }
    }

    const queryWorkerSupport = () => {
      try {
        worker?.controller?.postMessage({ type: SW_MSG_QUEUE_CHANGES_SUPPORTED })
      } catch {
        receivesQueueChanges = false
      }
    }

    const onControllerChange = () => {
      receivesQueueChanges = false
      queryWorkerSupport()
      invalidate()
    }

    const onBroadcast = (event: MessageEvent<unknown>) => {
      if (event.data === null) {
        invalidate()
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        invalidate()
      } else {
        stopFallback()
      }
    }

    channel?.addEventListener('message', onBroadcast)
    worker?.addEventListener('message', onWorkerMessage)
    worker?.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener(OFFLINE_CHECKINS_CHANGED, invalidate)
    window.addEventListener('focus', invalidate)
    window.addEventListener('online', invalidate)
    window.addEventListener('offline', stopFallback)
    queryWorkerSupport()
    invalidate()

    return () => {
      active = false
      stopFallback()
      channel?.removeEventListener('message', onBroadcast)
      channel?.close()
      worker?.removeEventListener('message', onWorkerMessage)
      worker?.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener(OFFLINE_CHECKINS_CHANGED, invalidate)
      window.removeEventListener('focus', invalidate)
      window.removeEventListener('online', invalidate)
      window.removeEventListener('offline', stopFallback)
    }
  }, [owner])

  return snapshot?.owner === owner ? snapshot.count : null
}

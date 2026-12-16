'use client'

import { CloudUpload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SYNC_INDICATOR_DELAY_MS, SYNC_INDICATOR_MIN_DISPLAY_MS } from '@/constants/sync'
import { useSyncContext } from '@/contexts/SyncContext'
import { useOfflineCheckinCount } from '@/hooks/useOfflineCheckinCount'
import { cn } from '@/lib/utils'

const FADE_MS = 150

export function SyncIndicator() {
  const { t } = useTranslation()
  const { isSyncing } = useSyncContext()
  const pendingOffline = useOfflineCheckinCount()
  const [showSyncIcon, setShowSyncIcon] = useState(false)
  const [shouldRender, setShouldRender] = useState(false)
  const [entered, setEntered] = useState(false)
  const delayTimerRef = useRef<NodeJS.Timeout | null>(null)
  const minDisplayTimerRef = useRef<NodeJS.Timeout | null>(null)
  const fadeTimerRef = useRef<NodeJS.Timeout | null>(null)
  const isDisplayingRef = useRef(false)

  useEffect(() => {
    if (isSyncing) {
      // 既存の最低表示時間タイマーをクリア
      if (minDisplayTimerRef.current) {
        clearTimeout(minDisplayTimerRef.current)
        minDisplayTimerRef.current = null
      }

      // 既存の遅延タイマーもクリア（短時間で開始→終了→再開始した場合）
      if (delayTimerRef.current) {
        clearTimeout(delayTimerRef.current)
        delayTimerRef.current = null
      }

      // 遅延してから同期アイコンを表示
      delayTimerRef.current = setTimeout(() => {
        setShowSyncIcon(true)
        isDisplayingRef.current = true
      }, SYNC_INDICATOR_DELAY_MS)
    } else {
      // 同期終了時
      if (delayTimerRef.current) {
        // まだ表示前なら表示をキャンセル
        clearTimeout(delayTimerRef.current)
        delayTimerRef.current = null
      }

      if (isDisplayingRef.current) {
        // 既に表示中の場合は最低表示時間を確保してから非表示
        minDisplayTimerRef.current = setTimeout(() => {
          setShowSyncIcon(false)
          isDisplayingRef.current = false
        }, SYNC_INDICATOR_MIN_DISPLAY_MS)
      }
    }

    return () => {
      if (delayTimerRef.current) {
        clearTimeout(delayTimerRef.current)
      }
      if (minDisplayTimerRef.current) {
        clearTimeout(minDisplayTimerRef.current)
      }
    }
  }, [isSyncing])

  useEffect(() => {
    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current)
      fadeTimerRef.current = null
    }

    if (showSyncIcon) {
      setShouldRender(true)
      const frame = requestAnimationFrame(() => {
        setEntered(true)
      })
      return () => cancelAnimationFrame(frame)
    }

    setEntered(false)
    fadeTimerRef.current = setTimeout(() => {
      setShouldRender(false)
      fadeTimerRef.current = null
    }, FADE_MS)
  }, [showSyncIcon])

  useEffect(
    () => () => {
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current)
      }
    },
    []
  )

  let statusText: string | undefined
  if (pendingOffline === 'unavailable') {
    statusText = t('shell.offlineQueueUnavailable')
  } else if (typeof pendingOffline === 'number' && pendingOffline > 0) {
    statusText = t('shell.offlineQueuePending', { count: pendingOffline })
  } else if (pendingOffline && typeof pendingOffline === 'object') {
    statusText = t('shell.offlineQueueLastKnown', { count: pendingOffline.lastKnownCount })
  }

  return (
    <div
      aria-atomic="true"
      aria-label={!statusText && showSyncIcon ? t('shell.syncing') : undefined}
      aria-live="polite"
      className={cn(
        'flex h-9 shrink-0 items-center justify-center text-foreground/80',
        statusText ? 'whitespace-nowrap px-1 font-medium text-xs' : 'w-9 rounded-full'
      )}
      role="status"
    >
      {statusText ??
        (shouldRender ? (
          <CloudUpload
            aria-hidden="true"
            className="surface-fade h-5 w-5"
            data-entered={entered ? 'true' : undefined}
          />
        ) : null)}
    </div>
  )
}

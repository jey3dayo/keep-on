'use client'

import { X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/basics/Button'
import i18n from '@/lib/i18n'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const IOS_REGEX = /iPad|iPhone|iPod/
const SURFACE_EXIT_MS = 300

export function A2HSPrompt() {
  const pathname = usePathname()
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIOSPrompt, setShowIOSPrompt] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [shouldRender, setShouldRender] = useState(false)
  const [entered, setEntered] = useState(false)
  const exitTimerRef = useRef<NodeJS.Timeout | null>(null)

  const isVisible = !dismissed && pathname === '/dashboard' && (Boolean(deferredPrompt) || showIOSPrompt)

  useEffect(() => {
    // 既にPWAとして起動している場合は非表示
    if (window.matchMedia('(display-mode: standalone)').matches) {
      return
    }
    // 既に非表示設定済み
    if (localStorage.getItem('a2hs-dismissed') === 'true') {
      return
    }

    // Chrome/Edge向け beforeinstallprompt
    const handlePrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handlePrompt)

    // iOS Safari判定
    const isIOS = IOS_REGEX.test(navigator.userAgent)
    const isStandalone = 'standalone' in navigator && (navigator as Navigator & { standalone?: boolean }).standalone
    if (isIOS && !isStandalone) {
      setShowIOSPrompt(true)
    }

    return () => window.removeEventListener('beforeinstallprompt', handlePrompt)
  }, [])

  useEffect(() => {
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current)
      exitTimerRef.current = null
    }

    if (isVisible) {
      setShouldRender(true)
      const frame = requestAnimationFrame(() => {
        setEntered(true)
      })
      return () => cancelAnimationFrame(frame)
    }

    setEntered(false)
    exitTimerRef.current = setTimeout(() => {
      setShouldRender(false)
      exitTimerRef.current = null
    }, SURFACE_EXIT_MS)
  }, [isVisible])

  useEffect(
    () => () => {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current)
      }
    },
    []
  )

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) {
      return
    }
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setDeferredPrompt(null)
    }
  }, [deferredPrompt])

  const handleDismiss = useCallback(() => {
    setDismissed(true)
    localStorage.setItem('a2hs-dismissed', 'true')
  }, [])

  if (!shouldRender) {
    return null
  }

  const promptBody = deferredPrompt ? (
    <>
      <p className="pr-6 font-medium text-foreground text-sm">{i18n.t('pwa.title')}</p>
      <p className="mt-1 text-muted-foreground text-xs">{i18n.t('pwa.description')}</p>
      <Button className="mt-3 w-full" onClick={handleInstall} type="button" variant="default">
        {i18n.t('pwa.install')}
      </Button>
    </>
  ) : (
    <>
      <p className="pr-6 font-medium text-foreground text-sm">{i18n.t('pwa.title')}</p>
      <p className="mt-2 text-muted-foreground text-xs">
        <span className="inline-flex items-center gap-1">
          <span>{i18n.t('pwa.iosBeforeShare')}</span>
          <span className="inline-block rounded bg-muted px-1">{i18n.t('pwa.iosShare')}</span>
          <span>{i18n.t('pwa.iosAfterShare')}</span>
        </span>
        <br />
        <span>{i18n.t('pwa.iosAdd')}</span>
      </p>
    </>
  )

  // sonner の mobileOffset と同じ判断で統一し、モバイルではタブバー 3.5rem + 余白 1rem と safe-area を避ける。
  // md 幅ではタブバーが無いため、standalone でも従来どおり 1rem + safe-area を確保する。
  return (
    <div
      className="surface-from-bottom fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-4 z-50 rounded-lg border border-border bg-card p-4 shadow-lg sm:left-auto sm:w-80 md:bottom-[calc(1rem+env(safe-area-inset-bottom))]"
      data-entered={entered ? 'true' : undefined}
    >
      <Button
        aria-label={i18n.t('pwa.close')}
        className="absolute top-2 right-2 text-muted-foreground hover:bg-transparent hover:text-foreground"
        onClick={handleDismiss}
        size="icon"
        type="button"
        variant="ghost"
      >
        <X className="h-4 w-4" />
      </Button>
      {promptBody}
    </div>
  )
}

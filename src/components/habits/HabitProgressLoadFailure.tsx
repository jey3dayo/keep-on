'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useTransition } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/basics/Button'
import { PageShell } from '@/components/PageShell'

interface HabitProgressLoadFailureProps {
  previousDateLabel?: string
}

export function HabitProgressLoadFailure({ previousDateLabel }: HabitProgressLoadFailureProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const retry = useCallback(() => {
    startTransition(() => router.refresh())
  }, [router])

  return (
    <PageShell className="items-center justify-center text-center" gap="gap-4">
      <div className="space-y-1" role="status">
        <h2 className="font-semibold text-foreground text-lg">{t('dashboard.loadFailure.title')}</h2>
        {previousDateLabel !== undefined && (
          <p className="text-muted-foreground text-sm">
            {t('dashboard.loadFailure.previousDate', { date: previousDateLabel })}
          </p>
        )}
      </div>
      <Button aria-busy={pending} disabled={pending} onClick={retry} size="lg" variant="outline">
        {t('recovery.retry')}
      </Button>
    </PageShell>
  )
}

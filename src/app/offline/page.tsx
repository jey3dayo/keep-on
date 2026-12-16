import type { Metadata } from 'next'
import Link from 'next/link'
import i18n from '@/lib/i18n-server'

export const metadata: Metadata = {
  description: i18n.t('recovery.offline.metaDescription'),
  title: i18n.t('recovery.offline.metaTitle'),
}

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background" id="main-content" tabIndex={-1}>
      <div className="space-y-6 p-8 text-center">
        <div className="text-6xl">📴</div>
        <h1 className="font-bold text-2xl text-foreground">{i18n.t('recovery.offline.title')}</h1>
        <p className="text-muted-foreground">
          {i18n.t('recovery.offline.message')}
          <br />
          {i18n.t('recovery.offline.nextStep')}
        </p>
        <Link
          className="inline-block rounded-md bg-primary px-6 py-3 text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          href="/"
        >
          {i18n.t('recovery.retry')}
        </Link>
      </div>
    </main>
  )
}

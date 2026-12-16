import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { PageShell } from '@/components/PageShell'
import { AccountSettings } from '@/components/settings/AccountSettings'
import { DayStartHourSettings } from '@/components/settings/DayStartHourSettings'
import { ThemeSettings } from '@/components/settings/ThemeSettings'
import { WeekStartSettings } from '@/components/settings/WeekStartSettings'
import { SIGN_IN_PATH } from '@/constants/auth'
import { COLOR_THEME_COOKIE_KEY, isColorTheme } from '@/constants/theme'
import i18n from '@/lib/i18n-server'
import { syncUser } from '@/lib/user'

export const metadata: Metadata = {
  description: i18n.t('settings.metaDescription'),
  openGraph: {
    description: i18n.t('settings.shareDescription'),
    title: i18n.t('settings.metaTitle'),
    type: 'website',
  },
  title: i18n.t('settings.metaTitle'),
}

export default async function SettingsPage() {
  const cookieStore = await cookies()
  const rawColorTheme = cookieStore.get(COLOR_THEME_COOKIE_KEY)?.value ?? null
  const initialColorTheme = rawColorTheme && isColorTheme(rawColorTheme) ? rawColorTheme : undefined

  const user = await syncUser()

  if (!user) {
    redirect(SIGN_IN_PATH)
  }

  return (
    <PageShell>
      <header>
        <p className="text-muted-foreground">{i18n.t('settings.intro')}</p>
      </header>
      <section className="grid min-w-0 gap-6 lg:grid-cols-2">
        <ThemeSettings className="min-w-0" initialColorTheme={initialColorTheme} />
        <WeekStartSettings className="min-w-0" key={user.id} weekStart={user.weekStart} />
        <DayStartHourSettings className="min-w-0" initialDayStartHour={user.dayStartHour} />
        <AccountSettings className="min-w-0" />
      </section>
    </PageShell>
  )
}

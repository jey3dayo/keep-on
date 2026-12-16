import { subDays } from 'date-fns'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Button } from '@/components/basics/Button'
import { Icon, type IconName } from '@/components/basics/Icon'
import { HabitProgressLoadFailure } from '@/components/habits/HabitProgressLoadFailure'
import { PageShell } from '@/components/PageShell'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { SIGN_IN_PATH } from '@/constants/auth'
import { PERIOD_DISPLAY_NAME, PERIODS, type Period } from '@/constants/habit'
import i18n from '@/lib/i18n-server'
import {
  createRequestMeta,
  formatError,
  isDatabaseError,
  isTimeoutError,
  logInfo,
  logSpan,
  logSpanOptional,
  logWarn,
} from '@/lib/logging'
import { getCheckinCountsByDateRange, getTotalCheckinsByUserId } from '@/lib/queries/checkin'
import { getHabitsWithProgress } from '@/lib/queries/habit'
import { getServerDateKey } from '@/lib/server/date'
import { getRequestTimeoutMs } from '@/lib/server/timeout'
import { syncUser } from '@/lib/user'
import { formatDateKey, parseDateKey } from '@/lib/utils/date'

export const metadata: Metadata = {
  description: i18n.t('analytics.metaDescription'),
  openGraph: {
    description: i18n.t('analytics.shareDescription'),
    title: i18n.t('analytics.metaTitle'),
    type: 'website',
  },
  title: i18n.t('analytics.metaTitle'),
}

const periodStyles: Record<Period, { accent: string; bar: string; badge: string }> = {
  daily: {
    accent: 'text-emerald-600 dark:text-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-200',
    bar: 'bg-emerald-500 dark:bg-emerald-400',
  },
  monthly: {
    accent: 'text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-200',
    bar: 'bg-amber-500 dark:bg-amber-400',
  },
  weekly: {
    accent: 'text-sky-600 dark:text-sky-400',
    badge: 'bg-sky-500/15 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200',
    bar: 'bg-sky-500 dark:bg-sky-400',
  },
}

export default async function AnalyticsPage() {
  const timeoutMs = getRequestTimeoutMs()
  const requestMeta = createRequestMeta('/analytics')

  logInfo('request.analytics:start', requestMeta)

  const user = await logSpanOptional('analytics.syncUser', () => syncUser(), requestMeta, { timeoutMs })

  if (!user) {
    logInfo('analytics.syncUser:missing', requestMeta)
    redirect(SIGN_IN_PATH)
  }

  const dateKey = await getServerDateKey({ dayStartHour: user.dayStartHour })
  const baseDate = parseDateKey(dateKey)
  const startDateKey = formatDateKey(subDays(baseDate, 6))
  const endDateKey = formatDateKey(baseDate)
  const dayFormatter = new Intl.DateTimeFormat('ja-JP', { day: 'numeric', month: 'numeric' })
  const numberFormatter = new Intl.NumberFormat('ja-JP')
  const averageFormatter = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1, minimumFractionDigits: 1 })

  // 待ち時間短縮のため集計クエリを並列実行
  const results = await Promise.all([
    logSpan(
      'analytics.habits',
      () => getHabitsWithProgress(user.id, user.externalId, dateKey, user.weekStart),
      requestMeta,
      {
        timeoutMs,
      }
    ),
    logSpan('analytics.checkins.total', () => getTotalCheckinsByUserId(user.id), requestMeta, { timeoutMs }),
    logSpan(
      'analytics.checkins.range',
      () => getCheckinCountsByDateRange(user.id, startDateKey, endDateKey),
      requestMeta,
      { timeoutMs }
    ),
  ]).catch((error: unknown) => {
    if (!(isDatabaseError(error) || isTimeoutError(error))) {
      throw error
    }
    logWarn('analytics.data:unavailable', { ...requestMeta, error: formatError(error) })
    return null
  })

  if (!results) {
    return <HabitProgressLoadFailure />
  }

  const [habits, totalCheckins, checkinsByDate] = results
  const activityMap = new Map(checkinsByDate.map((entry) => [entry.date, entry.count]))
  const todayCheckins = activityMap.get(dateKey) ?? 0

  logInfo('request.analytics:end', {
    ...requestMeta,
    habits: habits.length,
    todayCheckins,
    totalCheckins,
  })

  const totalHabits = habits.length
  // 進行中の習慣をカウント（少しでも進捗がある習慣）
  const activeHabits = habits.filter((habit) => habit.currentProgress > 0).length
  const activeRate = totalHabits > 0 ? Math.round((activeHabits / totalHabits) * 100) : 0
  const totalStreak = habits.reduce((sum, habit) => sum + habit.streak, 0)

  const periodBreakdown = PERIODS.map((period) => {
    const periodHabits = habits.filter((habit) => habit.period === period)
    // 進行中の習慣をカウント（少しでも進捗がある習慣）
    const active = periodHabits.filter((habit) => habit.currentProgress > 0).length
    const rate = periodHabits.length > 0 ? Math.round((active / periodHabits.length) * 100) : 0

    return {
      active,
      period,
      rate,
      total: periodHabits.length,
    }
  })

  const activityDays = Array.from({ length: 7 }, (_, index) => subDays(baseDate, 6 - index))
  const activityData = activityDays.map((day) => {
    const key = formatDateKey(day)
    return {
      count: activityMap.get(key) ?? 0,
      key,
      label: dayFormatter.format(day),
    }
  })
  const rangeLabel =
    activityDays.length > 0
      ? `${dayFormatter.format(activityDays[0])}〜${dayFormatter.format(activityDays.at(-1) ?? activityDays[0])}`
      : '-'
  const activityMax = Math.max(1, ...activityData.map((entry) => entry.count))
  const activityTotal = activityData.reduce((sum, entry) => sum + entry.count, 0)
  const activityAverage = Math.round((activityTotal / activityData.length) * 10) / 10
  const activityAverageLabel = averageFormatter.format(activityAverage)
  const activityActiveDays = activityData.filter((entry) => entry.count > 0).length
  const activityPeakFallback = { count: 0, key: 'peak', label: '-' }
  const activityPeak =
    activityData.length > 0
      ? activityData.reduce((best, entry) => (entry.count > best.count ? entry : best), activityData[0])
      : activityPeakFallback

  return (
    <PageShell>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-border/60 bg-card px-2.5 py-1 text-muted-foreground text-xs">
            {i18n.t('analytics.week.range', { rangeLabel })}
          </span>
        </div>
        <p className="text-muted-foreground">{i18n.t('analytics.intro')}</p>
        <div className="flex flex-wrap gap-2 text-muted-foreground text-xs">
          <span className="rounded-full border border-border/60 bg-card px-2.5 py-1">
            {i18n.t('analytics.week.days', { days: numberFormatter.format(activityActiveDays) })}
          </span>
          <span className="rounded-full border border-border/60 bg-card px-2.5 py-1">
            {i18n.t('analytics.week.total', { total: numberFormatter.format(activityTotal) })}
          </span>
          <span className="rounded-full border border-border/60 bg-card px-2.5 py-1">
            {i18n.t('analytics.week.peak', {
              checkins: numberFormatter.format(activityPeak.count),
              day: activityPeak.label,
            })}
          </span>
        </div>
      </header>

      {totalHabits === 0 ? (
        <EmptyState />
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatCard
              accent="text-accent"
              accentBar="bg-accent"
              accentBg="bg-accent/20"
              icon="check"
              label={i18n.t('analytics.stats.completedToday')}
              note={i18n.t('analytics.stats.checkins')}
              value={numberFormatter.format(todayCheckins)}
            />
            <StatCard
              accent="text-emerald-600 dark:text-emerald-400"
              accentBar="bg-emerald-500 dark:bg-emerald-400"
              accentBg="bg-emerald-500/15 dark:bg-emerald-400/15"
              icon="target"
              label={i18n.t('analytics.stats.activity')}
              note={i18n.t('analytics.stats.activeHabits', {
                active: numberFormatter.format(activeHabits),
                total: numberFormatter.format(totalHabits),
              })}
              progress={activeRate}
              value={`${numberFormatter.format(activeRate)}%`}
            />
            <StatCard
              accent="text-orange-500 dark:text-orange-400"
              accentBar="bg-orange-500 dark:bg-orange-400"
              accentBg="bg-orange-500/15 dark:bg-orange-400/15"
              icon="flame"
              label={i18n.t('analytics.stats.streak')}
              note={i18n.t('analytics.stats.streakNote')}
              value={numberFormatter.format(totalStreak)}
            />
            <StatCard
              accent="text-sky-600 dark:text-sky-400"
              accentBar="bg-sky-500 dark:bg-sky-400"
              accentBg="bg-sky-500/15 dark:bg-sky-400/15"
              icon="circle-check"
              label={i18n.t('analytics.stats.total')}
              note={i18n.t('analytics.stats.totalNote')}
              value={numberFormatter.format(totalCheckins)}
            />
          </section>

          <section className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Card className="border-border/60 bg-card/80 shadow-sm">
              <CardHeader className="pb-3">
                <h2 className="text-balance font-semibold leading-none tracking-tight">
                  {i18n.t('analytics.week.title')}
                </h2>
                <CardDescription>
                  {i18n.t('analytics.week.summary', {
                    average: activityAverageLabel,
                    rangeLabel,
                    total: numberFormatter.format(activityTotal),
                  })}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <div aria-hidden="true" className="grid grid-cols-7 gap-3">
                    {activityData.map((entry) => {
                      const ratio = entry.count === 0 ? 0 : Math.max(0.08, entry.count / activityMax)
                      return (
                        <div className="flex flex-col items-center gap-2" key={entry.key}>
                          <div className="flex h-28 w-full items-end">
                            <div className="flex h-full w-full items-end rounded-full bg-muted/70 p-1">
                              <div
                                className="h-full w-full origin-bottom rounded-full bg-primary transition-transform duration-300 motion-reduce:transition-none"
                                style={{ transform: `scaleY(${ratio})` }}
                              />
                            </div>
                          </div>
                          <span className="text-muted-foreground text-xs">{entry.label}</span>
                          <span className="font-semibold text-foreground text-xs">
                            {numberFormatter.format(entry.count)}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  <ul className="sr-only">
                    {activityData.map((entry) => (
                      <li key={`${entry.key}-summary`}>
                        {i18n.t('analytics.week.checkins', {
                          checkins: numberFormatter.format(entry.count),
                          day: entry.label,
                        })}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="grid gap-4 border-border/60 border-t pt-4 sm:grid-cols-3">
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs">{i18n.t('analytics.week.activeDays')}</p>
                    <p className="font-semibold text-foreground text-sm">
                      {i18n.t('analytics.week.daysValue', { days: numberFormatter.format(activityActiveDays) })}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs">{i18n.t('analytics.week.peakDay')}</p>
                    <p className="font-semibold text-foreground text-sm">
                      {i18n.t('analytics.week.peakValue', {
                        checkins: numberFormatter.format(activityPeak.count),
                        day: activityPeak.label,
                      })}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground text-xs">{i18n.t('analytics.week.average')}</p>
                    <p className="font-semibold text-foreground text-sm">
                      {i18n.t('analytics.week.averageValue', { average: activityAverageLabel })}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80 shadow-sm">
              <CardHeader className="pb-3">
                <h2 className="text-balance font-semibold leading-none tracking-tight">
                  {i18n.t('analytics.period.title')}
                </h2>
                <CardDescription>{i18n.t('analytics.period.description')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {periodBreakdown.map((entry) => (
                  <div className="space-y-2 rounded-lg border border-border/60 bg-muted/30 p-3" key={entry.period}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-foreground">{PERIOD_DISPLAY_NAME[entry.period]}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${periodStyles[entry.period].badge}`}>
                        {numberFormatter.format(entry.rate)}%
                      </span>
                    </div>
                    <p className="text-muted-foreground text-xs">
                      {i18n.t('analytics.period.progress', {
                        active: numberFormatter.format(entry.active),
                        total: numberFormatter.format(entry.total),
                      })}
                    </p>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
                      <div
                        className={`h-full w-full ${periodStyles[entry.period].bar} rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none`}
                        style={{ transform: `translateX(-${100 - entry.rate}%)` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>
        </>
      )}
    </PageShell>
  )
}

function StatCard({
  label,
  value,
  note,
  icon,
  accent,
  accentBar,
  accentBg,
  progress,
}: {
  label: string
  value: string | number
  note: string
  icon: IconName
  accent: string
  accentBar: string
  accentBg: string
  progress?: number
}) {
  return (
    <Card className="relative overflow-hidden border-border/60 bg-card/80 p-4 shadow-sm">
      <div aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${accentBar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-muted-foreground text-xs">{label}</p>
          <p className="font-bold text-2xl text-foreground">{value}</p>
          <p className="text-muted-foreground text-xs">{note}</p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-full ${accentBg}`}>
          <Icon aria-hidden="true" className={`h-5 w-5 ${accent}`} name={icon} />
        </div>
      </div>
      {typeof progress === 'number' && (
        <div className="mt-4">
          <span className="sr-only">{i18n.t('analytics.period.achievement', { progress })}</span>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className="h-full w-full rounded-full bg-primary transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{ transform: `translateX(-${100 - progress}%)` }}
            />
          </div>
        </div>
      )}
    </Card>
  )
}

function EmptyState() {
  return (
    <Card className="flex flex-col items-center justify-center gap-4 p-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
        <Icon aria-hidden="true" className="h-6 w-6 text-muted-foreground" name="sparkles" />
      </div>
      <div className="space-y-2">
        <h2 className="text-balance font-semibold text-foreground text-lg">{i18n.t('analytics.empty.title')}</h2>
        <p className="text-muted-foreground text-sm">{i18n.t('analytics.empty.description')}</p>
      </div>
      <Button asChild size="lg" variant="default">
        <Link href="/habits/new">{i18n.t('analytics.empty.create')}</Link>
      </Button>
    </Card>
  )
}

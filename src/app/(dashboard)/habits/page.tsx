import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Button } from '@/components/basics/Button'
import { Icon } from '@/components/basics/Icon'
import { HabitProgressLoadFailure } from '@/components/habits/HabitProgressLoadFailure'
import { HabitsListClient } from '@/components/habits/HabitsListClient'
import { PageShell } from '@/components/PageShell'
import { SIGN_IN_PATH } from '@/constants/auth'
import { getHabitsCacheSnapshot } from '@/lib/cache/habit-cache'
import { withDbRetry } from '@/lib/db-retry'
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
import { getArchivedHabits, getHabitsWithProgress } from '@/lib/queries/habit'
import { getServerDateKey } from '@/lib/server/date'
import { getRequestTimeoutMs } from '@/lib/server/timeout'
import { syncUser } from '@/lib/user'
import { formatDateLabel, parseDateKey } from '@/lib/utils/date'
import type { HabitWithProgress } from '@/types/habit'

export const metadata: Metadata = {
  description: i18n.t('habits.list.metaDescription'),
  openGraph: {
    description: i18n.t('habits.list.shareDescription'),
    title: i18n.t('habits.list.shareTitle'),
    type: 'website',
  },
  title: i18n.t('habits.list.metaTitle'),
}

type ArchivedHabit = Awaited<ReturnType<typeof getArchivedHabits>>[number]

function toArchivedHabit(habit: ArchivedHabit): HabitWithProgress {
  return {
    ...habit,
    archived: true,
    completionRate: 0,
    currentProgress: 0,
    skippedToday: false,
    streak: 0,
  }
}

export default async function HabitsPage() {
  const timeoutMs = getRequestTimeoutMs()
  const requestMeta = createRequestMeta('/habits')
  const now = new Date()

  logInfo('request.habits:start', requestMeta)

  const user = await logSpanOptional('habits.syncUser', () => syncUser(), requestMeta, { timeoutMs })

  if (!user) {
    logInfo('habits.syncUser:missing', requestMeta)
    redirect(SIGN_IN_PATH)
  }

  // dayStartHour はユーザー設定なので syncUser 後に算出する（getServerDateKey 自体は cookie 読み取りのみで
  // DB 往復は増えない）
  const dateKey = await getServerDateKey({ date: now, dayStartHour: user.dayStartHour })
  // 表示の「今日」は記録先の dateKey と一致させる（ズレると記録と表示が食い違う）
  const todayLabel = formatDateLabel(parseDateKey(dateKey))

  const cacheSnapshot = await getHabitsCacheSnapshot(user.id)
  const todaySnapshot = cacheSnapshot?.dateKey === dateKey ? cacheSnapshot : null

  const [activeHabitsResult, archivedHabitsResult] = await Promise.allSettled([
    logSpan(
      'habits.progress.query',
      () =>
        withDbRetry(
          'habits.progress',
          () => getHabitsWithProgress(user.id, user.externalId, dateKey, user.weekStart, todaySnapshot),
          { timeoutMs }
        ),
      requestMeta,
      { timeoutMs }
    ),
    logSpan(
      'habits.archived.query',
      () => withDbRetry('habits.archived', () => getArchivedHabits(user.id), { timeoutMs }),
      requestMeta,
      { timeoutMs }
    ),
  ])

  let activeHabits: HabitWithProgress[]
  if (activeHabitsResult.status === 'fulfilled') {
    activeHabits = activeHabitsResult.value
  } else {
    const error = activeHabitsResult.reason
    if (!(isTimeoutError(error) || isDatabaseError(error))) {
      throw error
    }
    logWarn(todaySnapshot ? 'habits.progress:stale-fallback' : 'habits.progress:unavailable', {
      ...requestMeta,
      cachedDateKey: cacheSnapshot?.dateKey,
      error: formatError(error),
      requestedDateKey: dateKey,
    })
    if (!todaySnapshot) {
      return <HabitProgressLoadFailure />
    }
    activeHabits = todaySnapshot.habits
  }

  let archivedHabits: ArchivedHabit[] | null = null
  if (archivedHabitsResult.status === 'fulfilled') {
    archivedHabits = archivedHabitsResult.value
  } else if (isTimeoutError(archivedHabitsResult.reason) || isDatabaseError(archivedHabitsResult.reason)) {
    logWarn('habits.archived:unavailable', { ...requestMeta, error: formatError(archivedHabitsResult.reason) })
  } else {
    throw archivedHabitsResult.reason
  }

  const allHabits = [...activeHabits, ...(archivedHabits ?? []).map(toArchivedHabit)]

  logInfo('request.habits:end', {
    ...requestMeta,
    active: activeHabits.length,
    archived: archivedHabits?.length ?? null,
    habits: allHabits.length,
  })

  return (
    <PageShell>
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{i18n.t('habits.list.intro')}</p>
        <Button asChild size="lg" variant="default">
          <Link href="/habits/new?step=preset">
            <Icon className="mr-2" name="plus" size={20} />
            {i18n.t('habits.table.createCta')}
          </Link>
        </Button>
      </div>
      <HabitsListClient archivedUnavailable={archivedHabits === null} habits={allHabits} todayLabel={todayLabel} />
    </PageShell>
  )
}

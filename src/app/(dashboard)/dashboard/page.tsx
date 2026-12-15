import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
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
  logSpanOptional,
  logWarn,
} from '@/lib/logging'
import { getHabitsWithProgress } from '@/lib/queries/habit'
import { getServerDateKey } from '@/lib/server/date'
import { getRequestTimeoutMs } from '@/lib/server/timeout'
import { syncUser } from '@/lib/user'
import { formatDateLabel, parseDateKey } from '@/lib/utils/date'
import type { HabitWithProgress } from '@/types/habit'
import { DashboardWrapper } from './DashboardWrapper'

export const metadata: Metadata = {
  description: i18n.t('dashboard.metaDescription'),
  openGraph: {
    description: i18n.t('dashboard.shareDescription'),
    title: i18n.t('dashboard.metaTitle'),
    type: 'website',
  },
  title: i18n.t('dashboard.metaTitle'),
}

export default async function DashboardPage() {
  const timeoutMs = getRequestTimeoutMs()
  const requestMeta = createRequestMeta('/dashboard')
  const now = new Date()

  logInfo('request.dashboard:start', requestMeta)

  const user = await logSpanOptional('dashboard.syncUser', () => syncUser(), requestMeta, { timeoutMs })

  if (!user) {
    redirect(SIGN_IN_PATH)
  }

  // dayStartHour はユーザー設定なので syncUser 後に算出する（getServerDateKey 自体は cookie 読み取りのみで
  // DB 往復は増えない）
  const dateKey = await getServerDateKey({ date: now, dayStartHour: user.dayStartHour })
  // 表示の「今日」は記録先の dateKey と一致させる（ズレると記録と表示が食い違う）
  const todayLabel = formatDateLabel(parseDateKey(dateKey))

  const cacheSnapshot = await getHabitsCacheSnapshot(user.id)
  const isStale = cacheSnapshot && (cacheSnapshot.staleAt !== undefined || cacheSnapshot.dateKey !== dateKey)
  const staleHabits = isStale ? cacheSnapshot.habits : null

  let habits: HabitWithProgress[]
  try {
    habits = await withDbRetry(
      'dashboard.habits',
      () => getHabitsWithProgress(user.id, user.externalId, dateKey, user.weekStart, cacheSnapshot),
      { timeoutMs }
    )
  } catch (error) {
    if (staleHabits && (isTimeoutError(error) || isDatabaseError(error))) {
      logWarn('dashboard.habits:stale-fallback', {
        cachedDateKey: cacheSnapshot?.dateKey,
        error: formatError(error),
        requestedDateKey: dateKey,
      })
      habits = staleHabits
    } else {
      throw error
    }
  }

  logInfo('request.dashboard:end', {
    ...requestMeta,
    habits: habits.length,
  })

  return <DashboardWrapper habits={habits} todayLabel={todayLabel} user={user} />
}

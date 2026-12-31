import '@/lib/i18n'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { getHabitsCacheSnapshot, setHabitsCache } from '@/lib/cache/habit-cache'
import { getHabitsWithProgress } from '@/lib/queries/habit'
import type { HabitWithProgress } from '@/types/habit'
import AnalyticsPage from './analytics/page'
import HabitsPage from './habits/page'

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ refresh: vi.fn() }),
}))
vi.mock('@/components/basics/Icon', () => ({ Icon: () => null }))
vi.mock('@/components/habits/HabitsListClient', () => ({
  HabitsListClient: ({ habits, todayLabel }: { habits: HabitWithProgress[]; todayLabel: string }) => (
    <div>
      <p>{todayLabel}</p>
      {habits.map((habit) => (
        <button key={habit.id} type="button">
          {`${habit.name} ${habit.currentProgress} / ${habit.frequency}`}
        </button>
      ))}
    </div>
  ),
}))
vi.mock('@/lib/cache/habit-cache', () => ({
  getHabitsCacheSnapshot: vi.fn(),
  setHabitsCache: vi.fn(),
}))
vi.mock('@/lib/db', () => ({
  getDb: () => {
    throw new Error('fixture database connection closed')
  },
  resetDb: vi.fn(),
}))
vi.mock('@/lib/db-retry', () => ({
  withDbRetry: (_label: string, query: () => Promise<unknown>) => query(),
}))
vi.mock('@/lib/queries/checkin', () => ({
  getCheckinCountsByDateRange: vi.fn().mockResolvedValue([]),
  getTotalCheckinsByUserId: vi.fn().mockResolvedValue(0),
}))
vi.mock('@/lib/queries/habit', async () => {
  const read = await import('@/lib/queries/habit-read')
  return {
    getArchivedHabits: vi.fn().mockResolvedValue([]),
    getHabitsWithProgress: vi.fn(read.getHabitsWithProgress),
  }
})
vi.mock('@/lib/sentry', () => ({ captureException: vi.fn() }))
vi.mock('@/lib/server/cookies', () => ({
  getServerCookie: vi.fn().mockResolvedValue('Asia/Tokyo'),
}))
vi.mock('@/lib/server/timeout', () => ({ getRequestTimeoutMs: () => 30 }))
vi.mock('@/lib/user', () => ({
  syncUser: vi.fn().mockResolvedValue({
    dayStartHour: 28,
    externalId: 'test-external',
    id: 'test-user',
    weekStart: 'monday',
  }),
}))

const cachedHabit: HabitWithProgress = {
  archived: false,
  archivedAt: null,
  color: 'blue',
  completionRate: 100,
  createdAt: '2026-12-10T00:00:00.000Z',
  currentProgress: 1,
  frequency: 1,
  icon: 'book-open',
  id: 'fixture-habit',
  name: 'テスト読書',
  period: 'daily',
  reminderTime: null,
  skippedToday: false,
  streak: 1,
  updatedAt: '2026-12-16T18:59:00.000Z',
  userId: 'test-user',
}

function setSnapshot(dateKey: string | null) {
  vi.mocked(getHabitsCacheSnapshot).mockResolvedValue(
    dateKey
      ? {
          dateKey,
          habits: [cachedHabit],
          staleAt: Date.parse('2026-12-16T18:59:55Z'),
          timestamp: Date.parse('2026-12-16T18:59:50Z'),
        }
      : null
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.setSystemTime(new Date('2026-12-16T19:00:30Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

it.each(['2026-12-16', null])(
  '習慣一覧がタイムアウトしたとき当日のキャッシュがなければ再試行を表示する: %s',
  async (dateKey) => {
    setSnapshot(dateKey)
    vi.mocked(getHabitsWithProgress).mockReturnValueOnce(Promise.withResolvers<HabitWithProgress[]>().promise)
    const html = renderToStaticMarkup(await HabitsPage())

    expect(html).toContain('今日の記録を取得できませんでした')
    expect(html).not.toContain('1 / 1')
    expect(html).not.toContain('テスト読書')
    expect(html).toContain('再試行')
    expect(setHabitsCache).not.toHaveBeenCalled()
  }
)

it('習慣一覧がタイムアウトしても、当日のキャッシュの進捗と操作は使える', async () => {
  setSnapshot('2026-12-17')
  vi.mocked(getHabitsWithProgress).mockReturnValueOnce(Promise.withResolvers<HabitWithProgress[]>().promise)
  const html = renderToStaticMarkup(await HabitsPage())

  expect(html).toContain('12月17日（木）')
  expect(html).toContain('<button type="button">テスト読書 1 / 1</button>')
  expect(html).not.toContain('再試行')
})

it('集計のDBエラー時、共有読み取りは前日キャッシュを返さず、集計に再試行を表示する', async () => {
  setSnapshot('2026-12-16')
  await expect(getHabitsWithProgress('test-user', 'test-external', '2026-12-17', 'monday')).rejects.toThrow(
    'fixture database connection closed'
  )
  const html = renderToStaticMarkup(await AnalyticsPage())

  expect(html).toContain('再試行')
  expect(html).not.toContain('活動率')
  expect(setHabitsCache).not.toHaveBeenCalled()
})

it('集計のDBエラー時も当日のキャッシュで進捗を表示する', async () => {
  setSnapshot('2026-12-17')
  const html = renderToStaticMarkup(await AnalyticsPage())

  expect(html).toContain('活動率')
  expect(html).toContain('1 / 1 進行中')
  expect(html).not.toContain('再試行')
  expect(setHabitsCache).not.toHaveBeenCalled()
})

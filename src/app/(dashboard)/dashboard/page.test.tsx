import '@/lib/i18n'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { getHabitsCacheSnapshot } from '@/lib/cache/habit-cache'
import type { HabitWithProgress } from '@/types/habit'
import DashboardPage from './page'

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ refresh: vi.fn() }),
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

vi.mock('@/lib/sentry', () => ({
  captureException: vi.fn(),
}))

vi.mock('@/lib/queries/user', () => ({
  getUserWeekStart: vi.fn(),
}))

vi.mock('@/lib/server/cookies', () => ({
  getServerCookie: vi.fn().mockResolvedValue('Asia/Tokyo'),
}))

vi.mock('@/lib/user', () => ({
  syncUser: vi.fn().mockResolvedValue({
    dayStartHour: 28,
    externalId: 'test-external',
    id: 'test-user',
    weekStart: 'monday',
  }),
}))

vi.mock('./DashboardWrapper', () => ({
  DashboardWrapper: ({ habits, todayLabel }: { habits: HabitWithProgress[]; todayLabel: string }) => (
    <div>
      <p>{todayLabel}</p>
      {habits.map((habit) => (
        <button key={habit.id} type="button">
          {habit.name}
        </button>
      ))}
    </div>
  ),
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

beforeEach(() => {
  vi.clearAllMocks()
  vi.setSystemTime(new Date('2026-12-16T19:00:30Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

it('日本時間の開始時刻をまたいだ前日キャッシュで、今日の操作と進捗を表示しない', async () => {
  vi.mocked(getHabitsCacheSnapshot).mockResolvedValue({
    dateKey: '2026-12-16',
    habits: [cachedHabit],
    timestamp: Date.parse('2026-12-16T18:59:55Z'),
  })
  const html = renderToStaticMarkup(await DashboardPage())

  expect(html).toContain('今日の記録を取得できませんでした')
  expect(html).toContain('前回の記録の対象日：12月16日（水）')
  expect(html).not.toContain('テスト読書')
  expect(html).not.toContain('12月17日（木）')
  expect(html).toContain('再試行')
})

it('日本時間の開始時刻に合う当日キャッシュはそのまま今日の記録に使う', async () => {
  vi.mocked(getHabitsCacheSnapshot).mockResolvedValue({
    dateKey: '2026-12-17',
    habits: [cachedHabit],
    timestamp: Date.parse('2026-12-16T19:00:20Z'),
  })
  const html = renderToStaticMarkup(await DashboardPage())

  expect(html).toContain('12月17日（木）')
  expect(html).toContain('テスト読書')
  expect(html).not.toContain('再試行')
})

it('キャッシュなしで取得に失敗した場合、前回の記録日を表示しない', async () => {
  vi.mocked(getHabitsCacheSnapshot).mockResolvedValue(null)
  const html = renderToStaticMarkup(await DashboardPage())

  expect(html).toContain('今日の記録を取得できませんでした')
  expect(html).not.toContain('前回の記録の対象日')
  expect(html).toContain('再試行')
})

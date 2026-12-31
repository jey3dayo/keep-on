import '@/lib/i18n'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vite-plus/test'
import { SyncProvider } from '@/contexts/SyncContext'
import { getArchivedHabits } from '@/lib/queries/habit'
import type { HabitWithProgress } from '@/types/habit'
import HabitsPage from './page'

const refresh = vi.hoisted(() => vi.fn())

vi.mock('next/dynamic', () => ({
  default: () => () => null,
}))

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  useRouter: () => ({ refresh }),
}))

vi.mock('@/hooks/useHabitCheckinQueue', () => ({
  useHabitCheckinQueue: (habits: HabitWithProgress[]) => ({ optimisticHabits: habits }),
}))

vi.mock('@/lib/cache/habit-cache', () => ({
  getHabitsCacheSnapshot: vi.fn().mockResolvedValue(null),
}))

vi.mock('@/lib/db-retry', () => ({
  withDbRetry: (_label: string, query: () => Promise<unknown>) => query(),
}))

vi.mock('@/lib/queries/habit', () => ({
  getArchivedHabits: vi.fn(),
  getHabitsWithProgress: vi.fn().mockResolvedValue([]),
}))

vi.mock('@/lib/server/date', () => ({
  getServerDateKey: vi.fn().mockResolvedValue('2026-12-16'),
}))

vi.mock('@/lib/user', () => ({
  syncUser: vi.fn().mockResolvedValue({
    dayStartHour: 24,
    externalId: 'test-external',
    id: 'test-user',
    weekStart: 'monday',
  }),
}))

it('アーカイブ取得失敗を空一覧にせず、同じタブで再試行して空の結果を表示する', async () => {
  const user = userEvent.setup()
  const timeout = new Error('fixture database timeout')
  timeout.name = 'TimeoutError'
  vi.mocked(getArchivedHabits).mockRejectedValueOnce(timeout).mockResolvedValueOnce([])

  const { rerender } = render(await HabitsPage(), { wrapper: SyncProvider })
  expect(screen.queryByRole('button', { name: '再試行' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('radio', { name: 'アーカイブ済み' }))

  expect(screen.getByText('アーカイブ済みの習慣を取得できませんでした')).toBeInTheDocument()
  expect(screen.queryByText('アーカイブ済みの習慣はありません')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '再試行' }))
  expect(refresh).toHaveBeenCalledOnce()

  rerender(await HabitsPage())
  expect(screen.getByRole('radio', { name: 'アーカイブ済み' })).toBeChecked()
  expect(screen.getByText('アーカイブ済みの習慣はありません')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '再試行' })).not.toBeInTheDocument()
})

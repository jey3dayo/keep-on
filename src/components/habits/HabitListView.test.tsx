import '@/lib/i18n'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useCallback } from 'react'
import { describe, expect, it, vi } from 'vite-plus/test'
import { SyncProvider, useSyncContext } from '@/contexts/SyncContext'
import type { HabitWithProgress } from '@/types/habit'
import { PeriodSegmentedControl } from './HabitListView'
import { HabitsListClient } from './HabitsListClient'

const refresh = vi.hoisted(() => vi.fn())

vi.mock('next/dynamic', () => ({
  default: () => () => null,
}))

vi.mock('@/hooks/useHabitCheckinQueue', () => ({
  useHabitCheckinQueue: (incomingHabits: HabitWithProgress[]) => ({
    archiveOptimistically: () => () => undefined,
    deleteOptimistically: () => () => undefined,
    handleAddCheckin: async () => undefined,
    handleRemoveCheckin: async () => undefined,
    handleSkip: async () => undefined,
    handleUnSkip: async () => undefined,
    optimisticHabits: incomingHabits,
    resetOptimistically: () => () => undefined,
  }),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh }),
}))

const createHabit = (overrides: Partial<HabitWithProgress> = {}): HabitWithProgress => ({
  archived: false,
  archivedAt: null,
  color: 'blue',
  completionRate: 0,
  createdAt: '2026-03-01T00:00:00.000Z',
  currentProgress: 0,
  frequency: 1,
  icon: 'book-open',
  id: 'habit-1',
  name: '読書',
  period: 'daily',
  reminderTime: null,
  skippedToday: false,
  streak: 0,
  updatedAt: '2026-03-01T00:00:00.000Z',
  userId: 'user-1',
  ...overrides,
})

const habits = [
  createHabit(),
  createHabit({
    archived: true,
    archivedAt: '2026-03-02T00:00:00.000Z',
    frequency: 2,
    id: 'habit-2',
    name: 'アーカイブした運動',
  }),
]

function SyncControls() {
  const { endSync, startSync } = useSyncContext()
  const begin = useCallback(() => startSync('test-checkin'), [startSync])
  const finish = useCallback(() => endSync('test-checkin'), [endSync])

  return (
    <>
      <button onClick={begin} type="button">
        fixture start
      </button>
      <button onClick={finish} type="button">
        fixture end
      </button>
    </>
  )
}

describe('HabitsListClient', () => {
  it('チェックインの開始直後は描画が追いつく前でも再取得せず、反映後に再試行できる', async () => {
    refresh.mockClear()
    const user = userEvent.setup()
    render(
      <>
        <SyncControls />
        <HabitsListClient archivedUnavailable habits={habits} todayLabel="2026年3月1日" />
      </>,
      { wrapper: SyncProvider }
    )
    await user.click(screen.getByRole('radio', { name: 'アーカイブ済み' }))
    const retry = screen.getByRole('button', { name: '再試行' })

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'fixture start' }))
      expect(retry).toBeEnabled()
      fireEvent.click(retry)
    })

    expect(screen.getByRole('button', { name: '記録を反映中…' })).toBeDisabled()
    expect(refresh).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'fixture end' }))
    await user.click(screen.getByRole('button', { name: '再試行' }))
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('すべてではアクティブな習慣だけを表示し、アーカイブ済みフィルターではアーカイブ済みだけを表示する', async () => {
    const user = userEvent.setup()
    render(<HabitsListClient habits={habits} todayLabel="2026年3月1日" />, { wrapper: SyncProvider })

    expect(screen.getByRole('heading', { name: '読書' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'アーカイブした運動' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'アーカイブ済み' }))

    expect(screen.queryByRole('heading', { name: '読書' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'アーカイブした運動' })).toBeInTheDocument()
  })

  it('アーカイブ済み行で未集計の進捗・連続記録と増減ボタンを表示しない', async () => {
    const user = userEvent.setup()
    render(<HabitsListClient habits={habits} todayLabel="2026年3月1日" />, { wrapper: SyncProvider })

    await user.click(screen.getByRole('radio', { name: 'アーカイブ済み' }))

    expect(screen.getByRole('button', { name: 'アーカイブした運動をチェックイン' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'チェックインを1つ減らす' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'チェックインを1つ増やす' })).not.toBeInTheDocument()
    expect(screen.queryByText('0 / 2')).not.toBeInTheDocument()
    expect(screen.queryByText('日連続')).not.toBeInTheDocument()
  })
})

describe('HabitListView の期間フィルター', () => {
  it('アーカイブ済みセグメントを矢印キーで移動できる', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<PeriodSegmentedControl onChange={onChange} value="archived" />)

    await user.click(screen.getByRole('radio', { name: 'アーカイブ済み' }))
    onChange.mockClear()
    await user.keyboard('{ArrowLeft}')

    expect(onChange).toHaveBeenCalledExactlyOnceWith('monthly')
    expect(screen.getByRole('radio', { name: '月次' })).toHaveFocus()
  })
})

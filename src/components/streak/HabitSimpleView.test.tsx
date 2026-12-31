import '@/lib/i18n'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vite-plus/test'
import type { HabitWithProgress } from '@/types/habit'
import { HabitSimpleView } from './HabitSimpleView'

vi.mock('next/dynamic', () => ({
  default: () => () => null,
}))

const createHabit = (index: number): HabitWithProgress => ({
  archived: false,
  archivedAt: null,
  color: 'blue',
  completionRate: 0,
  createdAt: '2026-03-01T00:00:00.000Z',
  currentProgress: 0,
  frequency: 1,
  icon: 'book-open',
  id: `habit-${index}`,
  name: `習慣${index}`,
  period: 'daily',
  reminderTime: null,
  skippedToday: false,
  streak: 0,
  updatedAt: '2026-03-01T00:00:00.000Z',
  userId: 'user-1',
})

const renderHabitSimpleView = (habitCount: number) => {
  const habits = Array.from({ length: habitCount }, (_, index) => createHabit(index + 1))
  return render(<HabitSimpleView habits={habits} onAddHabit={vi.fn()} />)
}

const getPageForHabit = (habitName: string): HTMLElement => {
  const page = screen.getByText(habitName).closest('[aria-hidden]')
  if (!(page instanceof HTMLElement)) {
    throw new Error(`習慣 ${habitName} のページが見つかりません`)
  }
  return page
}

describe('HabitSimpleView のページキーボード操作', () => {
  it('7件以上の習慣でArrowRightを押すと次ページを表示する', () => {
    renderHabitSimpleView(7)
    const container = screen.getByRole('group', { name: '習慣ページ' })

    fireEvent.keyDown(container, { key: 'ArrowRight' })

    expect(getPageForHabit('習慣1')).toHaveAttribute('aria-hidden', 'true')
    expect(getPageForHabit('習慣1')).toHaveAttribute('inert')
    expect(getPageForHabit('習慣7')).toHaveAttribute('aria-hidden', 'false')
    expect(getPageForHabit('習慣7')).not.toHaveAttribute('inert')
  })

  it('最終ページでArrowRightを押しても表示ページを変えない', () => {
    renderHabitSimpleView(7)
    const container = screen.getByRole('group', { name: '習慣ページ' })

    fireEvent.keyDown(container, { key: 'ArrowRight' })
    fireEvent.keyDown(container, { key: 'ArrowRight' })

    expect(getPageForHabit('習慣1')).toHaveAttribute('aria-hidden', 'true')
    expect(getPageForHabit('習慣7')).toHaveAttribute('aria-hidden', 'false')
  })

  it('ArrowLeftで前ページへ戻れる', () => {
    renderHabitSimpleView(7)
    const container = screen.getByRole('group', { name: '習慣ページ' })

    fireEvent.keyDown(container, { key: 'ArrowRight' })
    fireEvent.keyDown(container, { key: 'ArrowLeft' })

    expect(getPageForHabit('習慣1')).toHaveAttribute('aria-hidden', 'false')
    expect(getPageForHabit('習慣7')).toHaveAttribute('aria-hidden', 'true')
  })

  it('1ページだけのときはコンテナをフォーカス停留所にしない', () => {
    renderHabitSimpleView(6)
    const container = screen.getByRole('group', { name: '習慣ページ' })

    expect(container).not.toHaveAttribute('tabindex')
  })
})

describe('HabitSimpleView の達成状況', () => {
  it('8回の目標は途中では未達成で、8回目の反映後に達成として数える', () => {
    const habit = { ...createHabit(1), currentProgress: 1, frequency: 8 }
    const onAddHabit = vi.fn()
    const { rerender } = render(<HabitSimpleView habits={[habit]} onAddHabit={onAddHabit} />)

    expect(screen.getByText('0 / 1 件達成')).toBeInTheDocument()

    rerender(<HabitSimpleView habits={[{ ...habit, currentProgress: 8 }]} onAddHabit={onAddHabit} />)

    expect(screen.getByText('1 / 1 件達成')).toBeInTheDocument()

    rerender(<HabitSimpleView habits={[habit]} onAddHabit={onAddHabit} />)

    expect(screen.getByText('0 / 1 件達成')).toBeInTheDocument()
  })

  it('日次目標がなければ週と月の残り回数を分けて表示する', () => {
    const weekly: HabitWithProgress = { ...createHabit(1), currentProgress: 2, frequency: 3, period: 'weekly' }
    const monthly: HabitWithProgress = { ...createHabit(2), currentProgress: 1, frequency: 4, period: 'monthly' }
    render(<HabitSimpleView habits={[weekly, monthly]} onAddHabit={vi.fn()} />)

    expect(screen.getByText('今週あと1回')).toBeInTheDocument()
    expect(screen.getByText('今月あと3回')).toBeInTheDocument()
    expect(screen.queryByText(/件達成/)).not.toBeInTheDocument()
  })

  it('休み・アーカイブ・目標にできない0回は達成数や対象数に含めない', () => {
    const skipped = { ...createHabit(1), currentProgress: 1, skippedToday: true }
    const archived = { ...createHabit(2), archived: true, currentProgress: 1 }
    const zeroTarget = { ...createHabit(3), currentProgress: 1, frequency: 0 }
    render(<HabitSimpleView habits={[skipped, archived, zeroTarget]} onAddHabit={vi.fn()} />)

    expect(screen.getByText('今日の目標なし')).toBeInTheDocument()
    expect(screen.queryByText(/件達成/)).not.toBeInTheDocument()
  })
})

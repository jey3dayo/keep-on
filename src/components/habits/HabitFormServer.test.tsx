import '@/lib/i18n'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEFAULT_HABIT_PERIOD } from '@/constants/habit'
import type { Habit } from '@/types/habit'
import { HabitFormServer } from './HabitFormServer'

const { createHabit, updateHabitAction, back, push, success } = vi.hoisted(() => ({
  back: vi.fn(),
  createHabit: vi.fn(),
  push: vi.fn(),
  success: vi.fn(),
  updateHabitAction: vi.fn(),
}))

vi.mock('@/app/actions/habits/create', () => ({ createHabit }))
vi.mock('@/app/actions/habits/update', () => ({ updateHabitAction }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ back, push }) }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success } }))

const habit: Habit = {
  archived: false,
  archivedAt: null,
  color: null,
  createdAt: '2026-12-16T00:00:00.000Z',
  frequency: 1,
  icon: null,
  id: 'habit-1',
  name: '元の名前',
  period: DEFAULT_HABIT_PERIOD,
  reminderTime: null,
  updatedAt: '2026-12-16T00:00:00.000Z',
  userId: 'owner-1',
}

describe('HabitFormServer', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        disconnect = vi.fn()
        observe = vi.fn()
        unobserve = vi.fn()
      }
    )
  })

  afterEach(() => {
    vi.resetAllMocks()
    vi.unstubAllGlobals()
  })

  it.each(['create', 'update'] as const)(
    '応答を受け取れなかった%sでは、入力を残して保存結果を確認できるようにする',
    async (intent) => {
      const submission = Promise.withResolvers<never>()
      const isCreate = intent === 'create'
      const action = isCreate ? createHabit : updateHabitAction
      action.mockReturnValue(submission.promise)
      const label = isCreate ? '保存' : '更新'
      const user = userEvent.setup()

      render(
        <HabitFormServer
          hideHeader={isCreate}
          initialData={isCreate ? undefined : habit}
          onSuccess={isCreate ? 'close' : 'redirect'}
          submitLabel={label}
        />
      )

      const name = screen.getByRole('textbox', { name: '習慣の名前' })
      await user.clear(name)
      await user.type(name, '未確認の変更')
      await user.click(screen.getByRole('button', { name: label }))
      await waitFor(() => expect(action).toHaveBeenCalledOnce())
      const pendingStatus = screen.queryByRole('button', { name: '保存中…' })?.getAttribute('aria-busy')

      await act(async () => {
        submission.reject(new Error('fixture-network'))
        await submission.promise.catch(() => undefined)
      })

      expect(await screen.findByRole('alert')).toHaveTextContent('再度保存する前に、習慣一覧で反映を確認してください')
      expect(name).toHaveValue('未確認の変更')
      expect(screen.getByRole('button', { name: label })).toBeEnabled()
      expect(pendingStatus).toBe('true')
      expect(action).toHaveBeenCalledOnce()
      expect(success).not.toHaveBeenCalled()
      expect(back).not.toHaveBeenCalled()
      expect(push).not.toHaveBeenCalled()
    }
  )
})

import '@/lib/i18n'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IdentityProvider } from '@/contexts/IdentityContext'
import { syncUser } from '@/lib/user'
import type { User } from '@/types/user'
import SettingsPage from './page'

const { notFoundMock, redirectMock, cookiesMock } = vi.hoisted(() => ({
  cookiesMock: vi.fn(),
  notFoundMock: vi.fn(),
  redirectMock: vi.fn(() => {
    throw new Error('REDIRECT')
  }),
}))

vi.mock('next/navigation', () => ({
  notFound: notFoundMock,
  redirect: redirectMock,
}))

vi.mock('next/headers', () => ({
  cookies: cookiesMock,
}))

vi.mock('@/app/actions/settings/updateWeekStart', () => ({
  updateWeekStartAction: vi.fn(),
}))

vi.mock('@/lib/user', () => ({
  syncUser: vi.fn(),
}))

vi.mock('@/components/settings/DayStartHourSettings', () => ({
  DayStartHourSettings: ({ initialDayStartHour }: { initialDayStartHour: number }) => (
    <div data-testid="day-start-hour-settings">{initialDayStartHour}</div>
  ),
}))

function buildUser(dayStartHour: User['dayStartHour']): User {
  return {
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    dayStartHour,
    email: 'user@example.com',
    externalId: 'external-id',
    id: 'user-1',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    weekStart: 'monday',
  }
}

describe('SettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    cookiesMock.mockResolvedValue({ get: () => undefined })
  })

  afterEach(() => {
    localStorage.removeItem('ko_identity')
    localStorage.removeItem('week-start')
    vi.unstubAllGlobals()
  })

  it('未認証の場合はサインインページへリダイレクトする', async () => {
    vi.mocked(syncUser).mockResolvedValue(null)

    await expect(SettingsPage()).rejects.toThrow('REDIRECT')

    expect(redirectMock).toHaveBeenCalled()
  })

  it('user.dayStartHour を DayStartHourSettings の初期値として渡す', async () => {
    vi.mocked(syncUser).mockResolvedValue(buildUser(26))

    const meResponse = Promise.resolve(Response.json({ userId: 'user-1' }))
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(meResponse))
    const page = await SettingsPage()
    await act(async () => {
      render(<IdentityProvider>{page}</IdentityProvider>)
      await meResponse
    })

    expect(screen.getByTestId('day-start-hour-settings')).toHaveTextContent('26')
  })

  it.each([undefined, 'monday'])(
    '端末に週頭の設定がなくても、古い設定があってもサーバーの値を使う (%s)',
    async (stored) => {
      if (stored) {
        localStorage.setItem('week-start', stored)
      }
      vi.mocked(syncUser).mockResolvedValue({ ...buildUser(26), weekStart: 'sunday' })

      const meResponse = Promise.resolve(Response.json({ userId: 'user-1' }))
      vi.stubGlobal('fetch', vi.fn().mockReturnValue(meResponse))
      const page = await SettingsPage()
      await act(async () => {
        render(<IdentityProvider>{page}</IdentityProvider>)
        await meResponse
      })

      expect(screen.getByRole('radio', { name: /日曜日/ })).toBeChecked()
      expect(screen.getByRole('radio', { name: /月曜日/ })).not.toBeChecked()
    }
  )
})

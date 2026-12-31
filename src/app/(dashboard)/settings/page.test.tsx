import '@/lib/i18n'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { updateWeekStartAction } from '@/app/actions/settings/updateWeekStart'
import { IdentityProvider } from '@/contexts/IdentityContext'
import { syncUser } from '@/lib/user'
import { appToast } from '@/lib/utils/toast'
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

vi.mock('@/lib/utils/toast', () => ({
  appToast: { error: vi.fn(), success: vi.fn() },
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

  it('保存成功後は古い週頭の応答で選択が戻らず、別のアカウントではそのアカウントの設定を使う', async () => {
    const user = buildUser(26)
    vi.mocked(syncUser).mockResolvedValue(user)
    vi.mocked(updateWeekStartAction).mockResolvedValue({ data: undefined, ok: true })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => Promise.resolve(Response.json({ userId: 'user-1' })))
    )

    const page = await SettingsPage()
    const { rerender } = render(<IdentityProvider>{page}</IdentityProvider>)
    fireEvent.click(screen.getByRole('radio', { name: /日曜日/ }))

    await waitFor(() => expect(screen.getByRole('radio', { name: /日曜日/ })).toBeChecked())
    expect(updateWeekStartAction).toHaveBeenCalledWith('sunday')
    expect(localStorage.getItem('week-start')).toBeNull()

    vi.mocked(syncUser).mockResolvedValue({ ...user, weekStart: 'sunday' })
    const freshPage = await SettingsPage()
    rerender(<IdentityProvider>{freshPage}</IdentityProvider>)

    vi.mocked(syncUser).mockResolvedValue(user)
    const stalePage = await SettingsPage()
    rerender(<IdentityProvider>{stalePage}</IdentityProvider>)
    expect(screen.getByRole('radio', { name: /日曜日/ })).toBeChecked()

    vi.mocked(syncUser).mockResolvedValue({ ...user, id: 'user-2' })
    const otherAccountPage = await SettingsPage()
    rerender(<IdentityProvider>{otherAccountPage}</IdentityProvider>)
    expect(screen.getByRole('radio', { name: /月曜日/ })).toBeChecked()
  })

  it('週頭の保存に失敗した場合は元の選択を維持して失敗を通知する', async () => {
    vi.mocked(syncUser).mockResolvedValue(buildUser(26))
    vi.mocked(updateWeekStartAction).mockResolvedValue({
      error: { message: '保存に失敗しました', name: 'DatabaseError' },
      ok: false,
    })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => Promise.resolve(Response.json({ userId: 'user-1' })))
    )

    const page = await SettingsPage()
    render(<IdentityProvider>{page}</IdentityProvider>)
    fireEvent.click(screen.getByRole('radio', { name: /日曜日/ }))

    await waitFor(() => expect(appToast.error).toHaveBeenCalled())
    expect(screen.getByRole('radio', { name: /月曜日/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /日曜日/ })).toBeEnabled()
  })
})

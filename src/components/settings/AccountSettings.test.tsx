import '@/lib/i18n'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { QueuedCheckin } from '@/lib/pwa/offline-queue'
import { AccountSettings } from './AccountSettings'

const { identityMock, queueMock, signOutMock } = vi.hoisted(() => ({
  identityMock: vi.fn(),
  queueMock: vi.fn<() => Promise<QueuedCheckin[]>>(),
  signOutMock: vi.fn<() => Promise<void>>(),
}))

vi.mock('@/contexts/IdentityContext', () => ({ useIdentity: identityMock }))
vi.mock('@/lib/pwa/offline-queue', () => ({ getAllQueuedCheckins: queueMock }))
vi.mock('@/lib/auth/sign-out', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/auth/sign-out')>()),
  signOut: signOutMock,
}))

vi.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}))

function queued(userId?: string): QueuedCheckin {
  return { action: 'add', dateKey: '2026-12-16', habitId: 'habit', id: 'checkin', timestamp: 0, userId }
}

function requestSignOut() {
  fireEvent.click(screen.getByRole('button', { name: 'サインアウト' }))
}

describe('AccountSettings', () => {
  beforeEach(() => {
    signOutMock.mockReset().mockResolvedValue(undefined)
    queueMock.mockReset()
    identityMock.mockReturnValue({ isLoaded: true, userId: 'current' })
  })

  it('現在のアカウントの未送信記録がなければ確認なしでサインアウトする', async () => {
    queueMock.mockResolvedValue([queued('previous'), queued()])
    render(<AccountSettings />)

    requestSignOut()

    await waitFor(() => expect(signOutMock).toHaveBeenCalledOnce())
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ヘルプ' })).toHaveAttribute('href', '/help')
  })

  it('サインアウトの遷移が中止されたら、自分で押し直したときだけ確認からやり直せる', async () => {
    const redirectAttempt = Promise.withResolvers<void>()
    signOutMock.mockReturnValueOnce(redirectAttempt.promise)
    identityMock.mockReturnValue({ isLoaded: false, userId: null })
    queueMock.mockResolvedValueOnce([]).mockResolvedValue([queued('current')])
    const { rerender } = render(<AccountSettings />)

    requestSignOut()
    await waitFor(() => expect(signOutMock).toHaveBeenCalledOnce())

    identityMock.mockReturnValue({ isLoaded: true, userId: 'current' })
    await act(async () => rerender(<AccountSettings />))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    await act(async () => requestSignOut())
    expect(queueMock).toHaveBeenCalledOnce()
    expect(signOutMock).toHaveBeenCalledOnce()

    await act(async () => redirectAttempt.resolve())
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    requestSignOut()
    const retry = await screen.findByRole('alertdialog')
    expect(retry).toHaveTextContent('未送信の記録が1件')
    expect(signOutMock).toHaveBeenCalledOnce()
    fireEvent.click(within(retry).getByRole('button', { name: '破棄してサインアウト' }))
    expect(signOutMock).toHaveBeenCalledTimes(2)
  })

  it('自分の記録だけを数え、戻ると保持し、明示的な破棄でサインアウトする', async () => {
    queueMock.mockResolvedValue([queued('current'), queued('previous'), queued()])
    render(<AccountSettings />)

    requestSignOut()

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('未送信の記録が1件')
    const cancel = within(dialog).getByRole('button', { name: '戻る' })
    expect(cancel).toHaveFocus()
    fireEvent.click(cancel)
    expect(signOutMock).not.toHaveBeenCalled()

    requestSignOut()
    const reopened = await screen.findByRole('alertdialog')
    fireEvent.click(within(reopened).getByRole('button', { name: '破棄してサインアウト' }))
    expect(signOutMock).toHaveBeenCalledOnce()
  })

  it('キューを読み取れない場合は空として扱わない', async () => {
    queueMock.mockRejectedValue(new Error('unavailable'))
    render(<AccountSettings />)

    requestSignOut()

    expect(await screen.findByRole('alertdialog')).toHaveTextContent('未送信の記録があるか確認できません')
    expect(signOutMock).not.toHaveBeenCalled()
  })

  it('本人確認前に他のアカウントの記録件数を表示しない', async () => {
    identityMock.mockReturnValue({ isLoaded: false, userId: null })
    queueMock.mockResolvedValue([queued('previous')])
    render(<AccountSettings />)

    requestSignOut()

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('未送信の記録があるか確認できません')
    expect(dialog).not.toHaveTextContent('1件')
    expect(signOutMock).not.toHaveBeenCalled()
  })

  it('本人が確定しても同じ確認を保ち、本人分の件数に更新する', async () => {
    identityMock.mockReturnValue({ isLoaded: false, userId: null })
    queueMock.mockResolvedValue([queued('current'), queued('previous')])
    const { rerender } = render(<AccountSettings />)

    requestSignOut()
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('未送信の記録があるか確認できません')

    identityMock.mockReturnValue({ isLoaded: true, userId: 'current' })
    rerender(<AccountSettings />)

    await waitFor(() => expect(dialog).toHaveTextContent('未送信の記録が1件'))
    expect(screen.getByRole('alertdialog')).toBe(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: '戻る' }))
    expect(signOutMock).not.toHaveBeenCalled()
  })

  it('確認を開いた後にキューが空と分かっても自動サインアウトしない', async () => {
    identityMock.mockReturnValue({ isLoaded: false, userId: null })
    queueMock.mockResolvedValueOnce([queued('previous')]).mockResolvedValue([])
    const { rerender } = render(<AccountSettings />)

    requestSignOut()
    const dialog = await screen.findByRole('alertdialog')

    identityMock.mockReturnValue({ isLoaded: true, userId: 'current' })
    rerender(<AccountSettings />)

    expect(await within(dialog).findByRole('button', { name: 'サインアウト' })).toBeEnabled()
    expect(signOutMock).not.toHaveBeenCalled()
  })

  it.each([[[]], [[queued('previous')]]])(
    '古い確認結果で新しい本人の件数や操作を変更しない（%j）',
    async (oldItems) => {
      identityMock.mockReturnValue({ isLoaded: true, userId: 'previous' })
      const oldInspection = Promise.withResolvers<QueuedCheckin[]>()
      queueMock
        .mockReturnValueOnce(oldInspection.promise)
        .mockResolvedValue([queued('current'), queued('current'), queued('previous')])
      const { rerender } = render(<AccountSettings />)

      requestSignOut()
      await waitFor(() => expect(queueMock).toHaveBeenCalledOnce())

      identityMock.mockReturnValue({ isLoaded: true, userId: 'current' })
      rerender(<AccountSettings />)

      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveTextContent('未送信の記録が2件')
      await act(async () => oldInspection.resolve(oldItems))
      expect(dialog).toHaveTextContent('未送信の記録が2件')
      expect(signOutMock).not.toHaveBeenCalled()
    }
  )
})

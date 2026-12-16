import '@/lib/i18n'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QueuedCheckin } from '@/lib/pwa/offline-queue'
import { AccountSettings } from './AccountSettings'

const { identityMock, queueMock, signOutMock } = vi.hoisted(() => ({
  identityMock: vi.fn(),
  queueMock: vi.fn<() => Promise<QueuedCheckin[]>>(),
  signOutMock: vi.fn(),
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
    signOutMock.mockClear()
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
})

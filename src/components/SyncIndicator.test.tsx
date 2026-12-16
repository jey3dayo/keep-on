import '@/lib/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OFFLINE_CHECKINS_CHANGED } from '@/constants/pwa'
import { SyncProvider } from '@/contexts/SyncContext'
import type { QueuedCheckin } from '@/lib/pwa/offline-queue'
import { SyncIndicator } from './SyncIndicator'

const { identityMock, queueMock } = vi.hoisted(() => ({
  identityMock: vi.fn(),
  queueMock: vi.fn<() => Promise<QueuedCheckin[]>>(),
}))

vi.mock('@/contexts/IdentityContext', () => ({ useIdentity: identityMock }))
vi.mock('@/lib/pwa/offline-queue', () => ({ getAllQueuedCheckins: queueMock }))

function queued(userId: string): QueuedCheckin {
  return { action: 'add', dateKey: '2026-12-16', habitId: 'habit', id: 'checkin', timestamp: 0, userId }
}

const indicator = (
  <SyncProvider>
    <SyncIndicator />
  </SyncProvider>
)

describe('SyncIndicator', () => {
  beforeEach(() => {
    identityMock.mockReturnValue({ isLoaded: true, userId: 'current' })
    queueMock.mockReset()
  })

  it('端末の本人分を未送信として表示し、空になっても送信成功とは案内しない', async () => {
    queueMock.mockResolvedValue([queued('current'), queued('previous')])
    render(indicator)

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('未送信 1件'))

    queueMock.mockResolvedValue([queued('previous')])
    fireEvent(window, new Event(OFFLINE_CHECKINS_CHANGED))

    await waitFor(() => expect(screen.getByRole('status')).toBeEmptyDOMElement())
    expect(screen.getByRole('status')).not.toHaveAccessibleName()
  })

  it('キューを読み取れないときは未送信0件や最新として扱わない', async () => {
    queueMock.mockRejectedValue(new Error('unavailable'))
    render(indicator)

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('未送信数を確認できません'))
  })

  it('アカウント切り替え後は前のアカウントの件数を残さない', async () => {
    queueMock.mockResolvedValue([queued('current')])
    const { rerender } = render(indicator)

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('未送信 1件'))

    identityMock.mockReturnValue({ isLoaded: true, userId: 'new-account' })
    rerender(
      <SyncProvider>
        <SyncIndicator />
      </SyncProvider>
    )

    await waitFor(() => expect(screen.getByRole('status')).toBeEmptyDOMElement())
  })
})

import '@/lib/i18n'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { OFFLINE_CHECKINS_CHANGED, SW_MSG_QUEUE_CHANGES_SUPPORTED } from '@/constants/pwa'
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

function mockWorker({ online = true, visible = true } = {}) {
  const worker = Object.assign(new EventTarget(), { controller: { postMessage: vi.fn() } })
  vi.stubGlobal('navigator', { onLine: online, serviceWorker: worker })
  vi.stubGlobal('SyncManager', {})
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visible ? 'visible' : 'hidden')
  return worker
}

async function advanceQueueTime(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

describe('SyncIndicator', () => {
  beforeEach(() => {
    identityMock.mockReturnValue({ isLoaded: true, userId: 'current' })
    queueMock.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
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

  it('別タブから空の合図を受けたら自分で件数を読み直す', async () => {
    const channel = Object.assign(new EventTarget(), { close: vi.fn() })
    vi.stubGlobal(
      'BroadcastChannel',
      vi.fn(function CreateChannel() {
        return channel
      })
    )
    queueMock.mockResolvedValue([queued('current')])
    render(indicator)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('未送信 1件'))

    queueMock.mockResolvedValue([queued('current'), queued('current'), queued('previous')])
    act(() => {
      channel.dispatchEvent(new MessageEvent('message', { data: null }))
    })

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('未送信 2件'))
  })

  it('旧Workerが何も通知せずに破棄しても、再確認中なら件数を消す', async () => {
    vi.useFakeTimers()
    mockWorker()
    queueMock.mockResolvedValue([queued('current')])
    render(indicator)
    await advanceQueueTime(0)
    expect(screen.getByRole('status')).toHaveTextContent('未送信 1件')

    queueMock.mockResolvedValue([])
    await advanceQueueTime(5000)

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('現行Workerはキューに変化がなくても未送信数を最終確認値に降格させない', async () => {
    vi.useFakeTimers()
    const worker = mockWorker()
    queueMock.mockResolvedValue([queued('current')])
    render(indicator)
    await advanceQueueTime(0)
    expect(worker.controller.postMessage).toHaveBeenCalledWith({ type: SW_MSG_QUEUE_CHANGES_SUPPORTED })

    const reply = new MessageEvent('message', { data: { type: SW_MSG_QUEUE_CHANGES_SUPPORTED } })
    Object.defineProperty(reply, 'source', { value: worker.controller })
    act(() => {
      worker.dispatchEvent(reply)
    })
    await advanceQueueTime(60_000)

    expect(screen.getByRole('status')).toHaveTextContent('未送信 1件')
    expect(screen.getByRole('status')).not.toHaveTextContent('最終確認')
  })

  it('旧Workerの有限再確認後は残数を最終確認値と明示する', async () => {
    vi.useFakeTimers()
    mockWorker()
    queueMock.mockResolvedValue([queued('current')])
    render(indicator)
    await advanceQueueTime(60_000)

    expect(screen.getByRole('status')).toHaveTextContent('最終確認: 未送信 1件')
    const reads = queueMock.mock.calls.length
    expect(reads).toBeGreaterThan(1)
    await advanceQueueTime(60_000)
    expect(queueMock).toHaveBeenCalledTimes(reads)

    queueMock.mockResolvedValue([])
    fireEvent(document, new Event('visibilitychange'))
    await advanceQueueTime(0)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it.each(['offline', 'hidden', 'no-owner'])('旧Workerでも %s なら再確認を続けない', async (condition) => {
    vi.useFakeTimers()
    mockWorker({ online: condition !== 'offline', visible: condition !== 'hidden' })
    if (condition === 'no-owner') {
      identityMock.mockReturnValue({ isLoaded: false, userId: null })
    }
    queueMock.mockResolvedValue([queued('current')])

    render(indicator)
    await advanceQueueTime(60_000)

    expect(queueMock).toHaveBeenCalledTimes(condition === 'no-owner' ? 0 : 1)
  })
})

import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { ACCESS_LOGOUT_URL } from '@/constants/auth'
import { signOut } from './sign-out'

const { clearOfflineMock, clearUserCachesMock } = vi.hoisted(() => ({
  clearOfflineMock: vi.fn<() => Promise<void>>(),
  clearUserCachesMock: vi.fn<() => Promise<void>>(),
}))

vi.mock('@/lib/pwa/offline-queue', () => ({ clearOfflineCheckins: clearOfflineMock }))
vi.mock('@/lib/pwa/clear-user-caches', () => ({ clearUserCachesBestEffort: clearUserCachesMock }))

describe('signOut', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('Service Worker に依存せず、端末キューを消去してからサインアウトする', async () => {
    const assign = vi.fn()
    const removeItem = vi.fn()
    vi.stubGlobal('window', { location: { assign } })
    vi.stubGlobal('localStorage', { removeItem })
    const purge = Promise.withResolvers<void>()
    clearOfflineMock.mockReturnValue(purge.promise)
    clearUserCachesMock.mockResolvedValue(undefined)

    signOut()

    expect(removeItem).toHaveBeenCalledWith('ko_identity')
    expect(clearOfflineMock).toHaveBeenCalledOnce()
    expect(assign).not.toHaveBeenCalled()
    purge.resolve()
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(ACCESS_LOGOUT_URL))
  })
})

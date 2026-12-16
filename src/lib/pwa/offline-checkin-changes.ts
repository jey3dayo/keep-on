import { OFFLINE_CHECKINS_CHANGED } from '@/constants/pwa'

export function openOfflineCheckinChangesChannel(): BroadcastChannel | null {
  try {
    return new BroadcastChannel(OFFLINE_CHECKINS_CHANGED)
  } catch {
    return null
  }
}

export function notifyOfflineCheckinsChanged(): void {
  window.dispatchEvent(new Event(OFFLINE_CHECKINS_CHANGED))

  const channel = openOfflineCheckinChangesChannel()
  try {
    channel?.postMessage(null)
  } catch {
    channel?.close()
    return
  }
  channel?.close()
}

'use client'

import { type MouseEvent, type ReactElement, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { useIdentity } from '@/contexts/IdentityContext'
import { inspectSignOutQueue, type SignOutQueueState, signOut } from '@/lib/auth/sign-out'

interface SignOutConfirmationProps {
  children: ReactElement
}

interface QueueConfirmation {
  owner: string | null
  state: SignOutQueueState
}

export function SignOutConfirmation({ children }: SignOutConfirmationProps) {
  const { t } = useTranslation()
  const { isLoaded, userId } = useIdentity()
  const owner = isLoaded ? userId : null
  const [requested, setRequested] = useState(false)
  const [confirmation, setConfirmation] = useState<QueueConfirmation | null>(null)
  const signOutStarted = useRef(false)

  const runSignOut = useCallback(() => {
    if (signOutStarted.current) {
      return
    }

    signOutStarted.current = true
    setRequested(false)
    setConfirmation(null)
    signOut()
  }, [])

  const finishInspection = useEffectEvent((inspectedOwner: string | null, state: SignOutQueueState) => {
    if (signOutStarted.current || !requested || inspectedOwner !== owner) {
      return
    }

    if (state.type === 'empty' && !confirmation) {
      runSignOut()
      return
    }

    setConfirmation({ owner: inspectedOwner, state })
  })

  useEffect(() => {
    if (!requested) {
      return
    }

    let active = true
    inspectSignOutQueue(owner).then((state) => {
      if (active) {
        finishInspection(owner, state)
      }
    })

    return () => {
      active = false
    }
  }, [owner, requested])

  const requestSignOut = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (!signOutStarted.current) {
      setRequested(true)
    }
  }, [])

  const handleOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setRequested(false)
      setConfirmation(null)
    }
  }, [])

  const currentState = confirmation?.owner === owner ? confirmation.state : undefined
  const isChecking = requested && !currentState
  let description: string
  switch (currentState?.type) {
    case 'pending':
      description = t('settings.account.unsent.pending', { count: currentState.count })
      break
    case 'unknown':
      description = t('settings.account.unsent.unknown')
      break
    case 'empty':
      description = t('settings.account.unsent.empty')
      break
    default:
      description = t('settings.account.unsent.checking')
  }

  return (
    <AlertDialog onOpenChange={handleOpenChange} open={confirmation !== null}>
      <AlertDialogTrigger aria-busy={isChecking} aria-disabled={isChecking} asChild onClick={requestSignOut}>
        {children}
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%_-_2rem)] rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('settings.account.unsent.title')}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('settings.account.unsent.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            disabled={!currentState}
            onClick={runSignOut}
          >
            {t(currentState?.type === 'empty' ? 'settings.account.signOut' : 'settings.account.unsent.discard')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

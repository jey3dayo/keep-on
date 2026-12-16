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
  const [request, setRequest] = useState<symbol | null>(null)
  const [confirmation, setConfirmation] = useState<QueueConfirmation | null>(null)
  const activeRequest = useRef<symbol | null>(null)
  const submitting = useRef(false)

  const clearRequest = useCallback(() => {
    activeRequest.current = null
    setRequest(null)
    setConfirmation(null)
  }, [])

  const runSignOut = useCallback(
    (token: symbol) => {
      if (activeRequest.current !== token || submitting.current) {
        return
      }

      submitting.current = true
      clearRequest()
      signOut().finally(() => {
        submitting.current = false
      })
    },
    [clearRequest]
  )

  const finishInspection = useEffectEvent((token: symbol, inspectedOwner: string | null, state: SignOutQueueState) => {
    if (activeRequest.current !== token || inspectedOwner !== owner) {
      return
    }

    if (state.type === 'empty' && !confirmation) {
      runSignOut(token)
      return
    }

    setConfirmation({ owner: inspectedOwner, state })
  })

  useEffect(() => {
    if (!request) {
      return
    }

    let active = true
    inspectSignOutQueue(owner).then((state) => {
      if (active) {
        finishInspection(request, owner, state)
      }
    })

    return () => {
      active = false
    }
  }, [owner, request])

  const requestSignOut = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    if (!(activeRequest.current || submitting.current)) {
      const token = Symbol('sign-out request')
      activeRequest.current = token
      setRequest(token)
    }
  }, [])

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        clearRequest()
      }
    },
    [clearRequest]
  )

  const currentState = confirmation?.owner === owner ? confirmation.state : undefined
  const confirmSignOut = useCallback(() => {
    if (request && currentState) {
      runSignOut(request)
    }
  }, [request, currentState, runSignOut])
  const isChecking = request !== null && !currentState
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
            onClick={confirmSignOut}
          >
            {t(currentState?.type === 'empty' ? 'settings.account.signOut' : 'settings.account.unsent.discard')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

'use client'

import { type MouseEvent, type ReactElement, useCallback, useEffect, useRef, useState } from 'react'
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

interface SignOutConfirmationForUserProps extends SignOutConfirmationProps {
  userId: string | null
}

function SignOutConfirmationForUser({ children, userId }: SignOutConfirmationForUserProps) {
  const { t } = useTranslation()
  const [confirmation, setConfirmation] = useState<Exclude<SignOutQueueState, { type: 'empty' }> | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const isCheckingRef = useRef(false)
  const isMounted = useRef(false)

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  const requestSignOut = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      if (isCheckingRef.current) {
        return
      }

      isCheckingRef.current = true
      setIsChecking(true)
      const state = await inspectSignOutQueue(userId)
      if (!isMounted.current) {
        return
      }

      if (state.type === 'empty') {
        signOut()
        return
      }

      setConfirmation(state)
      isCheckingRef.current = false
      setIsChecking(false)
    },
    [userId]
  )

  const handleOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setConfirmation(null)
    }
  }, [])

  return (
    <AlertDialog onOpenChange={handleOpenChange} open={confirmation !== null}>
      <AlertDialogTrigger aria-busy={isChecking} aria-disabled={isChecking} asChild onClick={requestSignOut}>
        {children}
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%_-_2rem)] rounded-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{t('settings.account.unsent.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {confirmation?.type === 'pending'
              ? t('settings.account.unsent.pending', { count: confirmation.count })
              : t('settings.account.unsent.unknown')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('settings.account.unsent.cancel')}</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={signOut}>
            {t('settings.account.unsent.discard')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export function SignOutConfirmation({ children }: SignOutConfirmationProps) {
  const { userId } = useIdentity()
  return (
    <SignOutConfirmationForUser key={userId} userId={userId}>
      {children}
    </SignOutConfirmationForUser>
  )
}

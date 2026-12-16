'use client'

import { HelpCircle, LogOut } from 'lucide-react'
import Link from 'next/link'
import { useTranslation } from 'react-i18next'
import { SignOutConfirmation } from '@/components/auth/SignOutConfirmation'
import { Button } from '@/components/basics/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function AccountSettings({ className }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t('settings.account.title')}</CardTitle>
        <CardDescription>{t('settings.account.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <SignOutConfirmation>
          <Button
            className="w-full justify-start border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            size="lg"
            type="button"
            variant="outline"
          >
            <LogOut aria-hidden="true" className="size-4" />
            {t('settings.account.signOut')}
          </Button>
        </SignOutConfirmation>
        <Button asChild className="w-full justify-start" size="lg" variant="outline">
          <Link href="/help" prefetch={false}>
            <HelpCircle aria-hidden="true" className="size-4" />
            {t('navigation.help')}
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

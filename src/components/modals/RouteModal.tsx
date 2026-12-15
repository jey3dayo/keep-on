'use client'

import { useRouter } from 'next/navigation'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

interface RouteModalProps {
  children: React.ReactNode
  compact?: boolean
  title?: string
}

export function RouteModal({ title, children, compact }: RouteModalProps) {
  const { t } = useTranslation()
  const router = useRouter()

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        // 履歴がない場合（直接アクセス）はダッシュボードにリダイレクト
        if (window.history.length <= 1) {
          router.push('/dashboard')
        } else {
          router.back()
        }
      }
    },
    [router]
  )

  return (
    <Sheet onOpenChange={handleOpenChange} open={true}>
      <SheetContent
        className={cn(
          'mt-2 h-[90dvh] sm:mx-auto sm:h-[85dvh] sm:max-w-xl',
          // safe-area の所有者はこのオーバーレイ（下端 Sheet）に一元化する。
          // children 側（HabitFormServer の hideHeader 分岐など）は env(safe-area-inset-bottom) を
          // 追加しないこと。二重加算になり iOS でホームバー分の余白が2つ分空く。
          compact
            ? 'overflow-hidden p-0 pb-[env(safe-area-inset-bottom)] [&>button:first-child]:hidden'
            : 'p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]'
        )}
        side="bottom"
      >
        <div className="flex h-full flex-col overflow-hidden">
          {compact ? (
            <SheetTitle className="sr-only">{title ?? t('habits.presetSelector.title')}</SheetTitle>
          ) : (
            title && (
              <SheetHeader className="flex-shrink-0 pb-2">
                <SheetTitle>{title}</SheetTitle>
              </SheetHeader>
            )
          )}
          <div className={cn('flex-1 overflow-y-auto overflow-x-hidden', !compact && '-mx-6 px-6')}>{children}</div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

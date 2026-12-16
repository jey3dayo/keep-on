'use client'

import { LoaderCircle, type LucideIcon } from 'lucide-react'
import { useLinkStatus } from 'next/link'
import { cn } from '@/lib/utils'

interface AnalyticsLinkIconProps {
  className: string
  icon: LucideIcon
}

export function AnalyticsLinkIcon({ className, icon: Icon }: AnalyticsLinkIconProps) {
  const { pending } = useLinkStatus()

  return (
    <span aria-hidden="true" className={cn('relative shrink-0', className)}>
      <Icon
        className={cn('absolute inset-0 size-full transition-opacity duration-0', pending && 'opacity-0 delay-100')}
      />
      <LoaderCircle
        className={cn(
          'absolute inset-0 size-full transition-opacity duration-0',
          pending ? 'opacity-100 delay-100 motion-safe:animate-spin' : 'opacity-0'
        )}
      />
    </span>
  )
}

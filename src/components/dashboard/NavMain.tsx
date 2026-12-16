'use client'

import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { useTranslation } from 'react-i18next'
import { AnalyticsLinkIcon } from '@/components/dashboard/AnalyticsLinkIcon'

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/sidebar/Sidebar'

export function NavMain({
  items,
}: {
  items: {
    titleKey: string
    url: string
    icon?: LucideIcon
  }[]
}) {
  const { t } = useTranslation()

  return (
    <SidebarGroup>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map(({ icon: Icon, titleKey, url }) => (
            <SidebarMenuItem key={titleKey}>
              <SidebarMenuButton asChild className="min-h-11" tooltip={t(titleKey)}>
                <Link href={url} prefetch={false}>
                  {Icon !== undefined &&
                    (url === '/analytics' ? <AnalyticsLinkIcon className="size-4" icon={Icon} /> : <Icon />)}
                  <span>{t(titleKey)}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

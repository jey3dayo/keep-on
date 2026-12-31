import { render, screen } from '@testing-library/react'
import type { JSX, ReactNode } from 'react'
import { describe, expect, it, vi } from 'vite-plus/test'
import { NAV_ITEMS } from '@/constants/navigation'
import i18n from '@/lib/i18n'
import { MobileTabBar } from './MobileTabBar'

const { useLinkStatusMock, usePathnameMock } = vi.hoisted(() => ({
  useLinkStatusMock: vi.fn(() => ({ pending: false })),
  usePathnameMock: vi.fn(() => '/settings/profile'),
}))

vi.mock('next/navigation', () => ({
  usePathname: usePathnameMock,
}))

vi.mock('next/link', () => ({
  __esModule: true,
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode
    href: string
    [key: string]: unknown
  }): JSX.Element => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useLinkStatus: useLinkStatusMock,
}))

describe('MobileTabBar', () => {
  it('/settingsでも4枠を表示し、設定を右端に置く', () => {
    usePathnameMock.mockReturnValue('/settings')
    render(<MobileTabBar />)

    const items = [...NAV_ITEMS.main, ...NAV_ITEMS.secondary].filter((item) => item.url !== '/help')
    const nav = screen.getByRole('navigation', { name: 'メインナビゲーション' })
    expect(nav.children).toHaveLength(4)
    expect(screen.getAllByRole('link')).toHaveLength(4)

    for (const item of items) {
      expect(screen.getByRole('link', { name: i18n.t(item.titleKey) })).toHaveAttribute('href', item.url)
    }

    expect(screen.getByRole('link', { name: i18n.t('navigation.settings') })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: i18n.t('navigation.dashboard') })).not.toHaveAttribute('aria-current')
    expect(screen.queryByRole('link', { name: i18n.t('navigation.help') })).not.toBeInTheDocument()
    expect(nav.lastElementChild).toBe(screen.getByRole('link', { name: i18n.t('navigation.settings') }))
  })

  it('分析リンクは名前とリンク先を保ったまま遷移中だけ待機表示に切り替わる', () => {
    usePathnameMock.mockReturnValue('/dashboard')
    const { rerender } = render(<MobileTabBar />)
    const name = i18n.t('navigation.analytics')
    const link = screen.getByRole('link', { name })
    const indicator = link.querySelector('.lucide-loader-circle')

    expect(indicator).toHaveClass('opacity-0')

    useLinkStatusMock.mockReturnValue({ pending: true })
    rerender(<MobileTabBar />)
    useLinkStatusMock.mockReturnValue({ pending: false })

    expect(indicator).toHaveClass('opacity-100')
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/analytics')

    rerender(<MobileTabBar />)

    expect(indicator).toHaveClass('opacity-0')
  })
})

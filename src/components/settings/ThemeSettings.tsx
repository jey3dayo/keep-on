'use client'

import { useTheme } from 'next-themes'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ColorPalette } from '@/components/streak/ColorPalette'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type ColorThemeName, DEFAULT_THEME_MODE } from '@/constants/theme'
import { useColorTheme } from '@/hooks/use-color-theme'

const MODE_LABEL_KEYS = {
  dark: 'settings.theme.mode.dark',
  light: 'settings.theme.mode.light',
  system: 'settings.theme.mode.system',
} as const

const COLOR_THEME_META: Record<ColorThemeName, { labelKey: string; swatch: string }> = {
  blue: { labelKey: 'settings.theme.color.blue', swatch: 'var(--blue-9)' },
  cyan: { labelKey: 'settings.theme.color.cyan', swatch: 'var(--cyan-9)' },
  lime: { labelKey: 'settings.theme.color.lime', swatch: 'var(--lime-9)' },
  orange: { labelKey: 'settings.theme.color.orange', swatch: 'var(--orange-9)' },
  pink: { labelKey: 'settings.theme.color.pink', swatch: 'var(--pink-9)' },
  purple: { labelKey: 'settings.theme.color.purple', swatch: 'var(--purple-9)' },
  red: { labelKey: 'settings.theme.color.red', swatch: 'var(--red-9)' },
  teal: { labelKey: 'settings.theme.color.teal', swatch: 'var(--teal-9)' },
  yellow: { labelKey: 'settings.theme.color.yellow', swatch: 'var(--yellow-9)' },
}

export function ThemeSettings({
  className,
  initialColorTheme,
}: {
  className?: string
  initialColorTheme?: ColorThemeName
}) {
  const { t } = useTranslation()
  const { theme: mode, setTheme: setMode } = useTheme()
  const { theme: colorTheme, setTheme: setColorTheme, ready } = useColorTheme(initialColorTheme)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const currentMode = mounted ? (mode ?? DEFAULT_THEME_MODE) : DEFAULT_THEME_MODE
  const currentModeLabel = t(MODE_LABEL_KEYS[currentMode as keyof typeof MODE_LABEL_KEYS] ?? MODE_LABEL_KEYS.system)
  const currentColorMeta = COLOR_THEME_META[colorTheme]
  const handleModeChange = useCallback((value: string) => setMode(value), [setMode])

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t('settings.theme.title')}</CardTitle>
        <CardDescription>{t('settings.theme.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium text-foreground">{t('settings.theme.modeLabel')}</p>
            <span className="text-muted-foreground text-xs">
              {t('settings.theme.current', { label: currentModeLabel })}
            </span>
          </div>
          <Tabs onValueChange={handleModeChange} value={currentMode}>
            <TabsList aria-label={t('settings.theme.modeLabel')} className="grid w-full grid-cols-3">
              {/*
                  TabsTrigger の実寸(py-1 + text-sm line-height 20px = 28px)は変えず、
                  ::after のエキスパンダで縦方向のみ当たり判定を 44px(inset-y-2=8px×2 + 28px)
                  へ広げる。TabsList に overflow-hidden は無いため list 外へのはみ出し(4px)も
                  切られない。横方向は広げないため隣接タブのエキスパンダ同士は重ならない
                */}
              <TabsTrigger
                className="relative flex-1 transition-[color,background-color,box-shadow] duration-150 ease-out after:absolute after:-inset-y-2 after:content-['']"
                value="light"
              >
                {t('settings.theme.mode.light')}
              </TabsTrigger>
              <TabsTrigger
                className="relative flex-1 transition-[color,background-color,box-shadow] duration-150 ease-out after:absolute after:-inset-y-2 after:content-['']"
                value="dark"
              >
                {t('settings.theme.mode.dark')}
              </TabsTrigger>
              <TabsTrigger
                className="relative flex-1 transition-[color,background-color,box-shadow] duration-150 ease-out after:absolute after:-inset-y-2 after:content-['']"
                value="system"
              >
                {t('settings.theme.mode.system')}
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-muted-foreground text-xs">{t('settings.theme.modeHint')}</p>
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-foreground">{t('settings.theme.colorLabel')}</p>
            <span className="inline-flex items-center gap-2 rounded-full bg-muted px-2.5 py-1 text-muted-foreground text-xs">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: currentColorMeta.swatch }}
              />
              {t('settings.theme.current', { label: t(currentColorMeta.labelKey) })}
            </span>
          </div>
          {ready ? (
            <div className="scrollbar-hide -mx-1 overflow-x-auto px-1">
              <ColorPalette currentTheme={colorTheme} onThemeChange={setColorTheme} />
            </div>
          ) : (
            <Skeleton className="h-8 w-44 rounded-full motion-reduce:animate-none" />
          )}
          <p className="text-muted-foreground text-xs">{t('settings.theme.colorHint')}</p>
        </div>
      </CardContent>
    </Card>
  )
}

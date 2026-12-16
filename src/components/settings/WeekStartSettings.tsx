'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { updateWeekStartAction } from '@/app/actions/settings/updateWeekStart'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import type { WeekStart } from '@/constants/habit'
import { cn } from '@/lib/utils'
import { appToast } from '@/lib/utils/toast'

interface WeekStartSettingsProps {
  className?: string
  weekStart: WeekStart
}

export function WeekStartSettings({ className, weekStart }: WeekStartSettingsProps) {
  const { t } = useTranslation()
  const weekStartOptions: Array<{ value: WeekStart; label: string; description: string }> = [
    { description: t('settings.weekStart.mondayDescription'), label: t('settings.weekStart.monday'), value: 'monday' },
    { description: t('settings.weekStart.sundayDescription'), label: t('settings.weekStart.sunday'), value: 'sunday' },
  ]

  const [isUpdating, setIsUpdating] = useState(false)
  const [savedWeekStart, setSavedWeekStart] = useState<WeekStart | null>(null)
  const activeRequest = useRef<symbol | null>(null)
  const selectedWeekStart = savedWeekStart ?? weekStart

  useEffect(
    () => () => {
      activeRequest.current = null
    },
    []
  )

  const handleWeekStartChange = useCallback(
    async (value: string) => {
      if (activeRequest.current !== null || (value !== 'monday' && value !== 'sunday')) {
        return
      }
      const request = Symbol('week-start-save')
      activeRequest.current = request
      setIsUpdating(true)
      try {
        const result = await updateWeekStartAction(value)
        if (activeRequest.current !== request) {
          return
        }
        if (result.ok) {
          setSavedWeekStart(value)
          appToast.success(t('settings.weekStart.updated'))
        } else {
          appToast.error(t('settings.updateError'), result.error)
        }
      } catch (error) {
        if (activeRequest.current === request) {
          appToast.error(t('settings.updateError'), error)
        }
      } finally {
        if (activeRequest.current === request) {
          activeRequest.current = null
          setIsUpdating(false)
        }
      }
    },
    [t]
  )

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t('settings.weekStart.title')}</CardTitle>
        <CardDescription>{t('settings.weekStart.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <RadioGroup
          className="grid gap-3"
          disabled={isUpdating}
          onValueChange={handleWeekStartChange}
          value={selectedWeekStart}
        >
          {weekStartOptions.map((option) => {
            const isSelected = selectedWeekStart === option.value
            return (
              <Label
                aria-disabled={isUpdating}
                className={cn(
                  'flex w-full cursor-pointer items-start gap-3 rounded-lg border border-border/60 bg-background p-3 font-normal text-sm leading-normal transition-colors',
                  'hover:border-foreground/40 hover:bg-muted/30',
                  'focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background',
                  isSelected && 'border-primary/60 bg-primary/5',
                  isUpdating && 'cursor-not-allowed opacity-70'
                )}
                htmlFor={option.value}
                key={option.value}
              >
                <RadioGroupItem className="mt-1" id={option.value} value={option.value} />
                <div className="space-y-1">
                  <p className="font-medium text-foreground">{option.label}</p>
                  <p className="text-muted-foreground text-sm leading-relaxed">{option.description}</p>
                </div>
              </Label>
            )
          })}
        </RadioGroup>
        <p className="text-muted-foreground text-xs">{t('settings.autoSave')}</p>
      </CardContent>
    </Card>
  )
}

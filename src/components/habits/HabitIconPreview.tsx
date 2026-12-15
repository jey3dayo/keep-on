import type { FC } from 'react'
import { useTranslation } from 'react-i18next'

interface HabitIconPreviewProps {
  backgroundColor: string
  IconComponent: FC<{ className?: string }>
}

export function HabitIconPreview({ IconComponent, backgroundColor }: HabitIconPreviewProps) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="flex h-24 w-24 items-center justify-center rounded-full transition-colors duration-300"
        style={{ backgroundColor }}
      >
        <IconComponent className="h-12 w-12 text-background" />
      </div>
      <p className="text-muted-foreground text-xs">{t('habits.preview.icon')}</p>
    </div>
  )
}

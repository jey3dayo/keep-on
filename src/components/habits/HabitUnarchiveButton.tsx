'use client'

import { ArchiveRestore, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { unarchiveHabitAction } from '@/app/actions/habits/unarchive'
import { IconLabelButton } from '@/components/basics/IconLabelButton'
import { formatSerializableError, GENERIC_ACTION_ERROR_MESSAGE } from '@/lib/errors/serializable'
import type { OptimisticHandler } from './types'

interface HabitUnarchiveButtonProps {
  habitId: string
  iconOnly?: boolean
  onOptimistic?: OptimisticHandler
}

export function HabitUnarchiveButton({ habitId, iconOnly = false, onOptimistic }: HabitUnarchiveButtonProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const [isRestoring, setIsRestoring] = useState(false)

  const handleUnarchive = useCallback(async () => {
    const rollback = onOptimistic?.()

    setIsRestoring(true)
    try {
      const result = await unarchiveHabitAction(habitId)

      if (result.ok) {
        toast.success(t('habits.actions.restored'))
        router.refresh()
        return
      }

      if (rollback) {
        rollback()
      }
      toast.error(t('habits.actions.restoreError'), {
        description: formatSerializableError(result.error),
      })
    } catch {
      if (rollback) {
        rollback()
      }
      toast.error(t('habits.actions.restoreError'), {
        description: GENERIC_ACTION_ERROR_MESSAGE,
      })
    } finally {
      setIsRestoring(false)
    }
  }, [habitId, onOptimistic, router, t])

  const icon = isRestoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArchiveRestore className="h-4 w-4" />

  return (
    <IconLabelButton
      // iconOnly のときは size="icon"(44px)になり当たり判定が既に十分なため、
      // エキスパンダは iconOnly=false(size="sm"=32px)のときだけ付ける。
      // 常時付けると 44px のボタンがさらに広がり隣接要素と重なる
      className={iconOnly ? undefined : "relative after:absolute after:-inset-y-1.5 after:content-['']"}
      disabled={isRestoring}
      icon={icon}
      iconOnly={iconOnly}
      label={t('habits.actions.restore')}
      onClick={handleUnarchive}
      size={iconOnly ? undefined : 'sm'}
      variant="outline"
    />
  )
}

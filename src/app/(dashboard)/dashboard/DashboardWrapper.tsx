'use client'

import { StreakDashboard } from '@/components/streak/StreakDashboard'
import { useHabitCheckinQueue } from '@/hooks/useHabitCheckinQueue'
import { selectTodayHabits } from '@/lib/utils/habits'
import type { HabitWithProgress } from '@/types/habit'

interface DashboardWrapperProps {
  habits: HabitWithProgress[]
  todayLabel: string
}

export function DashboardWrapper({ habits, todayLabel }: DashboardWrapperProps) {
  const {
    archiveOptimistically,
    deleteOptimistically,
    handleAddCheckin,
    handleRemoveCheckin,
    handleSkip,
    handleUnSkip,
    optimisticHabits,
    resetOptimistically,
  } = useHabitCheckinQueue(habits)
  const todayHabits = selectTodayHabits(optimisticHabits)

  return (
    <div className="flex-1">
      <StreakDashboard
        habits={todayHabits}
        onAddCheckin={handleAddCheckin}
        onArchiveOptimistic={archiveOptimistically}
        onDeleteOptimistic={deleteOptimistically}
        onRemoveCheckin={handleRemoveCheckin}
        onResetOptimistic={resetOptimistically}
        onSkip={handleSkip}
        onUnSkip={handleUnSkip}
        todayLabel={todayLabel}
      />
    </div>
  )
}

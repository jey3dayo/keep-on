import { useMemo } from 'react'
import type { HabitWithProgress } from '@/types/habit'

interface DashboardStats {
  completedDaily: number
  completedHabitIds: Set<string>
  dailyGoals: number
  monthlyRemaining: number
  todayActive: number
  totalDaily: number
  totalStreak: number
  weeklyRemaining: number
}

export function useDashboardStats(habits: HabitWithProgress[]): DashboardStats {
  return useMemo(() => {
    const completedHabitIds = new Set<string>()
    let completedDaily = 0
    let dailyGoals = 0
    let monthlyRemaining = 0
    let todayActive = 0
    let totalDaily = 0
    let totalStreak = 0
    let weeklyRemaining = 0

    for (const habit of habits) {
      const isCompleted = habit.currentProgress >= habit.frequency
      if (isCompleted) {
        completedHabitIds.add(habit.id)
      }

      const isDaily = habit.period === 'daily'
      totalDaily += Number(isDaily)
      todayActive += Number(isDaily && habit.currentProgress > 0)
      totalStreak += habit.streak

      if (habit.archived || habit.frequency <= 0) {
        continue
      }

      if (isDaily) {
        dailyGoals += Number(!habit.skippedToday)
        completedDaily += Number(!habit.skippedToday && isCompleted)
      } else if (habit.period === 'weekly') {
        weeklyRemaining += Math.max(0, habit.frequency - habit.currentProgress)
      } else {
        monthlyRemaining += Math.max(0, habit.frequency - habit.currentProgress)
      }
    }

    return {
      completedDaily,
      completedHabitIds,
      dailyGoals,
      monthlyRemaining,
      todayActive,
      totalDaily,
      totalStreak,
      weeklyRemaining,
    }
  }, [habits])
}

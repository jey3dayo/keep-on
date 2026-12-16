import { notFound, redirect } from 'next/navigation'
import { HabitFormServer } from '@/components/habits/HabitFormServer'
import { SIGN_IN_PATH } from '@/constants/auth'
import i18n from '@/lib/i18n-server'
import { createRequestMeta, logInfo, logSpan, logSpanOptional } from '@/lib/logging'
import { getHabitById } from '@/lib/queries/habit'
import { getRequestTimeoutMs } from '@/lib/server/timeout'
import { getCurrentUserId } from '@/lib/user'
import type { HabitIdPageProps } from '@/types/route'

export default async function EditHabitPage({ params }: HabitIdPageProps) {
  const timeoutMs = getRequestTimeoutMs()
  const requestMeta = createRequestMeta('/habits/[id]/edit')

  logInfo('request.habits.edit.page:start', requestMeta)

  const userId = await logSpanOptional('habits.edit.page.syncUser', () => getCurrentUserId(), requestMeta, {
    timeoutMs,
  })

  if (!userId) {
    logInfo('habits.edit.page.syncUser:missing', requestMeta)
    redirect(SIGN_IN_PATH)
  }

  const { id } = await params
  const habit = await logSpan('habits.edit.page.fetchHabit', () => getHabitById(id), requestMeta, { timeoutMs })

  if (!habit) {
    logInfo('habits.edit.page.fetchHabit:notFound', requestMeta)
    notFound()
  }

  // 所有者以外も404に統一し、習慣IDの存在を推測できないようにする。
  if (habit.userId !== userId) {
    logInfo('habits.edit.page.fetchHabit:forbidden', requestMeta)
    notFound()
  }

  logInfo('request.habits.edit.page:end', requestMeta)

  return (
    <div className="min-h-dvh bg-background">
      <HabitFormServer initialData={habit} onSuccess="redirect" submitLabel={i18n.t('habits.update')} />
    </div>
  )
}

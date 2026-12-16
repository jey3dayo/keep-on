import { notFound, redirect } from 'next/navigation'
import { HabitFormServer } from '@/components/habits/HabitFormServer'
import { RouteModal } from '@/components/modals/RouteModal'
import { SIGN_IN_PATH } from '@/constants/auth'
import i18n from '@/lib/i18n-server'
import { createRequestMeta, logInfo, logSpan, logSpanOptional } from '@/lib/logging'
import { getHabitById } from '@/lib/queries/habit'
import { getRequestTimeoutMs } from '@/lib/server/timeout'
import { getCurrentUserId } from '@/lib/user'
import type { HabitIdPageProps } from '@/types/route'

export default async function EditHabitModalPage({ params }: HabitIdPageProps) {
  const timeoutMs = getRequestTimeoutMs()
  const requestMeta = createRequestMeta('/habits/[id]/edit')

  logInfo('request.habits.edit.modal:start', requestMeta)

  const userId = await logSpanOptional('habits.edit.modal.syncUser', () => getCurrentUserId(), requestMeta, {
    timeoutMs,
  })

  if (!userId) {
    logInfo('habits.edit.modal.syncUser:missing', requestMeta)
    redirect(SIGN_IN_PATH)
  }

  const { id } = await params
  const habit = await logSpan('habits.edit.modal.fetchHabit', () => getHabitById(id), requestMeta, { timeoutMs })

  if (!habit) {
    logInfo('habits.edit.modal.fetchHabit:notFound', requestMeta)
    notFound()
  }

  // 所有者以外も404に統一し、習慣IDの存在を推測できないようにする。
  if (habit.userId !== userId) {
    logInfo('habits.edit.modal.fetchHabit:forbidden', requestMeta)
    notFound()
  }

  logInfo('request.habits.edit.modal:end', requestMeta)

  return (
    <RouteModal title={i18n.t('habits.form.titleEdit')}>
      <HabitFormServer hideHeader initialData={habit} onSuccess="close" submitLabel={i18n.t('habits.update')} />
    </RouteModal>
  )
}

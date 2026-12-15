import { ChevronLeft, Flame, Pencil, Target, TrendingUp } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Button } from '@/components/basics/Button'
import { normalizeIconName } from '@/components/basics/Icon'
import { HabitCalendarHeatmap } from '@/components/habits/HabitCalendarHeatmap'
import { PageShell } from '@/components/PageShell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SIGN_IN_PATH } from '@/constants/auth'
import { DEFAULT_HABIT_COLOR, PERIOD_DISPLAY_NAME, weekStartToDay } from '@/constants/habit'
import { getColorById, getIconById } from '@/constants/habit-data'
import i18n from '@/lib/i18n-server'
import { createRequestMeta, logInfo, logSpan, logSpanOptional } from '@/lib/logging'
import { getHabitById } from '@/lib/queries/habit'
import { getHabitCalendarData } from '@/lib/queries/habit-calendar'
import { getServerDateKey } from '@/lib/server/date'
import { getRequestTimeoutMs } from '@/lib/server/timeout'
import { syncUser } from '@/lib/user'
import type { HabitIdPageProps } from '@/types/route'

export async function generateMetadata({ params: _params }: HabitIdPageProps): Promise<Metadata> {
  return { title: i18n.t('habits.detail.metaTitle') }
}

export default async function HabitDetailPage({ params }: HabitIdPageProps) {
  const timeoutMs = getRequestTimeoutMs()
  const requestMeta = createRequestMeta('/habits/[id]')

  logInfo('request.habits.detail:start', requestMeta)

  const user = await logSpanOptional('habits.detail.syncUser', () => syncUser(), requestMeta, {
    timeoutMs,
  })

  if (!user) {
    redirect(SIGN_IN_PATH)
  }

  const userId = user.id
  // dayStartHour はユーザー設定なので syncUser 後に算出する（getServerDateKey 自体は cookie 読み取りのみで
  // DB 往復は増えない）
  const todayDateKey = await getServerDateKey({ dayStartHour: user.dayStartHour })

  const { id } = await params
  const [habit, calendarData] = await Promise.all([
    logSpan('habits.detail.fetchHabit', () => getHabitById(id), requestMeta, { timeoutMs }),
    logSpan('habits.detail.fetchCalendar', () => getHabitCalendarData(id, userId), requestMeta, { timeoutMs }),
  ])

  if (!habit) {
    notFound()
  }

  if (habit.userId !== userId) {
    // 所有者以外も404に統一し、習慣IDの存在を推測できないようにする。
    notFound()
  }

  logInfo('request.habits.detail:end', requestMeta)

  const colorData = getColorById(habit.color ?? DEFAULT_HABIT_COLOR)
  const IconComponent = getIconById(normalizeIconName(habit.icon)).icon
  const checkinCounts = calendarData.checkinCounts
  const skipDates = Array.from(calendarData.skipDates)
  const totalCheckins = Array.from(checkinCounts.values()).reduce((sum, n) => sum + n, 0)
  const periodLabel = PERIOD_DISPLAY_NAME[habit.period]

  return (
    <PageShell>
      {/* Header */}
      <div className="flex items-center gap-3">
        {/*
            見た目の寸法(h-8=32px)は変えず、::after のエキスパンダで縦方向のみ当たり判定を
            44px(inset-y-1.5=6px×2 + 32px)へ広げる。「戻る」と「編集」はヘッダー両端に離れて
            配置され、間に習慣名ブロックが入るため、エキスパンダ同士は重ならない。
            コメントを Button の外に置いているのは、asChild(Radix Slot)が React.Children.only で
            単一の子を要求するため、子の位置に余計なノードを増やさないようにするため
          */}
        <Button asChild size="sm" variant="ghost">
          <Link className="relative after:absolute after:-inset-y-1.5 after:content-['']" href="/habits">
            <ChevronLeft className="h-4 w-4" />
            {i18n.t('habits.form.back')}
          </Link>
        </Button>
        <div className="flex flex-1 items-center gap-3">
          <div
            className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: colorData.color }}
          >
            <IconComponent className="h-6 w-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="min-w-0 truncate font-bold text-2xl text-foreground">{habit.name}</h2>
              {habit.archived ? (
                <span className="shrink-0 whitespace-nowrap rounded-full border border-muted-foreground/30 px-2 py-0.5 font-medium text-muted-foreground text-xs">
                  {i18n.t('habits.detail.archived')}
                </span>
              ) : null}
            </div>
            <p className="text-muted-foreground text-sm">
              {i18n.t('habits.detail.frequency', { frequency: habit.frequency, period: periodLabel })}
            </p>
          </div>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link
            className="relative after:absolute after:-inset-y-1.5 after:content-['']"
            href={`/habits/${habit.id}/edit`}
          >
            <Pencil className="mr-1.5 h-4 w-4" />
            {i18n.t('habits.detail.edit')}
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="flex flex-col items-center gap-1 pt-4 pb-4">
            <Flame className="h-5 w-5 text-orange-500" />
            <span className="font-bold text-2xl" style={{ color: colorData.color }}>
              {totalCheckins}
            </span>
            <span className="text-center text-muted-foreground text-xs">{i18n.t('habits.detail.checkins')}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col items-center gap-1 pt-4 pb-4">
            <TrendingUp className="h-5 w-5 text-emerald-500" />
            <span className="font-bold text-2xl" style={{ color: colorData.color }}>
              {skipDates.length}
            </span>
            <span className="text-center text-muted-foreground text-xs">{i18n.t('habits.detail.skips')}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col items-center gap-1 pt-4 pb-4">
            <Target className="h-5 w-5 text-sky-500" />
            <span className="font-bold text-2xl" style={{ color: colorData.color }}>
              {habit.frequency}
            </span>
            <span className="text-center text-muted-foreground text-xs">{i18n.t('habits.form.frequencyLabel')}</span>
          </CardContent>
        </Card>
      </div>

      {/* Calendar Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{i18n.t('habits.detail.history')}</CardTitle>
        </CardHeader>
        {/*
            狭幅（sm未満）ではセルのタップ領域が44pxに届かないため、カード側の水平paddingを
            8px程度まで縮めてグリッドの実表示幅を稼ぐ（実測は tmp/a11y-measure/measure-mobile.mjs
            参照）。gap-1（セル間4px）は維持し、垂直paddingとカード外枠は変えない。
            凡例・月見出しも同じ CardContent 内にあるため、この padding 変更だけで両方揃う
          */}
        <CardContent className="px-2 sm:px-6">
          <HabitCalendarHeatmap
            accentColor={colorData.color}
            archived={habit.archived}
            checkinCounts={checkinCounts}
            frequency={habit.frequency}
            habitId={habit.id}
            period={habit.period}
            skipDates={skipDates}
            todayDateKey={todayDateKey}
            weekStartDay={weekStartToDay(user.weekStart)}
          />
        </CardContent>
      </Card>
    </PageShell>
  )
}

import { PageShell } from '@/components/PageShell'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import i18n from '@/lib/i18n-server'

const statSlots = ['today', 'activity', 'streak', 'total']

export default function AnalyticsLoading() {
  return (
    <PageShell>
      <p className="text-muted-foreground" role="status">
        {i18n.t('analytics.loading')}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {statSlots.map((slot) => (
            <Card className="space-y-3 border-border/60 bg-card/80 p-4 shadow-sm" key={slot}>
              <Skeleton className="h-3 w-20 animate-none bg-muted" />
              <Skeleton className="h-7 w-16 animate-none bg-muted" />
              <Skeleton className="h-3 w-24 animate-none bg-muted" />
            </Card>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Card className="p-4 shadow-sm">
            <Skeleton className="h-40 animate-none bg-muted" />
          </Card>
          <Card className="p-4 shadow-sm">
            <Skeleton className="h-40 animate-none bg-muted" />
          </Card>
        </div>
      </div>
    </PageShell>
  )
}

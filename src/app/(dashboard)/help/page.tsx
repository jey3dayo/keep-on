import { ArrowUpRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { FaqCard } from '@/components/help/FaqCard'
import { PageShell } from '@/components/PageShell'
import i18n from '@/lib/i18n-server'

export const metadata: Metadata = {
  description: i18n.t('help.metaDescription'),
  openGraph: {
    description: i18n.t('help.shareDescription'),
    title: i18n.t('help.metaTitle'),
    type: 'website',
  },
  title: i18n.t('help.metaTitle'),
}

export default function HelpPage() {
  return (
    <PageShell gap="gap-10">
      <header className="rounded-xl border border-border bg-card p-6">
        <div className="space-y-3">
          <p className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.2em]">
            {i18n.t('help.title')}
          </p>
          <p className="max-w-2xl text-muted-foreground leading-relaxed">{i18n.t('help.intro')}</p>
        </div>
        <div className="mt-6 flex flex-wrap gap-2 text-muted-foreground text-xs">
          <span className="rounded-full border border-border bg-background px-3 py-1">
            {i18n.t('help.topics.checkin')}
          </span>
          <span className="rounded-full border border-border bg-background px-3 py-1">
            {i18n.t('help.topics.habits')}
          </span>
          <span className="rounded-full border border-border bg-background px-3 py-1">
            {i18n.t('navigation.settings')}
          </span>
          <span className="rounded-full border border-border bg-background px-3 py-1">
            {i18n.t('help.topics.troubleshooting')}
          </span>
        </div>
      </header>

      <section aria-labelledby="quick-links" className="space-y-4">
        <div className="space-y-1">
          <p className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.2em]">
            {i18n.t('help.links.caption')}
          </p>
          <h2 className="font-semibold text-2xl text-foreground" id="quick-links">
            {i18n.t('help.links.title')}
          </h2>
          <p className="text-muted-foreground text-sm">{i18n.t('help.links.description')}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <QuickLinkCard
            description={i18n.t('help.links.dashboard.description')}
            href="/dashboard"
            title={i18n.t('help.links.dashboard.title')}
          />
          <QuickLinkCard
            description={i18n.t('help.links.habits.description')}
            href="/habits"
            title={i18n.t('help.topics.habits')}
          />
          <QuickLinkCard
            description={i18n.t('help.links.settings.description')}
            href="/settings"
            title={i18n.t('navigation.settings')}
          />
        </div>
      </section>

      <section aria-labelledby="how-to" className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <div className="space-y-4">
          <div className="space-y-1">
            <p className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.2em]">
              {i18n.t('help.guide.caption')}
            </p>
            <h2 className="font-semibold text-2xl text-foreground" id="how-to">
              {i18n.t('help.guide.title')}
            </h2>
            <p className="text-muted-foreground text-sm">{i18n.t('help.guide.description')}</p>
          </div>
          <ol className="grid gap-4 md:grid-cols-3">
            <StepCard
              description={i18n.t('help.guide.create.description')}
              step="1"
              title={i18n.t('help.guide.create.title')}
            />
            <StepCard
              description={i18n.t('help.guide.checkin.description')}
              step="2"
              title={i18n.t('help.guide.checkin.title')}
            />
            <StepCard
              description={i18n.t('help.guide.review.description')}
              step="3"
              title={i18n.t('help.guide.review.title')}
            />
          </ol>
        </div>
        <aside className="space-y-4">
          <div className="space-y-1">
            <p className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.2em]">
              {i18n.t('help.troubleshooting.caption')}
            </p>
            <h2 className="font-semibold text-2xl text-foreground">{i18n.t('help.troubleshooting.title')}</h2>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <ul className="space-y-3 text-muted-foreground text-sm">
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-foreground/60" />
                <span>{i18n.t('help.troubleshooting.reload')}</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-foreground/60" />
                <span>{i18n.t('help.troubleshooting.signIn')}</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-foreground/60" />
                <span>{i18n.t('help.troubleshooting.otherDevice')}</span>
              </li>
            </ul>
          </div>
        </aside>
      </section>

      <section aria-labelledby="faq" className="space-y-4">
        <div className="space-y-1">
          <p className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.2em]">FAQ</p>
          <h2 className="font-semibold text-2xl text-foreground" id="faq">
            {i18n.t('help.faq.title')}
          </h2>
          <p className="text-muted-foreground text-sm">{i18n.t('help.faq.description')}</p>
        </div>
        <div className="grid gap-4">
          <FaqCard answer={i18n.t('help.faq.login.answer')} question={i18n.t('help.faq.login.question')} />
          <FaqCard answer={i18n.t('help.faq.checkin.answer')} question={i18n.t('help.faq.checkin.question')} />
          <FaqCard answer={i18n.t('help.faq.weekStart.answer')} question={i18n.t('help.faq.weekStart.question')} />
          <FaqCard answer={i18n.t('help.faq.delete.answer')} question={i18n.t('help.faq.delete.question')} />
          <FaqCard answer={i18n.t('help.faq.offline.answer')} question={i18n.t('help.faq.offline.question')} />
        </div>
      </section>

      <section aria-labelledby="support" className="space-y-4">
        <div className="space-y-1">
          <p className="font-semibold text-muted-foreground text-xs uppercase tracking-[0.2em]">
            {i18n.t('help.support.caption')}
          </p>
          <h2 className="font-semibold text-2xl text-foreground" id="support">
            {i18n.t('help.support.title')}
          </h2>
          <p className="text-muted-foreground text-sm">{i18n.t('help.support.description')}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 text-muted-foreground text-sm">
          <div className="space-y-2">
            <p>{i18n.t('help.support.issues')}</p>
            <ul className="space-y-2">
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-foreground/60" />
                <span>{i18n.t('help.support.steps')}</span>
              </li>
              <li className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-foreground/60" />
                <span>{i18n.t('help.support.device')}</span>
              </li>
            </ul>
          </div>
          <p className="mt-4">
            <a
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 transition hover:underline"
              href="https://github.com/jey3dayo/keep-on/issues"
              rel="noopener noreferrer"
              target="_blank"
            >
              {i18n.t('help.support.openIssue')}
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </p>
        </div>
      </section>
    </PageShell>
  )
}

function QuickLinkCard({ title, description, href }: { title: string; description: string; href: string }) {
  return (
    <Link
      className="group flex h-full cursor-pointer flex-col justify-between gap-2 rounded-lg border border-border bg-card p-4 transition hover:border-foreground/40 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      href={href}
    >
      <div className="space-y-1">
        <h3 className="font-semibold text-foreground text-lg">{title}</h3>
        <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
      </div>
      <span className="inline-flex items-center gap-1 text-foreground/80 text-sm transition group-hover:text-foreground">
        {i18n.t('help.links.open')}
        <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
      </span>
    </Link>
  )
}

function StepCard({ step, title, description }: { step: string; title: string; description: string }) {
  return (
    <div className="flex h-full flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted font-semibold text-base text-foreground">
        {step}
      </div>
      <div className="space-y-1">
        <h3 className="font-semibold text-foreground text-lg">{title}</h3>
        <p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
      </div>
    </div>
  )
}

"use client"

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import { Sparkles, Bell } from 'lucide-react'

import {
  loadActivity,
  loadConversationsSeries,
  loadMetrics,
  loadPipelineDonut,
  loadResponseTime,
} from '@/lib/dashboard/queries'
import type {
  ActivityItem,
  ConversationsSeriesPoint,
  MetricsBundle,
  PipelineDonutData,
  ResponseTimeSummary,
} from '@/lib/dashboard/types'

import { Skeleton } from '@/components/dashboard/skeleton'
import { QuickActions } from '@/components/dashboard/quick-actions'
import { ConversationsChart } from '@/components/dashboard/conversations-chart'
import { PipelineDonut } from '@/components/dashboard/pipeline-donut'
import { ResponseTimeChart } from '@/components/dashboard/response-time-chart'
import { ActivityFeed } from '@/components/dashboard/activity-feed'
import { Badge } from '@/components/ui/badge'


type RangeDays = 7 | 30 | 90

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<MetricsBundle | null>(null)
  const [metricsLoading, setMetricsLoading] = useState(true)

  const [range, setRange] = useState<RangeDays>(30)
  // Keep a cache per range so switching tabs doesn't re-fetch what we
  // already have. Ranges the user hasn't opened yet stay null and
  // trigger a fetch on first view.
  const [series, setSeries] = useState<Record<RangeDays, ConversationsSeriesPoint[] | null>>({
    7: null,
    30: null,
    90: null,
  })
  const [seriesLoading, setSeriesLoading] = useState(true)

  const [pipeline, setPipeline] = useState<PipelineDonutData | null>(null)
  const [pipelineLoading, setPipelineLoading] = useState(true)

  const [responseTime, setResponseTime] = useState<ResponseTimeSummary | null>(null)
  const [responseTimeLoading, setResponseTimeLoading] = useState(true)

  const [activity, setActivity] = useState<ActivityItem[] | null>(null)
  const [activityLoading, setActivityLoading] = useState(true)

  const loadAll = useCallback(() => {
    const db = createClient()

    // Kick everything off in parallel. Each block has its own
    // setState + finally so a slow query doesn't hold up faster
    // sections — each widget shows its own skeleton independently.
    void loadMetrics(db)
      .then((m) => setMetrics(m))
      .catch((err) => console.error('[dashboard] metrics failed:', err))
      .finally(() => setMetricsLoading(false))

    void loadConversationsSeries(db, 30)
      .then((s) => setSeries((prev) => ({ ...prev, 30: s })))
      .catch((err) => console.error('[dashboard] series failed:', err))
      .finally(() => setSeriesLoading(false))

    void loadPipelineDonut(db)
      .then((p) => setPipeline(p))
      .catch((err) => console.error('[dashboard] pipeline failed:', err))
      .finally(() => setPipelineLoading(false))

    void loadResponseTime(db)
      .then((r) => setResponseTime(r))
      .catch((err) => console.error('[dashboard] response time failed:', err))
      .finally(() => setResponseTimeLoading(false))

    // Fetch up to 50 so the biggest page-size option in the feed
    // (50 rows) is already in memory — switching sizes then becomes
    // a pure client-side slice with no extra round trip.
    void loadActivity(db, 50)
      .then((a) => setActivity(a))
      .catch((err) => console.error('[dashboard] activity failed:', err))
      .finally(() => setActivityLoading(false))
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // Range switch handler — kept in an event callback (not an effect)
  // so the setState calls stay out of the react-hooks/set-state-in-effect
  // rule's way. The cached bucket check means switching back to a
  // previously-viewed range is instant and doesn't re-fetch.
  const handleRangeChange = useCallback(
    (r: RangeDays) => {
      setRange(r)
      if (series[r] !== null) return
      setSeriesLoading(true)
      const db = createClient()
      loadConversationsSeries(db, r)
        .then((s) => setSeries((prev) => ({ ...prev, [r]: s })))
        .catch((err) => console.error('[dashboard] series failed:', err))
        .finally(() => setSeriesLoading(false))
    },
    [series],
  )

  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-[1.9fr_1fr]">
        <motion.section
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5"
        >
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-primary">
                Enterprise Analytics
              </div>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                WhatsApp CRM Command Center
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                Monitor customer conversations, pipeline health and AI insights in a modern, fast dashboard built for enterprise operations.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                href="/inbox"
                className="inline-flex items-center justify-center rounded-2xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                Open Inbox
              </Link>
              <Link
                href="/pipelines"
                className="inline-flex items-center justify-center rounded-2xl border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-accent"
              >
                View Pipeline
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {metricsLoading || !metrics ? (
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="rounded-3xl border border-border bg-background/80 p-4">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-4 h-7 w-32" />
                  <Skeleton className="mt-3 h-3 w-16" />
                </div>
              ))
            ) : (
              <>
                <div className="rounded-3xl border border-border bg-background/80 p-4">
                  <p className="text-sm font-medium text-muted-foreground">Active Conversations</p>
                  <p className="mt-4 text-3xl font-semibold text-foreground">
                    {metrics.activeConversations.current.toLocaleString()}
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {deltaLabel(metrics.activeConversations.previous, 'new conversations today')}
                  </p>
                </div>
                <div className="rounded-3xl border border-border bg-background/80 p-4">
                  <p className="text-sm font-medium text-muted-foreground">New Contacts</p>
                  <p className="mt-4 text-3xl font-semibold text-foreground">
                    {metrics.newContactsToday.current.toLocaleString()}
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {deltaLabel(metrics.newContactsToday.current - metrics.newContactsToday.previous, 'vs yesterday')}
                  </p>
                </div>
                <div className="rounded-3xl border border-border bg-background/80 p-4">
                  <p className="text-sm font-medium text-muted-foreground">Open Deals Value</p>
                  <p className="mt-4 text-3xl font-semibold text-foreground">
                    {formatCurrency(metrics.openDealsValue)}
                  </p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {metrics.openDealsCount} open deal{metrics.openDealsCount === 1 ? '' : 's'}
                  </p>
                </div>
              </>
            )}
          </div>
        </motion.section>

        <div className="grid gap-4">
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut', delay: 0.1 }}
            className="rounded-[1.75rem] border border-border bg-card p-5 shadow-sm shadow-slate-950/5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-foreground">AI Notifications</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Actionable signals from conversations and pipeline activity.
                </p>
              </div>
              <Badge variant="secondary">Live</Badge>
            </div>
            <div className="mt-6 space-y-4">
              {metricsLoading || responseTimeLoading || !metrics ? (
                Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="rounded-3xl border border-border bg-background/80 p-4">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="mt-3 h-4 w-full" />
                  </div>
                ))
              ) : (
                <>
                  <div className="rounded-3xl border border-border bg-background/80 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground">Speed up first replies</p>
                      <Bell className="h-4 w-4 text-primary" />
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      Your average first response is {formatResponseSummary(responseTime?.thisWeekAvg)} this week. Consider automating follow-up messages for open conversations.
                    </p>
                  </div>
                  <div className="rounded-3xl border border-border bg-background/80 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground">Pipeline opportunities</p>
                      <Sparkles className="h-4 w-4 text-emerald-400" />
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {formatCurrency(metrics.openDealsValue)} in open deals across {metrics.openDealsCount} active stages.
                    </p>
                  </div>
                  <div className="rounded-3xl border border-border bg-background/80 p-4">
                    <p className="text-sm font-semibold text-foreground">New contacts momentum</p>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {deltaLabel(metrics.newContactsToday.current - metrics.newContactsToday.previous, 'more contacts than yesterday')}
                    </p>
                  </div>
                </>
              )}
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut', delay: 0.15 }}
            className="rounded-[1.75rem] border border-border bg-card p-5 shadow-sm shadow-slate-950/5"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Quick Actions</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Jump to key workflows in one click.
                </p>
              </div>
            </div>
            <div className="mt-6">
              <QuickActions />
            </div>
          </motion.section>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="h-full lg:col-span-3">
          <ConversationsChart
            series={series}
            loading={seriesLoading}
            range={range}
            onRangeChange={handleRangeChange}
          />
        </div>
        <div className="h-full lg:col-span-2">
          <PipelineDonut data={pipeline} loading={pipelineLoading} />
        </div>
      </div>

      <ResponseTimeChart data={responseTime} loading={responseTimeLoading} />

      <ActivityFeed items={activity} loading={activityLoading} />
    </div>
  )
}

// ------------------------------------------------------------

function formatCurrency(v: number): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v)
}

function deltaLabel(delta: number, suffix: string): string {
  if (delta === 0) return `No change ${suffix}`
  const sign = delta > 0 ? '+' : ''
  return `${sign}${delta.toLocaleString()} ${suffix}`
}

function formatResponseSummary(mins: number | null | undefined): string {
  if (mins == null) return 'No response data available'
  if (mins < 1) return `${Math.max(1, Math.round(mins * 60))}s`
  if (mins < 60) return `${mins.toFixed(1)}m`
  return `${(mins / 60).toFixed(1)}h`
}

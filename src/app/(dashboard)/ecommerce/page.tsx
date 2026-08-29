"use client"

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { ShoppingCart, Package, ShoppingBag, Truck, DollarSign, Users, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { MetricCard } from '@/components/dashboard/metric-card'
import { Skeleton } from '@/components/dashboard/skeleton'

interface TopProduct {
  name: string
  sold: number
  revenue: number
}

interface TopCustomer {
  id: string
  name: string
  orderCount: number
  lifetimeValue: number
}

interface CourierStatus {
  label: string
  count: number
  color: string
}

interface EcommerceSummary {
  totalOrders: number
  todayOrders: number
  pendingOrders: number
  confirmedOrders: number
  packedOrders: number
  shippedOrders: number
  deliveredOrders: number
  returnedOrders: number
  cancelledOrders: number
  revenue: number
  profit: number
  conversionRate: number
  topProducts: TopProduct[]
  topCustomers: TopCustomer[]
  courierStatusCounts: CourierStatus[]
  lowStockProducts: number
}

export default function EcommercePage() {
  const [summary, setSummary] = useState<EcommerceSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let canceled = false
    const loadSummary = async () => {
      try {
        const res = await fetch('/api/ecommerce?type=summary')
        if (!res.ok) throw new Error('Failed to load ecommerce summary')
        const data = await res.json()
        if (!canceled) setSummary(data)
      } catch (error) {
        console.error(error)
      } finally {
        if (!canceled) setLoading(false)
      }
    }

    void loadSummary()
    return () => {
      canceled = true
    }
  }, [])

  return (
    <div className="space-y-6">
      <div className="grid gap-4 xl:grid-cols-3">
        {loading || !summary ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-[1.75rem] border border-border bg-card p-6">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="mt-5 h-14 w-full" />
              <Skeleton className="mt-4 h-4 w-20" />
            </div>
          ))
        ) : (
          <>
            <MetricCard
              title="Total Orders"
              value={summary.totalOrders.toLocaleString()}
              icon={ShoppingCart}
              delta={{ sign: summary.todayOrders >= 0 ? 1 : -1, label: `${summary.todayOrders} today` }}
            />
            <MetricCard
              title="Revenue"
              value={formatCurrency(summary.revenue)}
              icon={DollarSign}
              subtitle={`${summary.lowStockProducts} low-stock SKUs`}
            />
            <MetricCard
              title="Profit"
              value={formatCurrency(summary.profit)}
              icon={Package}
              subtitle={`${summary.conversionRate}% conversion`}
            />
          </>
        )}
      </div>

      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="grid gap-4 xl:grid-cols-[1.5fr_1fr]"
      >
        <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">Recent Orders</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Track the latest commerce activity and shipment readiness.
              </p>
            </div>
            <Badge variant="secondary">Live</Badge>
          </div>

          <div className="mt-6 space-y-3">
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="rounded-3xl border border-border bg-background/80 p-4">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="mt-3 h-4 w-full" />
                </div>
              ))
            ) : summary?.topCustomers.length ? (
              summary.topCustomers.slice(0, 4).map((customer) => (
                <div key={customer.id} className="rounded-3xl border border-border bg-background/80 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-foreground">{customer.name}</p>
                    <Badge variant="secondary">{customer.orderCount} orders</Badge>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Lifetime value {formatCurrency(customer.lifetimeValue)}
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-3xl border border-border bg-background/80 p-4 text-sm text-muted-foreground">
                No recent customer activity yet. Add products and start collecting orders.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">Courier Status</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Live fulfillment status across your logistics network.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="rounded-3xl border border-border bg-background/80 p-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="mt-3 h-3 w-full" />
                </div>
              ))
            ) : (
              summary?.courierStatusCounts.map((status) => (
                <div key={status.label} className="rounded-3xl border border-border bg-background/80 p-4">
                  <div className="flex items-center justify-between gap-4 text-sm font-medium text-foreground">
                    <span>{status.label}</span>
                    <span>{status.count}</span>
                  </div>
                  <div className={`mt-3 h-2 rounded-full ${status.color}`} />
                </div>
              ))
            )}
          </div>
        </div>
      </motion.section>

      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]"
      >
        <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">Top Products</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Your best sellers and revenue drivers in the catalog.
              </p>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            {loading ? (
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="animate-pulse rounded-3xl border border-border bg-background/80 p-4" />
              ))
            ) : summary?.topProducts.length ? (
              summary.topProducts.map((product) => (
                <div key={product.name} className="rounded-3xl border border-border bg-background/80 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-foreground">{product.name}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Sold {product.sold.toLocaleString()} times
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-foreground">{formatCurrency(product.revenue)}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-3xl border border-border bg-background/80 p-4 text-sm text-muted-foreground">
                No product sales yet. Create your catalog to begin collecting orders.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">Inventory Snapshot</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Low stock alerts and product availability at a glance.
              </p>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            <div className="rounded-3xl border border-border bg-background/80 p-4">
              <p className="text-sm font-medium text-foreground">Low stock products</p>
              <p className="mt-3 text-3xl font-semibold text-foreground">
                {loading ? <Skeleton className="h-8 w-24" /> : summary?.lowStockProducts ?? 0}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">Products with fewer than 10 units available.</p>
            </div>
            <div className="rounded-3xl border border-border bg-background/80 p-4">
              <p className="text-sm font-medium text-foreground">Customer demand</p>
              <p className="mt-3 text-sm text-muted-foreground">
                {loading
                  ? <Skeleton className="h-4 w-32" />
                  : `${summary?.topCustomers.length ?? 0} loyal customers driving recurring orders.`}
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Commerce activity feed</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Decisions powered by order details, customer lifetime value, and fulfillment status.
            </p>
          </div>
          <Badge variant="secondary">Real-time</Badge>
        </div>

        <div className="mt-6 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Courier</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index}>
                    {Array.from({ length: 6 }).map((__, cellIndex) => (
                      <TableCell key={cellIndex} className="h-7">
                        <Skeleton className="h-3 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : summary?.topProducts.length ? (
                summary.topProducts.slice(0, 5).map((product) => (
                  <TableRow key={product.name}>
                    <TableCell>{product.name}</TableCell>
                    <TableCell>{product.sold} sales</TableCell>
                    <TableCell>
                      <Badge variant="secondary">Stock</Badge>
                    </TableCell>
                    <TableCell>{product.revenue > 0 ? formatCurrency(product.revenue) : '—'}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">Checked</Badge>
                    </TableCell>
                    <TableCell className="text-right">{formatCurrency(product.revenue)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                    No commerce activity to show yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
            <TableCaption>Top products with the highest demand and revenue.</TableCaption>
          </Table>
        </div>
      </div>
    </div>
  )
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

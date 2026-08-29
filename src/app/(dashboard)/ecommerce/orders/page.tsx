"use client"

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/dashboard/skeleton'

interface EcommerceOrder {
  id: string
  orderNumber: string
  customerName: string
  totalAmount: number
  status: string
  paymentStatus: string
  courierStatus: string
  invoiceNumber: string | null
  invoiceStatus: string
  codCollected: boolean
  createdAt: string
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<EcommerceOrder[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let canceled = false
    const loadOrders = async () => {
      try {
        const res = await fetch('/api/ecommerce?type=orders&limit=15')
        if (!res.ok) throw new Error('Failed to load orders')
        const data = await res.json()
        if (!canceled) setOrders(data)
      } catch (error) {
        console.error(error)
      } finally {
        if (!canceled) setLoading(false)
      }
    }

    void loadOrders()
    return () => {
      canceled = true
    }
  }, [])

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">Order Management</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Review recent orders, track payment status, and monitor courier fulfillment.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">COD tracking</Badge>
            <Badge variant="secondary">Invoices</Badge>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-slate-950/5"
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Courier</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 8 }).map((_, index) => (
                  <TableRow key={index}>
                    {Array.from({ length: 7 }).map((__, cellIndex) => (
                      <TableCell key={cellIndex} className="h-7">
                        <Skeleton className="h-3 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : orders && orders.length > 0 ? (
                orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>{order.orderNumber}</TableCell>
                    <TableCell>{order.customerName}</TableCell>
                    <TableCell>
                      <Badge variant={badgeVariant(order.status)}>{order.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={badgeVariant(order.paymentStatus)}>{order.paymentStatus}</Badge>
                    </TableCell>
                    <TableCell>{order.courierStatus}</TableCell>
                    <TableCell>{order.invoiceNumber ?? 'Draft'}</TableCell>
                    <TableCell className="text-right">{formatCurrency(order.totalAmount)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-sm text-muted-foreground">
                    No orders have been processed yet. Create your first order to track fulfillment.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
            <TableCaption>Recent orders show payment, shipping, and invoice status.</TableCaption>
          </Table>
        </div>
      </motion.div>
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

function badgeVariant(status: string) {
  if (status === 'delivered' || status === 'paid' || status === 'confirmed') return 'secondary'
  if (status === 'cancelled' || status === 'returned' || status === 'failed') return 'destructive'
  return 'outline'
}

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { cookies } from 'next/headers'
import { verifyAccessToken, rotateRefreshToken } from '@/lib/auth'

async function getTenantContext() {
  const cookieStore = await cookies()
  let accessToken = cookieStore.get('accessToken')?.value
  const refreshToken = cookieStore.get('refreshToken')?.value
  let payload = accessToken ? verifyAccessToken(accessToken) : null

  if (!payload && refreshToken) {
    const rotation = await rotateRefreshToken(refreshToken)
    if (rotation) {
      payload = rotation.user
    }
  }

  if (!payload) return null

  const profile = await prisma.profile.findUnique({ where: { userId: payload.userId } })
  if (!profile || !profile.tenantId) return null

  return { tenantId: profile.tenantId, userId: payload.userId }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type') || 'summary'
    const limit = Number(searchParams.get('limit') || '10')

    const context = await getTenantContext()
    if (!context) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tenantId = context.tenantId

    if (type === 'summary') {
      const todayStart = new Date()
      todayStart.setHours(0, 0, 0, 0)

      const [
        totalOrders,
        todayOrders,
        orderStatuses,
        revenueAggregate,
        profitRows,
        contactCount,
        topProducts,
        topCustomers,
        ordersByContact,
        lowStockCount,
        shipmentStatuses,
      ] = await Promise.all([
        prisma.order.count({ where: { tenantId } }),
        prisma.order.count({ where: { tenantId, createdAt: { gte: todayStart } } }),
        prisma.order.groupBy({
          by: ['status'],
          where: { tenantId },
          _count: { _all: true },
        }),
        prisma.order.aggregate({
          where: { tenantId },
          _sum: { totalAmount: true },
        }),
        prisma.orderItem.findMany({
          where: { order: { tenantId } },
          select: { quantity: true, unitPrice: true, costPrice: true },
        }),
        prisma.contact.count({ where: { tenantId } }),
        prisma.orderItem.groupBy({
          by: ['productId', 'productName'],
          where: { order: { tenantId } },
          _sum: { quantity: true, totalPrice: true },
          orderBy: { _sum: { quantity: 'desc' } },
          take: 5,
        }),
        prisma.order.groupBy({
          by: ['contactId'],
          where: { tenantId },
          _count: { _all: true },
          _sum: { totalAmount: true },
          orderBy: { _sum: { totalAmount: 'desc' } },
          take: 5,
        }),
        prisma.order.groupBy({
          by: ['contactId'],
          where: { tenantId },
          _count: { _all: true },
        }),
        prisma.product.count({ where: { tenantId, stock: { lt: 10 } } }),
        prisma.shipment.groupBy({
          by: ['status'],
          where: { tenantId },
          _count: { _all: true },
        }),
      ])

      const statusMap = Object.fromEntries(orderStatuses.map((row) => [row.status, row._count._all]))
      const shipmentMap = Object.fromEntries(shipmentStatuses.map((row) => [row.status, row._count._all]))

      const topProductsData = topProducts.map((item) => ({
        name: item.productName || 'Product',
        sold: Number(item._sum.quantity ?? 0),
        revenue: Number(item._sum.totalPrice ?? 0),
      }))
 
      const validTopCustomers = topCustomers.filter((group) => group.contactId !== null)
      const validOrdersByCustomer = ordersByContact.filter((group) => group.contactId !== null)
      const returningCustomersCount = validOrdersByCustomer.filter((group) => group._count._all > 1).length
      const purchasedCustomerCount = validOrdersByCustomer.length
      const totalRevenue = Number(revenueAggregate._sum.totalAmount ?? 0)
      const adSpend = Math.max(0, Number(process.env.ANALYTICS_AD_SPEND ?? 0))
      const topCustomersData = await Promise.all(
        validTopCustomers.map(async (group) => {
          const contact = await prisma.contact.findUnique({
            where: { id: group.contactId },
            select: { name: true, phone: true },
          })
          return {
            id: group.contactId!,
            name: contact?.name || contact?.phone || 'Guest',
            orderCount: group._count._all,
            lifetimeValue: Number(group._sum.totalAmount ?? 0),
          }
        }),
      )

      return NextResponse.json({
        totalOrders,
        todayOrders,
        pendingOrders: statusMap.pending ?? 0,
        confirmedOrders: statusMap.confirmed ?? 0,
        packedOrders: statusMap.packed ?? 0,
        shippedOrders: statusMap.shipped ?? 0,
        deliveredOrders: statusMap.delivered ?? 0,
        returnedOrders: statusMap.returned ?? 0,
        cancelledOrders: statusMap.cancelled ?? 0,
        revenue: totalRevenue,
        profit: profitRows.reduce(
          (acc, row) => acc + (Number(row.unitPrice) - Number(row.costPrice || 0)) * row.quantity,
          0,
        ),
        conversionRate:
          contactCount === 0 ? 0 : Number(((totalOrders / contactCount) * 100).toFixed(1)),
        repeatPurchaseRate:
          purchasedCustomerCount === 0
            ? 0
            : Number(((returningCustomersCount / purchasedCustomerCount) * 100).toFixed(1)),
        averageCustomerLifetimeValue:
          purchasedCustomerCount === 0 ? 0 : Number((totalRevenue / purchasedCustomerCount).toFixed(2)),
        roas: adSpend > 0 ? Number((totalRevenue / adSpend).toFixed(2)) : 0,
        adSpend,
        topProducts: topProductsData,
        topCustomers: topCustomersData,
        courierStatusCounts: [
          { label: 'Pending', count: shipmentMap.pending ?? 0, color: 'bg-amber-500/15 text-amber-300' },
          { label: 'In Transit', count: shipmentMap.in_transit ?? 0, color: 'bg-sky-500/10 text-sky-300' },
          { label: 'Delivered', count: shipmentMap.delivered ?? 0, color: 'bg-emerald-500/10 text-emerald-300' },
          { label: 'Returned', count: shipmentMap.returned ?? 0, color: 'bg-rose-500/10 text-rose-300' },
          { label: 'Cancelled', count: shipmentMap.cancelled ?? 0, color: 'bg-slate-500/10 text-slate-300' },
        ],
        lowStockProducts: lowStockCount,
      })
    }

    if (type === 'salesChart' || type === 'chart') {
      const endDate = new Date()
      endDate.setHours(23, 59, 59, 999)
      const startDate = new Date(endDate)
      startDate.setDate(endDate.getDate() - 29)
      startDate.setHours(0, 0, 0, 0)

      const orderHistory = await prisma.order.findMany({
        where: { tenantId, createdAt: { gte: startDate } },
        select: { createdAt: true, totalAmount: true },
        orderBy: { createdAt: 'asc' },
      })

      const revenueByDay = new Map<string, { orders: number; revenue: number }>()
      for (let index = 0; index < 30; index += 1) {
        const date = new Date(startDate)
        date.setDate(startDate.getDate() + index)
        revenueByDay.set(date.toISOString().slice(0, 10), { orders: 0, revenue: 0 })
      }

      for (const order of orderHistory) {
        const dateKey = order.createdAt.toISOString().slice(0, 10)
        const current = revenueByDay.get(dateKey)
        if (current) {
          current.orders += 1
          current.revenue += Number(order.totalAmount ?? 0)
        }
      }

      const series = Array.from(revenueByDay.entries()).map(([date, values]) => ({
        date,
        revenue: values.revenue,
        orders: values.orders,
      }))

      return NextResponse.json({
        series,
        totalRevenueLast30Days: series.reduce((sum, point) => sum + point.revenue, 0),
        totalOrdersLast30Days: series.reduce((sum, point) => sum + point.orders, 0),
      })
    }

    if (type === 'orders') {
      const orders = await prisma.order.findMany({
        where: { tenantId },
        include: {
          contact: { select: { name: true, phone: true } },
          shipments: { orderBy: { createdAt: 'desc' }, take: 1 },
          invoice: { select: { invoiceNumber: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      })

      return NextResponse.json(
        orders.map((order) => ({
          id: order.id,
          orderNumber: order.orderNumber,
          customerName: order.contact?.name || order.contact?.phone || 'Guest',
          totalAmount: Number(order.totalAmount ?? 0),
          status: order.status,
          paymentStatus: order.paymentStatus,
          courierStatus: order.courierStatus,
          invoiceNumber: order.invoice?.invoiceNumber ?? null,
          invoiceStatus: order.invoice?.status ?? 'draft',
          codCollected: order.codCollected,
          createdAt: order.createdAt.toISOString(),
        })),
      )
    }

    if (type === 'products') {
      const products = await prisma.product.findMany({
        where: { tenantId },
        include: { category: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit,
      })

      return NextResponse.json(
        products.map((product) => ({
          id: product.id,
          name: product.name,
          sku: product.sku,
          category: product.category?.name ?? 'Uncategorized',
          stock: product.stock,
          lowStockThreshold: product.lowStockThreshold,
          price: Number(product.retailPrice ?? 0),
          cost: Number(product.costPrice ?? 0),
          currency: product.currency,
          isActive: product.isActive,
        })),
      )
    }

    if (type === 'customers') {
      const customers = await prisma.contact.findMany({
        where: { tenantId },
        include: {
          orders: {
            select: { totalAmount: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      })

      return NextResponse.json(
        customers.map((customer) => ({
          id: customer.id,
          name: customer.name || customer.phone,
          phone: customer.phone,
          email: customer.email,
          createdAt: customer.createdAt.toISOString(),
          ordersCount: customer.orders.length,
          lifetimeValue: customer.orders.reduce((sum, order) => sum + Number(order.totalAmount ?? 0), 0),
        })),
      )
    }

    return NextResponse.json({ error: 'Invalid ecommerce type query' }, { status: 400 })
  } catch (error) {
    console.error('Ecommerce GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

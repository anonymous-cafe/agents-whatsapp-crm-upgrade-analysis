import { prisma } from '@/lib/prisma'

export type SalesAssistantIntent =
  | 'order_status'
  | 'product_recommendation'
  | 'faq'
  | 'human_handoff'
  | 'greeting'
  | 'invoice_request'
  | 'payment_status'
  | 'courier_tracking'
  | 'unknown'

export interface SalesAssistantResult {
  detectedIntent: SalesAssistantIntent
  reply: string
  confidenceScore: number
  isEscalation: boolean
  orderNumber?: string
  orderStatus?: string
  paymentStatus?: string
  courierStatus?: string
  trackingNumber?: string
  estimatedDelivery?: string
  recommendedProducts?: Array<{ name: string; reason: string }>
  memoryPatch?: Record<string, unknown>
}

interface BusinessContextData {
  name: string
  description: string
  email: string
  phone: string
  whatsappNumber: string
  website: string
  address: string
  city: string
  state: string
  pincode: string
}

function normalizeString(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim()
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return ''
}

function normalizeBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    return ['true', '1', 'yes', 'y', 'on'].includes(value.toLowerCase())
  }
  if (typeof value === 'number') return value > 0
  return false
}

function normalizeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') return value
  if (typeof value === 'string') {
    const parsed = Number(value)
    if (!Number.isNaN(parsed)) return parsed
  }
  return fallback
}

function safeJsonParse(rawText: string): unknown | null {
  try {
    return JSON.parse(rawText)
  } catch {
    const match = rawText.match(/\{[\s\S]*\}/)
    if (match) {
      try {
        return JSON.parse(match[0])
      } catch {
        return null
      }
    }
    return null
  }
}

function normalizeIntent(value: unknown): SalesAssistantIntent {
  const text = normalizeString(value).toLowerCase()
  if (text.includes('order') && !text.includes('courier')) return 'order_status'
  if (text.includes('recommend')) return 'product_recommendation'
  if (text.includes('faq') || text.includes('question')) return 'faq'
  if (text.includes('handoff') || text.includes('human') || text.includes('agent')) return 'human_handoff'
  if (text.includes('invoice')) return 'invoice_request'
  if (text.includes('payment')) return 'payment_status'
  if (text.includes('courier') || text.includes('tracking') || text.includes('shipment')) return 'courier_tracking'
  if (text.includes('hello') || text.includes('hi') || text.includes('hey') || text.includes('good morning') || text.includes('good evening')) return 'greeting'
  return 'unknown'
}

interface OrderStatusData {
  items?: Array<{ quantity?: number; productName?: string }>
  shipments?: Array<{
    trackingNumber?: string | null
    status?: string | null
    estimatedDeliveryDate?: string | Date | null
  }>
  paymentStatus?: string | null
  courierStatus?: string | null
  codCollected?: boolean | null
  status?: string | null
  orderNumber?: string | null
}

function buildOrderStatusReply(order: OrderStatusData): string {
  const items = (order.items || []).map((item) => `${item.quantity ?? 0}× ${item.productName ?? 'Unknown product'}`).join(', ')
  const tracking = order.shipments?.[0]
  const trackingText = tracking
    ? `Tracking: ${tracking.trackingNumber || 'N/A'} | Status: ${tracking.status ?? 'Pending'}`
    : 'Tracking information is not available yet.'
  const paymentText = order.paymentStatus ? `${order.paymentStatus}` : 'pending'
  const courierText = order.courierStatus ? `${order.courierStatus}` : 'pending'
  const estimated = tracking?.estimatedDeliveryDate
    ? `Estimated delivery: ${new Date(tracking.estimatedDeliveryDate).toLocaleDateString()}`
    : ''

  return [
    `Order #: ${order.orderNumber}`,
    `Status: ${order.status}`,
    `Payment: ${paymentText}`,
    `COD collected: ${order.codCollected ? 'Yes' : 'No'}`,
    `Courier: ${courierText}`,
    trackingText,
    estimated,
    items ? `Items: ${items}` : 'Items are not available.',
  ]
    .filter(Boolean)
    .join('\n')
}

function buildProductRecommendationReply(products: Array<{ name: string; reason: string }>): string {
  if (!products || products.length === 0) {
    return 'I can help you choose the best products. Tell me what you are looking for, and I will recommend the most relevant items.'
  }

  const lines = products.map((product, index) => `${index + 1}. ${product.name}${product.reason ? ` — ${product.reason}` : ''}`)
  return `Here are a few recommended products for you:\n${lines.join('\n')}`
}

function extractOrderNumberFromText(text: string): string | undefined {
  if (!text) return undefined
  const match = text.match(/(?:order(?:\s*(?:no\.?|number|#))?|#)\s*([A-Za-z0-9\-]+)/i)
  if (match?.[1]) return match[1].trim()
  return undefined
}

function buildSystemPrompt(context: string, business: BusinessContextData, productsSummary: string): string {
  return `You are a polite enterprise sales assistant for ${business.name}.
Focus on helping customers with product recommendations, order status, payment updates, courier tracking, invoices, and FAQs.

Business details:
- Name: ${business.name}
- Description: ${business.description}
- Phone: ${business.phone}
- WhatsApp: ${business.whatsappNumber}
- Email: ${business.email}
- Website: ${business.website}
- Address: ${business.address}${business.city ? `, ${business.city}` : ''}${business.state ? `, ${business.state}` : ''}${business.pincode ? `, ${business.pincode}` : ''}

Product catalog summary:
${productsSummary || 'No products available yet.'}

Additional business context:
${context || 'Use the information above to respond in a customer-friendly way.'}

Instructions:
- Answer clearly and politely.
- Do not invent order numbers, tracking IDs, payment statuses, or courier details.
- If the customer asks for order status, provide the most accurate available information.
- If you cannot resolve the request automatically, set is_escalation to true.
- Return only valid JSON with the fields: detected_intent, reply, confidence_score, is_escalation, order_number, order_status, payment_status, courier_status, tracking_number, estimated_delivery, recommended_products.
- recommended_products should be an array of objects with name and reason.
- reply should be a short customer-facing response in plain text.`
}

async function getProductSummary(tenantId: string): Promise<string> {
  const topProducts = await prisma.orderItem
    .groupBy({
      by: ['productId', 'productName'],
      where: { order: { tenantId } },
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    })
    .catch(() => [])

  if (!topProducts || topProducts.length === 0) {
    const fallbackProducts = await prisma.product
      .findMany({
        where: { tenantId, isActive: true },
        orderBy: [{ stock: 'desc' }, { updatedAt: 'desc' }],
        take: 3,
      })
      .catch(() => [])

    return fallbackProducts
      .map((product) => `- ${product.name} (Price: ${product.currency} ${product.retailPrice}, Stock: ${product.stock})`)
      .join('\n')
  }

  return topProducts
    .map((product) => `- ${product.productName} (Sold: ${product._sum.quantity ?? 0}, Revenue: ${product._sum.totalPrice ?? 0})`)
    .join('\n')
}

function getProviderApiKey(configValue?: string | null): string {
  const raw = normalizeString(configValue)
  return raw.replace(/^['"]|['"]$/g, '')
}

async function callGeminiApi(
  apiKey: string,
  model: string,
  systemPrompt: string,
  contents: Array<{ role: string; text: string }>,
  temperature: number,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: contents.map((item) => ({ role: item.role, parts: [{ text: item.text }] })),
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            detected_intent: { type: 'STRING' },
            reply: { type: 'STRING' },
            confidence_score: { type: 'NUMBER' },
            is_escalation: { type: 'BOOLEAN' },
            order_number: { type: 'STRING' },
            order_status: { type: 'STRING' },
            payment_status: { type: 'STRING' },
            courier_status: { type: 'STRING' },
            tracking_number: { type: 'STRING' },
            estimated_delivery: { type: 'STRING' },
            recommended_products: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  reason: { type: 'STRING' },
                },
              },
            },
          },
          required: ['detected_intent', 'reply', 'confidence_score', 'is_escalation'],
        },
      },
    } ),
  })

  if (!response.ok) {
    const bodyText = await response.text()
    throw new Error(`Gemini API error ${response.status}: ${bodyText}`)
  }

  const data = await response.json()
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
}

async function callOpenAIApi(
  apiKey: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
  temperature: number,
): Promise<string> {
  const url = 'https://api.openai.com/v1/chat/completions'
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: 1024,
      response_format: { type: 'json_object' },
    }),
  })

  if (!response.ok) {
    const bodyText = await response.text()
    throw new Error(`OpenAI API error ${response.status}: ${bodyText}`)
  }

  const data = await response.json()
  return data?.choices?.[0]?.message?.content || ''
}

export async function runSalesAssistant(options: {
  tenantId: string
  userId: string
  business?: Partial<BusinessContextData>
  profile: { businessName?: string | null; businessType?: string | null }
  conversationId: string
  contactId: string
  messageText: string
  recentMessages: Array<{ senderType: string; contentText: string }>
}): Promise<SalesAssistantResult> {
  const { tenantId, business, profile, messageText, recentMessages } = options

  const tenantConfig = await prisma.tenantConfiguration.findUnique({
    where: { tenantId },
  })

  const apiKey =
    getProviderApiKey(tenantConfig?.aiApiKey) ||
    getProviderApiKey(process.env.OPENAI_API_KEY) ||
    getProviderApiKey(process.env.GEMINI_API_KEY) ||
    getProviderApiKey(process.env.GEMINI_API_KEY_SECONDARY)

  if (!apiKey) {
    throw new Error('No AI API key configured for tenant or environment.')
  }

  const provider = (tenantConfig?.aiProvider || 'openai').toLowerCase()
  const model = tenantConfig?.aiModel || (provider.includes('gemini') ? 'gemini-2.5-flash' : 'gpt-4o-mini')
  const temperature = Number(tenantConfig?.aiTemperature ?? 0.3)

  const businessDetails: BusinessContextData = {
    name: business?.name || profile.businessName || 'E-commerce Store',
    description: business?.description || 'A professional online store powered by WhatsApp CRM.',
    email: business?.email || '',
    phone: business?.phone || '',
    whatsappNumber: business?.whatsappNumber || '',
    website: business?.website || '',
    address: business?.address || '',
    city: business?.city || '',
    state: business?.state || '',
    pincode: business?.pincode || '',
  }

  const productsSummary = await getProductSummary(tenantId)
  const systemPrompt = buildSystemPrompt(
    tenantConfig?.aiBusinessContext || `Respond as a helpful, sales-focused e-commerce assistant for ${businessDetails.name}.`,
    businessDetails,
    productsSummary,
  )

  const formattedMessages = recentMessages
    .filter((msg) => msg.contentText)
    .slice(-8)
    .map((msg) => ({
      role: msg.senderType === 'customer' || msg.senderType === 'contact' || msg.senderType === 'user' ? 'user' : 'assistant',
      content: msg.contentText,
    }))

  formattedMessages.push({ role: 'user', content: messageText })

  let rawResponse = ''
  if (provider.includes('gemini')) {
    const geminiContents = formattedMessages.map((msg) => ({ role: msg.role, text: msg.content }))
    rawResponse = await callGeminiApi(apiKey, model, systemPrompt, geminiContents, temperature)
  } else {
    rawResponse = await callOpenAIApi(apiKey, model, [{ role: 'system', content: systemPrompt }, ...formattedMessages], temperature)
  }

  const parsed = safeJsonParse(rawResponse)
  const rawData = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : undefined

  const result: SalesAssistantResult = {
    detectedIntent: normalizeIntent(rawData?.['detected_intent'] ?? rawData?.['intent'] ?? rawData?.['type'] ?? 'unknown'),
    reply: normalizeString(rawData?.['reply'] ?? rawData?.['ai_response'] ?? rawResponse),
    confidenceScore: normalizeNumber(rawData?.['confidence_score'] ?? rawData?.['confidence'] ?? 0.75, 0.75),
    isEscalation: normalizeBoolean(rawData?.['is_escalation'] ?? rawData?.['escalation'] ?? false),
    orderNumber: normalizeString(rawData?.['order_number'] ?? rawData?.['orderNumber'] ?? rawData?.['orderId']),
    orderStatus: normalizeString(rawData?.['order_status'] ?? rawData?.['status']),
    paymentStatus: normalizeString(rawData?.['payment_status'] ?? rawData?.['paymentStatus']),
    courierStatus: normalizeString(rawData?.['courier_status'] ?? rawData?.['courierStatus']),
    trackingNumber: normalizeString(rawData?.['tracking_number'] ?? rawData?.['trackingNumber']),
    estimatedDelivery: normalizeString(rawData?.['estimated_delivery'] ?? rawData?.['estimatedDelivery']),
    recommendedProducts: Array.isArray(rawData?.['recommended_products'])
      ? (rawData['recommended_products'] as unknown[]).map((item) => {
          if (typeof item !== 'object' || item === null) {
            return { name: '', reason: '' }
          }
          const typedItem = item as Record<string, unknown>
          return {
            name: normalizeString(typedItem.name),
            reason: normalizeString(typedItem.reason),
          }
        })
      : undefined,
    memoryPatch: {},
  }

  if (!result.orderNumber) {
    result.orderNumber = extractOrderNumberFromText(messageText)
  }

  if (result.detectedIntent === 'order_status' && result.orderNumber) {
    const order = await prisma.order.findFirst({
      where: { tenantId, orderNumber: result.orderNumber },
      include: { items: true, shipments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    })

    if (order) {
      result.orderStatus = order.status
      result.paymentStatus = order.paymentStatus
      result.courierStatus = order.courierStatus
      result.trackingNumber = order.shipments?.[0]?.trackingNumber ?? result.trackingNumber
      result.estimatedDelivery = order.shipments?.[0]?.estimatedDeliveryDate
        ? new Date(order.shipments[0].estimatedDeliveryDate).toLocaleDateString()
        : result.estimatedDelivery
      result.reply = buildOrderStatusReply(order)
      result.memoryPatch = {
        orderNumber: order.orderNumber,
        orderStatus: order.status,
        paymentStatus: order.paymentStatus,
        courierStatus: order.courierStatus,
      }
    } else if (!result.reply) {
      result.reply = 'I could not find an order with that number. Could you please provide your order number again?'
    }
  }

  if (result.detectedIntent === 'product_recommendation' && (!result.recommendedProducts || result.recommendedProducts.length === 0)) {
    const topProducts = await prisma.product.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ stock: 'desc' }, { updatedAt: 'desc' }],
      take: 3,
      select: { name: true, retailPrice: true, stock: true },
    })
    result.recommendedProducts = topProducts.map((product) => ({
      name: product.name,
      reason: `Best seller with ${product.stock} in stock and price ${product.retailPrice}`,
    }))
    result.reply = buildProductRecommendationReply(result.recommendedProducts)
  }

  if (!result.reply) {
    result.reply = rawResponse.trim() || 'I am here to help. Please tell me how I can assist you with your order or product inquiry.'
  }

  if (!result.memoryPatch) {
    result.memoryPatch = {}
  }

  if (result.detectedIntent === 'human_handoff') {
    result.isEscalation = true
  }

  return result
}

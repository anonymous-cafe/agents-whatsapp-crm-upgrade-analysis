import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { sendTextMessage } from '@/lib/whatsapp/meta-api'
import { runSalesAssistant } from '@/lib/ai/sales-assistant'

export async function processBusinessAIMessage(options: {
  messageText: string
  senderPhone: string
  contactId: string
  userId: string
  conversationId: string
  contextMessageId?: string
  accessToken: string
  phoneNumberId: string
  isFirstInboundMessage?: boolean
}): Promise<boolean> {
  const {
    messageText,
    senderPhone,
    contactId,
    userId,
    conversationId,
    accessToken,
    phoneNumberId,
  } = options

  const profile = await prisma.profile.findUnique({
    where: { userId },
  })

  if (!profile || !profile.tenantId) {
    console.log('[AI Business] No tenant profile registered for user ID:', userId)
    return false
  }

  const tenantId = profile.tenantId

  const business = await prisma.businessProfile.findUnique({
    where: { userId },
  })

  let humanHandoverEnabled = true

  if (business) {
    const businessSettings = await prisma.businessAISettings.findUnique({
      where: { businessId: business.id },
    })
    if (!businessSettings || !businessSettings.aiEnabled) {
      console.log('[AI Business] AI automation is disabled or not set up.')
      return false
    }
    humanHandoverEnabled = businessSettings.humanHandoverEnabled ?? true
  }

  const recentMessages = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: 'desc' },
    take: 8,
  })

  recentMessages.reverse()

  try {
    const result = await runSalesAssistant({
      tenantId,
      userId,
      business: business
        ? {
            name: business.businessName || '',
            description: business.description || '',
            email: business.email || '',
            phone: business.phone || '',
            whatsappNumber: business.whatsappNumber || '',
            website: business.website || '',
            address: business.address || '',
            city: business.city || '',
            state: business.state || '',
            pincode: business.pincode || '',
          }
        : undefined,
      profile,
      conversationId,
      contactId,
      messageText,
      recentMessages: recentMessages.map((msg) => ({
        senderType: msg.senderType,
        contentText: msg.contentText || '',
      })),
    })

    if (result.confidenceScore < 0.5) {
      console.log('[AI Business] Confidence score too low. Skipping automated reply.')
      return false
    }

    if (result.isEscalation && humanHandoverEnabled) {
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { status: 'open' },
      })
    }

    const existingConversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { bookingState: true },
    })

    if (existingConversation) {
      const existingBookingState =
        typeof existingConversation.bookingState === 'object' && existingConversation.bookingState !== null
          ? existingConversation.bookingState
          : {}
      const nextBookingState = {
        ...(existingBookingState as Record<string, unknown>),
        ...(result.memoryPatch ?? {}),
      }
      await prisma.conversation.update({
        where: { id: conversationId },
        data: {
          bookingState: nextBookingState as Prisma.InputJsonValue,
          bookingStage: result.detectedIntent,
        },
      })
    }

    if (result.reply) {
      await sendTextMessage({
        accessToken,
        phoneNumberId,
        to: senderPhone,
        text: result.reply,
      })

      await prisma.message.create({
        data: {
          conversationId,
          senderType: 'bot',
          contentType: 'text',
          contentText: result.reply,
          status: 'sent',
        },
      })
    }

    if (business) {
      await prisma.businessAILog.create({
        data: {
          businessId: business.id,
          contactId,
          userMessage: messageText,
          aiResponse: result.reply,
          detectedIntent: result.detectedIntent,
          confidenceScore: result.confidenceScore,
        },
      })
    }

    return Boolean(result.reply)
  } catch (error) {
    console.error('[AI Business] Error executing automation:', error)
    return false
  }
}

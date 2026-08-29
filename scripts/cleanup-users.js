const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function cleanupExpiredUnverifiedUsers() {
  try {
    const now = new Date()
    const expiredUsers = await prisma.user.findMany({
      where: {
        isVerified: false,
        verificationTokenExpiry: { lt: now }
      },
      select: { id: true }
    })

    if (!expiredUsers || expiredUsers.length === 0) {
      console.log('[Cleanup Job] No expired unverified users found.')
      return
    }

    const ids = expiredUsers.map(u => u.id)

    // Delete dependent rows first to avoid FK constraint errors
    const tenantIds = (await prisma.tenant.findMany({
      where: { ownerUserId: { in: ids } },
      select: { id: true }
    })).map(t => t.id)

    if (tenantIds.length > 0) {
      await prisma.workspaceMember.deleteMany({
        where: {
          workspace: {
            tenantId: { in: tenantIds }
          }
        }
      })
    }

    await prisma.workspaceMember.deleteMany({ where: { userId: { in: ids } } })
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } })

    // Now delete the users (cascade will handle other relations)
    const deleted = await prisma.user.deleteMany({
      where: { id: { in: ids } }
    })

    if (deleted.count > 0) {
      console.log(`[Cleanup Job] Purged ${deleted.count} expired unverified users.`)
    }
  } catch (err) {
    console.error('[Cleanup Job] Error cleaning up expired unverified users:', err.message || err)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  cleanupExpiredUnverifiedUsers().then(() => process.exit())
}

module.exports = cleanupExpiredUnverifiedUsers

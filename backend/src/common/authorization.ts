import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

export async function hasAdminRole(
  client: PrismaService | Prisma.TransactionClient,
  userId: string,
): Promise<boolean> {
  const administrator = await client.userRole.findFirst({
    where: { userId, role: { code: 'ADMIN' } },
  })
  return Boolean(administrator)
}

export async function hasVerifierRole(
  client: PrismaService | Prisma.TransactionClient,
  userId: string,
): Promise<boolean> {
  const verifier = await client.userRole.findFirst({
    where: { userId, role: { code: { in: ['ADMIN', 'MODERATOR'] } } },
  })
  return Boolean(verifier)
}

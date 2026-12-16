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

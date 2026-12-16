import { BadRequestException, ConflictException } from '@nestjs/common'
import { Prisma } from '@prisma/client'

export function isPrismaKnownError(
  error: unknown,
  code: string,
): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
}

export function mapPrismaConstraintError(
  error: unknown,
  messages: { unique?: string; foreignKey?: string },
): never {
  if (messages.unique && isPrismaKnownError(error, 'P2002')) {
    throw new ConflictException(messages.unique)
  }
  if (messages.foreignKey && isPrismaKnownError(error, 'P2003')) {
    throw new BadRequestException(messages.foreignKey)
  }
  throw error
}

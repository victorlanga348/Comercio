import { IsEnum, IsUUID } from 'class-validator'
import { SupplierMembershipRole } from '@prisma/client'

export class AddMemberDto {
  @IsUUID()
  userId!: string

  @IsEnum(SupplierMembershipRole)
  role!: SupplierMembershipRole
}

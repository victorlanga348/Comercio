import { IsUUID } from 'class-validator'

export class AssignSupplierTypeDto {
  @IsUUID()
  supplierTypeId!: string
}

import { SupplierStatus } from '@prisma/client'
import { Type } from 'class-transformer'
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'

export class ListAdminSuppliersQueryDto {
  @IsOptional()
  @IsEnum(SupplierStatus)
  status?: SupplierStatus

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number
}

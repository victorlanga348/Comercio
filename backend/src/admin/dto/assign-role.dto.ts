import { IsIn } from 'class-validator'

export const MANAGEABLE_ROLE_CODES = ['ADMIN', 'MODERATOR'] as const
export type ManageableRoleCode = (typeof MANAGEABLE_ROLE_CODES)[number]

export class AssignRoleDto {
  @IsIn(MANAGEABLE_ROLE_CODES)
  roleCode!: ManageableRoleCode
}

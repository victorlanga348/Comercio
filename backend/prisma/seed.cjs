const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

const permissions = [
  ['supplier.members.read', 'Consultar membros de fornecedores'],
  ['supplier.members.manage', 'Gerir membros de fornecedores'],
  ['audit.read', 'Consultar registos de auditoria'],
]

const roles = [
  ['ADMIN', 'Administrador do directório'],
  ['MODERATOR', 'Moderador ou verificador'],
  ['SUPPLIER_MEMBER', 'Membro de fornecedor'],
]

async function main() {
  const permissionRecords = {}
  for (const [code, description] of permissions) {
    permissionRecords[code] = await prisma.permission.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    })
  }

  const roleRecords = {}
  for (const [code, description] of roles) {
    roleRecords[code] = await prisma.role.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    })
  }

  await prisma.rolePermission.createMany({
    data: [
      ...Object.values(permissionRecords).map((permission) => ({
        roleId: roleRecords.ADMIN.id,
        permissionId: permission.id,
      })),
      {
        roleId: roleRecords.MODERATOR.id,
        permissionId: permissionRecords['audit.read'].id,
      },
      {
        roleId: roleRecords.SUPPLIER_MEMBER.id,
        permissionId: permissionRecords['supplier.members.read'].id,
      },
    ],
    skipDuplicates: true,
  })

  console.log('Base de papéis e permissões criada/actualizada.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())

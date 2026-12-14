# Arranque de desenvolvimento

Estado: APPROVED para Sprint 0; comandos mantêm-se sujeitos à evolução da stack. Origem: stack React + Vite, NestJS, PostgreSQL, Prisma e Docker confirmada para execução.

Pré-requisitos: Node.js 24+, npm 11+, Docker e Git.

```powershell
Copy-Item backend/.env.example backend/.env
npm --prefix frontend install
npm --prefix backend install
docker compose up -d database
npm --prefix backend run prisma:generate
npm --prefix backend run start:dev
```

Em outro terminal:

```powershell
npm --prefix frontend run dev
```

Verificar `http://localhost:3000/api/health` e abrir o endereço Vite apresentado no terminal. O modelo de domínio e migrações serão preparados na Sprint 1; não executar migrações de negócio nesta sprint.

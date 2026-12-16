# Arranque de desenvolvimento

Estado: APPROVED para S0–S3 (sujeito à evolução das sprints). Origem: stack React + Vite, NestJS, PostgreSQL, Prisma e Docker Compose.

Pré-requisitos: Node.js 24+, npm 11+, Docker Desktop e Git.

1. Configurar variáveis locais sem versionar `.env`:
   - Copiar `.env.example` para `.env` na raiz (obrigatório para o Docker Compose, sem valores fallback).
   - Copiar `backend/.env.example` para `backend/.env` e ajustar `DATABASE_URL` e `CORS_ORIGIN`.

```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
npm --prefix frontend install
npm --prefix backend install
docker compose up -d database
npm --prefix backend run prisma:generate
npm --prefix backend exec prisma migrate deploy
npm --prefix backend run prisma:seed
npm --prefix backend run lint
npm --prefix backend test
npm --prefix backend run start:dev
```

Em outro terminal:

```powershell
npm --prefix frontend run dev
```

Para validar o arranque completo em contentor (`database` + `backend` com `npm ci` e healthcheck):

```powershell
docker compose up --build -d --wait
```

Verificar `http://localhost:<PORT>/api/health` (conforme `PORT` definido em `.env`) e abrir o endereço Vite apresentado no terminal. O `frontend` ainda exibe apenas a página de fundação S0 até à Sprint S7.

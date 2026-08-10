# Let Me Do It — Backend

[![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=fff)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=fff)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=fff)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-DC382D?logo=redis&logoColor=fff)](https://redis.io/)
[![Google Gemini](https://img.shields.io/badge/Gemini-8E75B2?logo=googlegemini&logoColor=fff)](https://ai.google.dev/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio&logoColor=fff)](https://socket.io/)
[![Zod](https://img.shields.io/badge/Zod-3E67B1?logo=zod&logoColor=fff)](https://zod.dev/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=fff)](https://www.docker.com/)
[![Status](https://img.shields.io/badge/status-em%20desenvolvimento-yellow)](/)

**Backend da plataforma Let Me Do It** — API REST + WebSocket que automatiza a correção de provas e gabaritos usando Inteligência Artificial. Consumido pelo frontend (SPA Vue 3) e responsável por autenticação, dados, filas assíncronas, geração de provas e pagamentos.

Todos os endpoints são expostos sob `/api`, exceto o health check (`/api/ping`).

---

## Funcionalidades

| Módulo | Descrição |
|---|---|
| 🔐 **Autenticação** | Cadastro e login por e-mail/senha ou **Google OAuth**, verificação de e-mail, recuperação de senha, perfil e avatar |
| 🏫 **Turmas** | CRUD de turmas vinculadas ao usuário (ownership) |
| ✅ **Provas / Gabaritos** | CRUD do gabarito mestre (questões, alternativas, respostas) por turma |
| 📸 **Submissões** | Upload de fotos das provas, **correção IA assíncrona**, exportação de relatório (CSV/Excel), analytics e reprocessamento individual ou em lote |
| 📄 **Geração de provas** | Gera o modelo de prova (folha de respostas) em **PDF, DOCX ou imagem** a partir do gabarito |
| 📊 **Dashboard** | Estatísticas consolidadas (turmas, provas, correções, atividade recente) |
| 💳 **Doações** | Doação pontual ou recorrente via **ASAAS** (PIX, cartão ou boleto) com webhook de confirmação |
| ⚡ **Tempo real** | Evento `submission:completed` via **Socket.IO** quando a correção termina |

---

## Tecnologias Utilizadas

- **Node.js & TypeScript** — runtime e linguagem (ESM, imports com extensão `.js`)
- **Express 5** — framework web da API REST
- **MongoDB & Mongoose** — banco NoSQL (turmas, provas, submissões, usuários)
- **Redis & BullMQ** — fila `process-submissions` para correção assíncrona em background
- **Google Gemini (`@google/genai`)** — OCR e correção das imagens dos gabaritos
- **Cloudinary** — armazenamento e transformação de imagens
- **Socket.IO** — atualização de status em tempo real para o frontend
- **TSyringe + reflect-metadata** — injeção de dependência
- **Zod** — validação rigorosa de entradas (body, params, query)
- **Resend** — envio de e-mails (verificação, recuperação de senha)
- **JWT & Bcrypt** — autenticação segura (access token 15min + refresh token 7d)
- **express-rate-limit + rate-limit-redis** — proteção contra abuso (200 req/15min por IP)
- **docx, exceljs, pdfkit, jimp, pdf-to-png-converter** — geração de provas e relatórios
- **Vitest** — testes unitários
- **Docker / Docker Compose** — orquestração local (app + MongoDB 7 + Redis 7)

---

## Arquitetura

- **Entrypoint** (`src/index.ts`): Express com CORS (origens via `FRONTEND_URL(S)`), `express.raw` no webhook do ASAAS, rate limit global, rotas sob `/api`, Socket.IO no mesmo servidor HTTP.
- **Modular**: cada módulo em `src/modules/<Nome>/` com camadas `routes` → `controller` → `service` → `repository` → `model` + `dto/`.
- **Injeção de dependência** com TSyringe: controllers `@injectable()`, services/repositories `@singleton()`, tudo com `@inject(...)` explícito; rotas resolvem o controller do container.
- **Middlewares** (`src/middlewares/`): `authMiddleware` (JWT via cookie ou `Authorization`), `validate` (Zod), `globalLimiter` (Redis) e `errorMiddleware` (lança `HttpException`).
- **Filas**: o worker `process-submissions` (concorrência 2) consome os jobs, chama o Gemini, calcula a nota e emite o evento `submission:completed` por Socket.IO ao usuário.
- **WebSocket**: autenticado via token no handshake; usuários entram na room `user:{userId}`.

### Fluxo de correção

```
 ┌───────────┐    ┌───────────┐    ┌───────────┐    ┌───────────┐
 │ FRONTEND  │───▶│   API     │───▶│   FILA    │───▶│  WORKER   │
 │ 1. Upload │    │ 2. Enq.   │    │ Redis/    │    │ 4. Envia  │
 │  das fotos│    │  job      │    │ BullMQ    │    │ ao Gemini │
 └───────────┘    └───────────┘    └───────────┘    └─────┬─────┘
       ▲                                                   │
       │                                                  ▼
 ┌─────┴─────┐    ┌───────────┐                   ┌───────────┐
 │ FRONTEND  │◀───│   API     │◀──────────────────│  GEMINI   │
 │ 6. Status │    │ 5. Salva  │   respostas/nota  │  AI (OCR  │
 │ tempo real│    │ resultado │                   │ +correção)│
 └───────────┘    └───────────┘                   └───────────┘
```

O upload é **assíncrono**: a imagem vai para a fila (Redis + BullMQ), é processada em background por um worker com o Google Gemini, o resultado é salvo no banco e o backend emite `submission:completed` via WebSocket para o usuário.

---

## Endpoints

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/ping` | — | Health check |
| POST | `/api/auth/signup` | — | Cadastro |
| POST | `/api/auth/signin` | — | Login |
| POST | `/api/auth/google` | — | Login com Google OAuth |
| POST | `/api/auth/refresh-token` | — | Renova o access token |
| POST | `/api/auth/signout` | ✅ | Logout |
| GET | `/api/auth/me` | ✅ | Perfil do usuário |
| PATCH | `/api/auth/profile` | ✅ | Atualiza nome |
| PATCH | `/api/auth/avatar` | ✅ | Atualiza avatar |
| DELETE | `/api/auth/delete-account` | ✅ | Exclui conta |
| GET | `/api/auth/verify-email/:token` | — | Verifica e-mail |
| POST | `/api/auth/forgot-password` | — | Envia reset de senha |
| POST | `/api/auth/reset-password/:token` | — | Define nova senha |
| GET/POST | `/api/classes` | ✅ | Lista / cria turmas |
| PUT/DELETE | `/api/classes/:id` | ✅ | Atualiza / exclui turma |
| POST | `/api/exams` | ✅ | Cria gabarito mestre |
| PUT/DELETE | `/api/exams/:examId` | ✅ | Atualiza / exclui gabarito |
| GET | `/api/exams/class/:classId` | ✅ | Gabaritos da turma |
| GET | `/api/exams/:examId/sheet/{pdf,docx,image}` | ✅ | Gera modelo de prova |
| GET | `/api/submissions/upload-signature` | ✅ | Assinatura do Cloudinary |
| POST | `/api/submissions` | ✅ | Cria submissões (fotos) |
| GET | `/api/submissions` | ✅ | Lista com filtro/paginação |
| GET | `/api/submissions/class/:classId` | ✅ | Submissões por turma |
| GET | `/api/submissions/:id/answers` | ✅ | Respostas do aluno |
| GET | `/api/submissions/:examId/export` | ✅ | Exporta relatório (CSV/Excel) |
| GET | `/api/submissions/:examId/analytics` | ✅ | Métricas da prova |
| POST | `/api/submissions/:id/reprocess` | ✅ | Reprocessa uma correção |
| POST | `/api/submissions/:examId/batch-reprocess` | ✅ | Reprocessa em lote |
| PUT/DELETE | `/api/submissions/:id` | ✅ | Edita / exclui submissão |
| GET | `/api/dashboard` | ✅ | Estatísticas do usuário |
| POST | `/api/payments/donations` | — | Cria doação (ASAAS) |
| GET | `/api/payments/donations/:id` | — | Consulta status da doação |
| POST | `/api/payments/webhook` | — | Webhook de confirmação ASAAS |

---

## Estrutura de pastas

```
src/
  index.ts                 # Bootstrap: Express + Socket.IO + workers
  routes/Router.ts         # Monta as rotas sob /api
  config/                  # container (DI), socket, jwt, redis, workers, multer, errorHandler
  middlewares/             # auth, validação (Zod), rate limit, erros
  modules/
    Users/                 # Auth, perfil, e-mails (Resend)
    Classes/               # CRUD de turmas
    Exams/                 # CRUD de gabaritos mestres
    Submission/            # Submissões + fila/worker (Gemini) + notas
    Sheet/                 # Geração de provas (PDF/DOCX/imagem)
    Dashboard/             # Estatísticas consolidadas
    Payment/               # Doações via ASAAS (providers, webhook)
  tests/                   # Testes Vitest espelhando os módulos
```

---

## Scripts

| Comando | Ação |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (`tsx watch`) |
| `npm run build` | Compila TypeScript (copia `src/assets` → `dist`) |
| `npm start` | Roda o build (`node dist/index.js`) |
| `npm test` | Executa toda a suíte Vitest |
| `npm run test:submissions` | Testes do módulo de submissões |
| `npm run test:exams` | Testes do módulo de provas |
| `npm run test:classes` | Testes do módulo de turmas |
| `npm run test:dashboard` | Testes do módulo de dashboard |
| `npm run test:users` | Testes do módulo de usuários |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` / `npm run lint:fix` | ESLint em `src/` |
| `docker compose up -d --build` | Sobe app + MongoDB 7 + Redis 7 |

---

## Como Rodar

1. **Configure as variáveis de ambiente** — copie `.env.example` para `.env` e preencha:

   | Variável | Descrição |
   |---|---|
   | `JWT_SECRET` / `JWT_REFRESH_SECRET` | Chaves dos tokens de acesso e refresh |
   | `MONGO_URL` | Conexão do MongoDB |
   | `REDIS_URL` | Conexão do Redis |
   | `GEMINI_API_KEY` | Chave da API Google Gemini |
   | `GOOGLE_CLIENT_ID` | Client ID do Google OAuth |
   | `RESEND_API_KEY` / `RESEND_FROM_EMAIL` | E-mails (verificação e recuperação de senha) |
   | `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | Armazenamento de imagens |
   | `FRONTEND_URL` / `FRONTEND_URLS` | Origem(s) permitidas em CORS/Socket |
   | `ASAAS_API_KEY` | Chave do ASAAS (sandbox por padrão) |
   | `ASAAS_BASE_URL` | URL do ASAAS (opcional) |
   | `ASAAS_WEBHOOK_AUTH_TOKEN` | Token do webhook (opcional) |

2. **Suba a aplicação e os serviços:**

   ```bash
   docker compose up -d --build
   ```

   Isso inicia três contêineres: `lmdi-app` (API, porta 3000), `lmdi-mongo` (MongoDB 7, porta 27017) e `lmdi-redis` (Redis 7, porta 6379).

3. **Em desenvolvimento** (sem Docker):

   ```bash
   npm install
   npm run dev
   ```

---

## Autor

Desenvolvido por **Gabriel Luz** como projeto de estudo e aplicação prática para a disciplina de Projeto Integrador.

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0A66C2?logo=linkedin&logoColor=fff)](www.linkedin.com/in/gabrielmluz)
[![GitHub](https://img.shields.io/badge/GitHub-181717?logo=github&logoColor=fff)](https://github.com/gabrii3lmao)

---

> ⚠️ **Nota:** Este backend é mantido em repositório privado para preservar chaves de API e configurações de infraestrutura.

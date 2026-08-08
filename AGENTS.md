# LetMeDoIt Backend

## Commands
```bash
npm run dev         # tsx watch src/index.ts
npm run build       # tsc (also copies src/assets -> dist/)
npm start           # node dist/index.js
npm test            # vitest (all .spec.ts under src/tests/), config in ./vitest.config.ts
npm run test:submissions  # vitest src/tests/Submissions/
npm run test:exams        # vitest src/tests/Exams/
npm run test:classes      # vitest src/tests/Classes/
npm run test:dashboard    # vitest src/tests/Dashboard/
npm run test:users        # vitest src/tests/Users/
npm run typecheck         # tsc --noEmit
npm run lint              # eslint src/
npm run lint:fix          # eslint src/ --fix
docker compose up -d --build  # runs app + MongoDB 7 + Redis 7
```

## Imports
TS files use **`.js` extensions** in relative imports (required by `nodenext` + `verbatimModuleSyntax`):
```ts
import { X } from "./Foo.service.js";
import authMiddleware from "../../middlewares/authMiddleware.js";
```

## Architecture
- **Entrypoint:** `src/index.ts` — Express app on `PORT` (default 3000). Routes are mounted under `/api` via `src/routes/Router.ts`. Imports `"reflect-metadata"` first.
- **Modules under `src/modules/` each with:** `[Name].routes.ts`, `.controller.ts`, `.service.ts`, `.repository.ts`, `.model.ts`, `dto/`.
- **DI via TSyringe** (`tsyringe` + `reflect-metadata`):
  - Container lives in `src/config/container.ts` (registers value tokens from `src/config/di.tokens.ts`, e.g. `SUBMISSION_QUEUE`, `OAUTH2_CLIENT`).
  - Repositories and services use `@singleton()`; controllers use `@injectable()`. Every constructor param is annotated with explicit `@inject(...)` — we intentionally **do not** rely on `emitDecoratorMetadata` because the dev runner (`tsx`/esbuild) and `vitest` don't support it.
  - Routes resolve controllers from the container, e.g. `const userController = container.resolve(UserController);` — no manual `new` wiring in routes.
- **Dependencies cross modules** — e.g., `ExamService` injects `ClassRepository`, `SubmissionRepository`, `SubmissionService`.
- External clients (BullMQ queue, Google `OAuth2Client`) are registered as value tokens in `container.ts` and injected into services. Redis connections, Resend, and the queue worker keep module-level singletons.

## Key Middleware (all in `src/middlewares/`)
- `authMiddleware` — reads JWT from `req.cookies.token` or `Authorization: Bearer <token>`. Sets `req.user.id`.
- `validate(schema, target?)` — Zod-based; `target` is `"body"` (default), `"params"`, or `"query"`.
- `globalLimiter` — 200 req / 15 min per IP using Redis store. Applied in `src/index.ts` before all routes.
- `errorMiddleware` — catches `HttpException` (from `src/config/errorHandler.ts`) or generic `Error`. Used via `next(error)`.

## Error Handling
Throw `HttpException` from services (never `res.status`). Controllers catch and call `next(error)`.

## WebSocket
- `src/config/socket.ts` — Socket.IO server attached to the HTTP server in `src/index.ts`.
- Auth via JWT in `socket.handshake.auth.token`. Users join room `user:{userId}`.
- `Submission.queue.ts` emits `submission:completed` to `user:{userId}` on success or final error.
- Client connects with `io("url", { auth: { token } })` and listens for `submission:completed`.

## Workers (auto-started on boot)
`src/config/workers.ts` is imported in `src/index.ts` and side-effect-imports:
- `Submission.queue.ts` — defines `process-submissions` queue + worker (concurrency 2). Processes images via Gemini AI. Emits WebSocket events on completion.
- Redis connections: Submission queue creates its own connection.

## Auth / Tokens
- `generateToken()` in `src/config/jwtService.ts` returns `{ accessToken, refreshToken }`.
- Access token: 15m expiry, `JWT_SECRET`. Refresh token: 7d expiry, `JWT_REFRESH_SECRET`.
- Login sets refresh token in `httpOnly` cookie named `refreshToken`. Signup does **not** set cookies (only returns user).

## Known Quirks
- `multer-storage-cloudinary` import has `// @ts-ignore` due to missing types.
- `.env` needs `JWT_REFRESH_SECRET` but it is absent from `.env.example`.
- `postbuild` copies `src/assets/` to `dist/` (failure is silently ignored with `|| :`).
- Test files live in `src/tests/[Module_Name]/` mirroring `src/modules/`.

## Module Routes (under `/api`)
| Prefix | Auth | File |
|---|---|---|
| `/auth` | Partial | `Users/User.routes.ts` |
| `/exams` | All routes | `Exams/Exam.routes.ts` |
| `/submissions` | All routes | `Submission/Submission.routes.ts` |
| `/classes` | Per-route | `Classes/Class.routes.ts` |

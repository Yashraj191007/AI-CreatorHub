# AI CreatorHub

AI CreatorHub is a full-stack, AI-powered content management platform designed for modern creators. It enables users to generate, manage, and optimize their content seamlessly using Google's advanced Gemini AI. The platform features robust authentication, an administrative dashboard, secure AI interactions, and comprehensive testing infrastructure.

---

## 🌟 Features

- **LLM API Integration**: Integrates the Google Gemini API (`@google/genai` SDK) for all AI generation tasks. Calls `ai.models.generateContent()` and `ai.models.generateContentStream()` with structured prompts, function declarations, and response schemas.
- **Function Calling / Tool Use**: Implements `FunctionDeclaration[]` in `server/services/geminiTools.ts` for 4 tools (`getUserContentStats`, `searchUserContent`, `getRecentContent`, `getContentById`). `runAssistantToolChat()` passes `tools: [{ functionDeclarations }]` to Gemini, reads `response.functionCalls`, executes via `executeToolCall()`, and feeds results back for final synthesis.
- **Structured Outputs**: The Multi-Step Agent planner uses the official Gemini structured output API — `config: { responseMimeType: 'application/json', responseSchema: PLANNER_OUTPUT_SCHEMA }` — enforcing a typed JSON schema (`targetAudience`, `keyAngles`, `suggestedSections`, `retrievalKeywords`) at the API level, not just via prompt instructions. Implemented in `server/services/multiStepAgentService.ts`.
- **RAG — Embeddings & Vector Retrieval**: `server/services/ragService.ts` implements a full RAG pipeline: text chunking (`chunkText`), vector embedding via `text-embedding-004` (`generateEmbedding`), MongoDB storage of embedding vectors (`KnowledgeDoc` model), cosine similarity ranking (`cosineSimilarity`), top-K retrieval (`retrieveRelevantChunks`), and Gemini augmented generation grounded on retrieved context (`generateRAGAugmentedResponse`). Routes: `POST /api/ai/rag/index` and `POST /api/ai/rag`.
- **Multi-Step Agent**: `server/services/multiStepAgentService.ts` implements a 4-stage orchestrated pipeline via the `AgentOrchestrator` class: Stage 1 (Planner — structured JSON strategy), Stage 2 (Retriever — RAG vector lookup using planner keywords), Stage 3 (Generator — multi-section draft using plan + context), Stage 4 (Refiner — prompt defense, readability scoring, hashtag extraction). Route: `POST /api/ai/multi-step-agent`.
- **Streaming Responses**: `generateContentStream()` in `server/services/geminiService.ts` uses `ai.models.generateContentStream()` with an async iterator to yield token chunks progressively. `handleStreamContent()` (`POST /api/ai/stream`) configures Express SSE headers (`Content-Type: text/event-stream`) and writes `data: { chunk }` events incrementally to the HTTP response.
- **Token & Cost Monitoring**: `server/utils/costMonitor.ts` captures Gemini `usageMetadata` (`promptTokenCount`, `candidatesTokenCount`) when available, with a character-ratio fallback. Computes `estimatedCostUSD` per model pricing. Every AI request persists `promptTokens`, `candidateTokens`, `totalTokens`, and `estimatedCostUSD` to `AIRequest` (MongoDB). Aggregate statistics available at `GET /api/ai/usage-stats`.
- **LLM Evaluation Suite**: `server/evals/evalDataset.ts` contains a structured benchmark dataset across 5 categories (`security_injection`, `caption_constraints`, `multi_step_agent`, `rag_relevance`, `json_schema`). `server/evals/evalRunner.ts` executes test cases against live application pipeline components and produces per-category and overall score reports. Run tests via the explicit command `npm run eval`.
- **AI Content Generation**: Leverages Google Gemini API for caption generation, content drafting, rewriting, summarization, and hashtag extraction.
- **Input Sanitization & Prompt Injection Defense**: Features a layered defense strategy. `inputSanitization.ts` middleware recursively scrubs dangerous HTML/scripts from untrusted JSON request bodies before they reach controllers. Separately, `promptDefense.ts` provides AI-specific protection by detecting jailbreak patterns and structurally sandboxing user input within `<user_content>` delimiters.
- **Prompt Engineering**: Centralized in `server/utils/promptTemplates.ts`. Reusable prompt template functions (e.g., `getPlannerPromptTemplate`) clearly separate intended AI instructions from the defense layer.
- **Secure Authentication & OAuth 2.0**: End-to-end JWT authentication with `bcryptjs` password hashing, Google OAuth 2.0 social login (`oauthService.ts`, `oauthController.ts`) with signed `state`, `HttpOnly` CSRF cookie, and single-use Redis/in-memory exchange codes, plus fail-closed `JWT_SECRET` enforcement in production (`server/utils/jwtConfig.ts`).
- **Dual-Database Architecture**: MongoDB/Mongoose for users, content, media, AI request logs, and RAG embeddings; PostgreSQL/Prisma 7 (`@prisma/adapter-pg`) for relational billing (`Plan`, `PlanFeature`, `Subscription`, `Payment`), including `$transaction` and `$queryRaw` SQL `JOIN` history queries.
- **Redis Caching & Distributed Locking**: `redis` client supporting `redis://` and TLS `rediss://` (Upstash), caching billing plans, storing OAuth nonces/exchange codes, and coordinating `node-cron` cleanup jobs.
- **Real-Time WebSockets**: JWT-authenticated Socket.IO notifications (`websocketService.ts`) for AI generation completion events.
- **Role-Based Access Control (RBAC)**: Distinct permissions for standard users and administrators, including a secure Admin portal.
- **Content Management**: Create, read, update, and delete (CRUD) operations for creative content with seamless MongoDB integration.
- **Responsive UI**: A modern, mobile-friendly interface built with React, Tailwind CSS, and Framer Motion.
- **Comprehensive Testing**: Automated unit, API, and LLM evaluation suite (**259 tests across 34 files**) using Vitest, Supertest, and `MongoMemoryServer`.

---

## 🛠️ Technology Stack

**Frontend**
- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- Framer Motion
- React Router DOM
- Axios

**Backend**
- Node.js
- Express.js & TypeScript
- MongoDB & Mongoose
- PostgreSQL & Prisma 7 (`@prisma/adapter-pg`)
- Redis (`redis` v6) & `node-cron`
- Socket.IO
- Google Gemini API (`@google/genai`)
- JWT, `bcryptjs` & Google OAuth 2.0 (`google-auth-library`)
- Zod (Input Validation)
- Helmet & Express Rate Limit (Security)

**Testing**
- Vitest
- Supertest
- MongoDB Memory Server

---

## 📐 Architecture Overview

The application uses a full-stack TypeScript architecture with a client-side React SPA and dual databases:
- **Frontend**: A client-side React 19 SPA built with Vite (not SSR). It handles routing, `localStorage` JWT session state, Socket.IO notifications, and API calls via Axios.
- **Backend**: An Express.js REST API providing endpoints for authentication/OAuth, content management, media uploads, billing, admin, and AI processing.
- **Databases & Cache**: MongoDB/Mongoose stores users, content, media metadata, AI request logs, and RAG vectors; PostgreSQL/Prisma stores relational billing models; Redis handles plan caching, OAuth single-use codes/nonces, and distributed cron locks.
- **AI Layer**: Integrates with the Google Gemini API (default `gemini-3.6-flash` configurable via `GEMINI_MODEL`, and `text-embedding-004` via `GEMINI_EMBEDDING_MODEL`) mediated by prompt-defense sanitization (`promptDefense.ts`).

### Known Limitations
- **Client-Side Rendering (SPA):** No Server-Side Rendering (SSR) is implemented.
- **Simulated Billing:** `subscribeToPlan` records subscriptions and `Payment` rows in PostgreSQL via Prisma `$transaction`, without a live Stripe/Razorpay/PayPal payment gateway.
- **Internal LLM Evals Only:** `npm run eval` evaluates internal pipeline behavior; no cross-provider benchmarks (e.g., Gemini vs. OpenAI/Anthropic) are included.
- **Google OAuth Credentials:** Live Google login requires `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` in `.env` (mocked in automated tests).

---

## 📁 Project Structure

```text
ai-creatorhub/
├── src/                 # Frontend React application
│   ├── components/      # Reusable UI components (incl. AuthenticatedImage.tsx)
│   ├── context/         # React Context (Auth)
│   ├── pages/           # Route views (Dashboard, AI Assistant, etc.)
│   └── services/        # API client configuration
├── server/              # Backend Express application
│   ├── controllers/     # Route business logic
│   ├── middleware/      # Auth, security, and error handlers
│   ├── models/          # Mongoose database schemas
│   ├── routes/          # API route definitions
│   ├── services/        # External services (Gemini AI tools)
│   ├── tests/           # Unit and API integration tests
│   ├── utils/           # Helper functions (jwtConfig.ts, geminiConfig.ts, Prompt Defense)
│   └── validators/      # Zod validation schemas
├── prisma/              # PostgreSQL Prisma schema, seed, and migrations
│   ├── migrations/      # SQL migration history
│   ├── schema.prisma    # Billing/subscription relational schema
│   └── seed.ts          # Plan seeding script
├── uploads/             # Media upload directory
├── server.ts            # Backend application entry point
├── package.json         # Project dependencies & scripts
└── .env                 # Environment configuration (ignored in Git)
```

---

## ⚙️ Environment Variables & Secrets Management

Secrets and sensitive API credentials are strictly excluded from version control via `.gitignore` (`.env*`, `!.env.example`).
Create a `.env` file in the root directory based on `.env.example`:

```env
# Application Server Port
PORT=5000

# Application Base URL
APP_URL=http://localhost:5000

# MongoDB Connection String (Mongoose document store)
MONGODB_URI=mongodb://localhost:27017/ai-creatorhub

# PostgreSQL / Prisma Relational Database URL
DATABASE_URL=postgresql://user:password@localhost:5432/aicreatorhub_db

# Authentication Security (JWT Token Signing Secret)
JWT_SECRET=your_jwt_secret_key_here

# JWT Expiration Period
JWT_EXPIRES_IN=7d

# Google Gemini AI Service API Key
GEMINI_API_KEY=your_gemini_api_key_here
```

### Security & Secrets Guarantees:
- `.env` files are ignored in Git (`.gitignore` line 7: `.env*`).
- `.env.example` provides the safe key blueprint with no real secrets.
- Secrets are accessed securely in backend modules via `process.env.*` (e.g. `authMiddleware.ts`, `geminiService.ts`, `db.ts`, `prisma.ts`).

---

## 🚀 Local Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Yashraj191007/AI-CreatorHub.git
   cd AI-CreatorHub
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up your environment variables:**
   - Copy `.env.example` to `.env` and fill in local credentials.

---

## 💻 Development Commands

Start the full-stack development server (Frontend and Backend concurrently):

```bash
npm run dev
```

---

## 🧪 Testing

We use Vitest, Supertest, and `MongoMemoryServer` for our automated testing suite (**34 test files, 259 tests**).
- MongoDB model and API integration tests run against an in-memory `MongoMemoryServer` instance.
- External services (Google Gemini SDK, Google OAuth token/userinfo endpoints, Redis in unit tests, and Prisma in `server/tests/api/billing.test.ts`) are mocked, so `npm test` runs offline without live external credentials.

**Run the complete test suite (Unit, API & Eval):**
```bash
npm test
```

**Run TypeScript typecheck and production build:**
```bash
npm run lint
npm run build
```

---

## 🛡️ Security & Architecture Notes

- **Prompt Injection Defense**: All AI prompts pass through a strict sanitization layer (`server/utils/promptDefense.ts`) to prevent system instruction overrides.
- **Authentication**: Passwords are one-way hashed using `bcryptjs` before storage. Sessions are managed via Bearer JSON Web Tokens (stored in `localStorage` on the frontend).
- **Rate Limiting**: Applied to sensitive routes (Auth, AI Generation) to prevent brute force and DoS attacks.
- **Data Validation**: Request bodies are strictly validated against `Zod` schemas before hitting the controllers.

---

## 🌿 Git Workflow

AI-CreatorHub follows a structured feature-branch Git workflow:

1. **Branch Naming Standard**:
   - `main`: Production-ready, stable codebase.
   - `feature/<feature-name>`: Isolated feature development (e.g., `feature/testing-setup`, `feature/postgresql-prisma`, `feature/js-runtime-concepts`).

2. **Development & Commit Standard**:
   - Features are developed and committed on their respective feature branches.
   - Prefix commits with conventional descriptors: `feat:`, `fix:`, `test:`, `docs:`.
   - Examples in Git history:
     - `feat: Add comprehensive unit and API integration test suite using Vitest and Supertest`
     - `feat: Add PostgreSQL, Prisma, billing system`
     - `feat: implement JavaScript hoisting and event loop concepts`

3. **Testing Before Merge**:
   - Before merging a feature branch, the automated test suite is executed using:
     ```bash
     npx vitest run
     ```
   - The suite includes unit and API integration tests using Vitest and Supertest.
   - Changes are merged only after verifying that the relevant tests pass.

4. **Pull Request & Merge Flow**:
   - Create feature branch → Implement changes → Run automated tests → Push branch to GitHub → Open PR targeting `main` → Review changes → Merge PR.
   - Formal PR merges are preserved in repository history, including:
     - **PR #1**: `Merge pull request #1 from Yashraj191007/feature/testing-setup`
     - **PR #2**: `Merge pull request #2 from Yashraj191007/feature/postgresql-prisma`
     - **PR #3**: `Merge pull request #3 from Yashraj191007/feature/js-runtime-concepts`
     - **PR #8**: `Merge pull request #8 from Yashraj191007/feature/project-documentation`

This workflow keeps `main` stable while providing traceable feature development, automated verification, code review, and documented integration history.
---

**Author**: Yashraj Jagtap


# AI CreatorHub Test Environment Setup

This project uses **Vitest**, **Supertest**, and **MongoDB Memory Server** for running unit, API integration, and LLM evaluation tests (**34 test files, 259 tests**).

## How Tests Isolate Databases & External Services

- **MongoDB (`MongoMemoryServer`):** Model tests (`userModel.test.ts`, `adminSeed.test.ts`, `dbStartup.test.ts`) and API integration tests (`auth.test.ts`, `profile.test.ts`, `oauth.test.ts`, `content.test.ts`, `media.test.ts`, `admin.test.ts`, `security.test.ts`) connect to an embedded in-memory MongoDB instance via `server/tests/setup.ts`.
- **PostgreSQL / Prisma (Mocked in `billing.test.ts`):** `server/tests/api/billing.test.ts` mocks `server/config/prisma.js` with `vi.mock(...)`. These tests verify controller routing, validation, and service orchestration logic, **not** live PostgreSQL constraint enforcement or real SQL `JOIN` execution.
- **External APIs & Services:** Google Gemini (`@google/genai`), Google OAuth endpoints (`axios` / `google-auth-library`), and Redis (`redisUpstash.test.ts`, `redisCronWebsocket.test.ts`) are mocked in tests so `npm test` runs deterministically without external credentials.

## Optional Live PostgreSQL Setup (for Manual / Schema Verification)

If you want to push schemas or seed a real PostgreSQL instance manually:

### 1. Which PostgreSQL database is required?
You must have a PostgreSQL database available for tests. 
The easiest way is to use the local Prisma Development database provided via the Prisma CLI (`npx prisma dev`), which spins up a lightweight PostgreSQL instance automatically.

### 2. Which environment variable points to it?
The test suite respects the `DATABASE_URL_TEST` environment variable. 
If `DATABASE_URL_TEST` is not provided, it falls back to `DATABASE_URL`.
If neither is set, it defaults to: `postgres://postgres:postgres@localhost:51214/template1` (which is the default URL for the Prisma local development server).

You can define this in your `.env.test` or export it before running the tests:
```bash
export DATABASE_URL_TEST="postgres://user:password@localhost:5432/test_db"
```
*(Never use production database credentials for testing!)*

### 3. How to initialize/migrate the test database
Make sure your test database is running, then apply the schema using:
```bash
npx prisma db push
```
*(If you are using a custom `DATABASE_URL_TEST`, run: `DATABASE_URL=$DATABASE_URL_TEST npx prisma db push`)*

### 4. How to seed required Plan/PlanFeature data (for manual live DB testing)
Note: Automated `npm test` runs `billing.test.ts` with a mocked Prisma client, so live PostgreSQL seeding is **not** required for `npm test`. If you are testing billing endpoints manually against a live PostgreSQL instance, seed `Plan` and `PlanFeature` records first:
Run:
```bash
npx prisma db seed
```
*(This executes `npx tsx prisma/seed.ts` as defined in `prisma.config.ts`)*

### 5. How to run the tests
Once the database is running, pushed, and seeded, you can run the entire test suite using:
```bash
npm test
```
To run tests in watch mode during development:
```bash
npm run test:watch
```

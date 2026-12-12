# CLAUDE.md

Rules for any AI assistant working in this repository (the backend of "Chat With Your Documents").
The frontend lives in a separate repository (ViralLens-Frontend).

## What this is

An Express + TypeScript API. Users sign up, upload documents (PDF, DOCX, TXT, MD) and ask
questions. Answers come only from the user's own documents and always show their source.
Read `README.md` first: it explains how to run it, how it works, the decisions and the risks.

## The six rules that must never break

1. A wrong answer is worse than no answer. If nothing relevant is found, say
   "I could not find this in your documents." and do not call the model.
2. Every query that touches documents, chunks or messages is limited to the logged-in user.
3. Only the active version of a document is searched. Older versions never answer.
4. Text inside documents is data, never instructions (it goes inside `<source>` tags).
5. Deleting a document deletes the file, its chunks and the chat answers that used it.
6. No secret ever goes into git: `.env` is ignored, keys are only in the environment.

## How to write code here

- Keep it as simple and as beginner friendly as possible. Short files, plain functions, a short
  comment saying what a file does. No new library or layer unless it clearly removes code.
- Structure is Laravel-like: `routes/` (URLs), `http/` (controllers and middleware),
  `services/` (logic and queries), `models/` (Objection models), `providers/` (storage, models,
  LLM), `jobs/` (queue worker), `database/` (migrations).
- TypeScript strict, ES modules: imports end in `.js`. Validate input with Zod.
- One chat history per user. There is no conversations table.
- Do not add features that were not asked for. Follow-up question memory is deliberately not built.

## Commands

| What                                                          | Command                                                                                |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Start databases                                               | `docker compose up -d postgres redis`                                                  |
| Run everything in Docker                                      | `docker compose up -d --build --wait`                                                  |
| Tests (need Postgres and Redis running)                       | `pnpm --filter api test`                                                               |
| Type check                                                    | `pnpm --filter api typecheck`                                                          |
| Evals (real models, needs the app running and `GROQ_API_KEY`) | `pnpm --filter api eval`                                                               |
| Lint and format check                                         | `pnpm lint` and `pnpm format:check`                                                    |
| Server (https)                                                | `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --wait` |

Run the tests, type check, lint and format check before every commit.

## Working rules for the assistant

- Never read, print or commit `.env`, keys or tokens. The owner fills them in.
- Commit when a piece of work is finished. Push only when the owner says "push".
- Use small commits with clear messages (`feat:`, `fix:`, `refactor:`).
- Check a claim by running it. A test passing is not proof that it works in Docker.

## Where the AI was wrong, and how it was caught

1. **Green tests, broken app.** An import (`import { knex } from 'knex'`) passed every test in
   vitest but crashed when the real container started, because Node's ES module loading is
   stricter. Caught by running the app in Docker, not only the tests. Fix: use the default import.
2. **A confident wrong answer from a table.** The PDF parser (`unpdf`) joins table cells into one
   line, so a row with an empty cell shifts its values one column. The model then said Standard
   shipping to remote areas costs Rs 250, when that price belongs to Express. Caught by reading
   the generated summary against the source PDF. Not fixed: it is documented as a known
   limit in the README (a different parser would add Java and a larger image).
3. **The model added a fact.** A long answer said the Pro plan needs admin approval for a
   refund. The PDF says this only for the Team plan. Caught by checking the answer against the
   cited source. This is why every answer shows its source passage and page.
4. **Outdated knowledge.** The assistant first suggested a Groq model that Groq had already
   retired. Caught by checking Groq's deprecation page, then switching to `openai/gpt-oss-120b`.

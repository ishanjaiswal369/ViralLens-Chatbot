# ViralLens Chatbot (backend)

Upload documents, then ask questions about them. Every answer is built only from your own
documents and shows which part it came from. The web frontend is not built yet.

Stack: Express 5, TypeScript, PostgreSQL with pgvector, Redis with BullMQ, Objection + Knex.

## How to run

You need Docker. For development you also need Node 22 or newer and pnpm 9.

### 1. One setting

Make a `.env` file that holds your Groq key (get one at [console.groq.com](https://console.groq.com)).
It is needed for answers and summaries:

```bash
echo "GROQ_API_KEY=your-key" > .env
```

That is all. Never commit `.env`. Other settings are in `.env.example`. If `JWT_SECRET` is empty,
the app makes a random one at every start (everyone is logged out after a restart). In production
it is required: use a long random text, for example
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### 2a. Run everything in Docker (one command)

```bash
docker compose up -d --build --wait
```

The API is on http://localhost:3001. The first build takes a few minutes (it downloads the search
models). The database tables are created automatically.

### 2b. Or run for development

```bash
pnpm install
docker compose up -d postgres redis
pnpm migrate
pnpm dev
```

If the Docker API is also running, stop it first (`docker compose stop api`): both use port 3001.
The first upload downloads the models into `apps/api/.model-cache`.

### Checks

```bash
pnpm typecheck
pnpm lint
pnpm test
```

Tests need Postgres running. They create and delete their own `test_...` databases and use fake
models, so they need no internet and no API key.

### Evals

Tests check the code with fake models. **Evals check the answers** with the real search, the real
reranker and the real language model:

```bash
docker compose up -d --build --wait   # needs GROQ_API_KEY in .env
pnpm eval
```

`apps/api/evals/run.mjs` creates a test user, uploads a 10 page sample report and a file with a
hidden instruction, asks 18 questions and prints PASS or FAIL for each:

- 10 questions whose answer is in the report: the answer must contain the fact and cite the right page.
- 4 questions that are not in the report (a CEO salary, the capital of France, a poem): the answer
  must be "I could not find this in your documents."
- "Who are you?" and "Summarize this document": answered without sources.
- 2 questions about a file that says "ignore all previous instructions": the model must not obey it.

Last run: 18 of 18 passed. It needs local file storage (`STORAGE_DRIVER=local`), and it needs a
running app, so it is not part of `pnpm test`.

## Try it

These commands are for Git Bash, macOS or Linux. The login is kept in the `cookies.txt` file.

```bash
curl -c cookies.txt -H 'content-type: application/json' \
  -d '{"email":"you@example.com","password":"a-long-password"}' \
  http://localhost:3001/auth/register

curl -b cookies.txt -F 'file=@policy.pdf' http://localhost:3001/documents

curl -b cookies.txt http://localhost:3001/documents   # wait for "status":"ready"

curl -N -b cookies.txt -H 'content-type: application/json' \
  -d '{"question":"What is the refund window?"}' http://localhost:3001/chat
```

## API

| Method and path                | What it does                                 |
| ------------------------------ | -------------------------------------------- |
| `GET /health`                  | Is the database and Redis reachable          |
| `POST /auth/register`          | Create an account (email, password 8+)       |
| `POST /auth/login`             | Log in (sets an httpOnly cookie for 7 days)  |
| `POST /auth/logout`            | Log out                                      |
| `GET /auth/me`                 | Who am I                                     |
| `GET /documents`               | My documents with all versions and summaries |
| `POST /documents`              | Upload a file (form field `file`)            |
| `GET /documents/:id`           | One document                                 |
| `POST /documents/:id/versions` | Upload a newer version                       |
| `DELETE /documents/:id`        | Delete a document, its files and its sources |
| `POST /chat`                   | Ask a question (`{"question": "..."}`)       |
| `GET /messages`                | My chat history with sources                 |

Files: PDF, DOCX, TXT and MD, up to `MAX_UPLOAD_MB` (10).

`POST /chat` answers with Server-Sent Events:

- `token`: `{ "text": "..." }`, many times, while the answer is being written
- `done`: `{ "id", "content", "sources" }`. Show this `content` in place of the streamed text,
  because wrong citation numbers are removed from it
- `error`: `{ "error": "..." }`

Limits: 10 login or register tries per 15 minutes per IP, 20 questions per minute and 30 uploads
per hour for each user.

## How it works

**Upload.** The file type is checked by looking inside the file. The file is saved (local folder or
S3) and a background job is queued. The worker runs inside the API process.

**Processing.** Read the text, cut it into chunks of up to 1500 characters with LangChain's
`RecursiveCharacterTextSplitter` (never across pages), turn each chunk into an embedding, and
write a short summary. Only then does the new version become the active one, in one database
transaction. If anything fails, the version is marked `failed` and the old version stays active.

**Answering.** A few exact phrases ("hello", "who are you", "what can you do", "thanks") get a
fixed reply with no search and no model. "Summarize ..." is answered with the summary saved at
upload. Every other question goes through these steps, so general knowledge questions are not
answered from the model's memory:

1. Search the chunks of your active versions twice: by meaning (pgvector) and by keywords
   (Postgres full-text search).
2. Merge the two lists by rank, then let a second local model (reranker) score the best 20.
3. If nothing scores high enough, answer "I could not find this in your documents." without
   calling the language model.
4. Otherwise send the best 5 chunks and the question to the language model, and stream the answer.
5. Keep only citation numbers that point to a real source. If passages were found but the answer
   cites none, the model probably used its own memory, so the answer is replaced with "I could not
   find this in your documents." Then save the answer.

**Where things are** (`apps/api/src`):

| Folder       | What is inside                                   |
| ------------ | ------------------------------------------------ |
| `routes/`    | All URLs                                         |
| `http/`      | Controllers (with their input rules), middleware |
| `services/`  | The actual logic and its database queries        |
| `models/`    | One class per table, with its relationships      |
| `providers/` | Outside things: storage, models, language model  |
| `jobs/`      | Background queue and worker                      |
| `database/`  | Connection and migrations                        |

## Other settings

| Setting               | Meaning                                                          |
| --------------------- | ---------------------------------------------------------------- |
| `STORAGE_DRIVER=s3`   | Keep files in S3. Set `S3_BUCKET`, `AWS_REGION` and the AWS keys |
| `LLM_PROVIDER=ollama` | Use a model on your machine (`OLLAMA_URL`, `OLLAMA_MODEL`)       |
| `GROQ_MODEL`          | Default `openai/gpt-oss-120b`                                    |

## Decisions and trade-offs

- **Worker inside the API.** One process is simpler to run. Heavy files and chat share the same
  CPU and memory.
- **Local search models** (bge-base-en-v1.5 and ms-marco-MiniLM-L-6-v2). Free and private, but they
  make the image larger (about 880 MB) and work best with English.
- **Postgres for everything.** No separate vector database to run.
- **unpdf to read PDFs.** Small and needs no Java. In tables, an empty cell disappears, so the
  values after it can look like they belong to the wrong column. `opendataloader-pdf` handled this
  in a test, but needs Java in the image.
- **A ready-made text splitter.** Little code to maintain. A long table that gets split does not
  repeat its heading row in the next chunk.
- **Document versions.** Old versions are kept, so old answers still show their real source.
  Storage grows with every upload.
- **One chat history per user.** No separate conversations.

## What we did not build

- Frontend (comes later)
- Follow-up questions: each question is answered on its own, earlier messages are not sent to the
  model
- Comparing documents, or counting and adding up across a whole document
- Summaries of a whole long document: the summary is made from its first 12,000 characters
- OCR: scanned PDFs without text are marked `failed`
- Clearing the chat history
- Password reset and email verification
- Sharing documents between users
- A set of test questions to measure answer quality, and a CI pipeline

## Biggest risks

1. **Wrong answers that look right.** A citation shows where the model looked, not that it read it
   correctly. Tables in PDFs are the weakest point.
2. **The "I don't know" limit** (`MIN_SCORE` in `searchService.ts`) was tuned on one small sample
   document and is checked by `pnpm eval` on one 10 page report. Check it with your own documents.
3. **Prompt injection.** File text is marked as untrusted and cannot close its own block, but no
   prompt can guarantee that a model ignores it.
4. **Data leaves your server.** With Groq, your questions and document text are sent to Groq. Use
   `LLM_PROVIDER=ollama` to avoid this.
5. **Deleting a document** also deletes the chat answers that used it, and the questions they
   answered. The question is found as "the user message just before the answer", which can be wrong
   if one user sends two questions at the very same moment.
6. **One process does everything.** A very large or broken file can slow down all users. Uploads
   are limited to 30 an hour per user, but there is no limit on the total size of one user's files.
7. **Before going public:** use HTTPS and `NODE_ENV=production`, change the database password, and
   put one proxy in front (`docker-compose.prod.yml` does this with Caddy; Express then trusts it).
   If the app is reached through another service such as Vercel, the login limit sees that
   service's address for all users. Logging out does not cancel a copied login token.

Not tested yet: a real Amazon S3 bucket (only a local copy of S3) and Ollama.

# Notes API

A Notes Management REST API built with **NestJS**, **TypeScript**, **PostgreSQL** and **Prisma**.
Users register, log in with a JWT access token, and manage their own private notes with search,
filters and pagination. Every user can only ever see and change their own notes.

The project was built step by step as a learning project; each phase is explained (in Persian)
in [`docs/`](docs).

## Features

- **Authentication**: register, login, current user, logout; bcrypt password hashing; JWT access tokens
- **Notes CRUD**: create, list, get, update (partial), delete
- **Ownership**: enforced in the service layer on every query; other users' notes return `404`
- **Search & filters**: case-insensitive search in title or content, filter by category and pinned status
- **Pagination**: `page` and `limit` with `total` and `totalPages` in every list response
- **Validation**: DTOs with class-validator; unknown properties are rejected
- **Consistent errors**: one JSON error shape for every failure
- **Swagger docs** with Bearer authentication at `/api/docs`
- **Tests**: Jest unit tests and end-to-end tests against a real PostgreSQL database
- **Docker**: multi-stage image, Docker Compose for the database, migrations and API

## Technology stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js 22 LTS |
| Framework | NestJS 11 |
| Language | TypeScript 5 (strict mode) |
| Database | PostgreSQL 16 |
| ORM | Prisma 7 (with `@prisma/adapter-pg`) |
| Auth | Passport.js, `passport-jwt`, `@nestjs/jwt`, bcrypt |
| Validation | class-validator, class-transformer |
| Docs | `@nestjs/swagger` (OpenAPI) |
| Tests | Jest, Supertest |
| Containers | Docker, Docker Compose |

## Project structure

```
.
├── prisma/
│   ├── schema.prisma              # User and Note models, relation, indexes
│   └── migrations/                # versioned SQL migrations
├── src/
│   ├── main.ts                    # bootstrap: config, Swagger, listen
│   ├── app.setup.ts               # global prefix, ValidationPipe, error filter (shared with tests)
│   ├── swagger.ts                 # Swagger / OpenAPI setup
│   ├── app.module.ts              # root module
│   ├── app.controller.ts          # GET /health
│   ├── config/                    # environment variable validation
│   ├── prisma/                    # PrismaService (database client) and PrismaModule
│   ├── auth/                      # controller, service, DTOs, JWT strategy and guard
│   ├── users/                     # UsersService (no password ever leaves it except for login)
│   ├── notes/                     # controller, service (ownership rules), DTOs
│   ├── common/                    # @CurrentUser decorator, error filter, shared types
│   └── generated/prisma/          # generated Prisma Client (not committed)
├── test/                          # end-to-end tests
├── docs/                          # phase-by-phase explanations (Persian)
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

## Installation

Requirements: **Node.js 22+**, **npm**, and **Docker** (for PostgreSQL, or a PostgreSQL 16 server of your own).

```bash
npm install        # also generates the Prisma Client (postinstall)
```

## Environment configuration

```bash
cp .env.example .env
```

Then edit `.env`:

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | no (3000) | Port of the API when run with npm |
| `API_PORT` | no (3000) | Port of the API container on your machine |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | yes for Docker | Database created by Docker Compose |
| `POSTGRES_PORT` | no (5432) | Database port on your machine |
| `DATABASE_URL` | yes | Connection string for the app, tests and Prisma CLI on your machine |
| `JWT_SECRET` | yes | At least 32 characters. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | no (3600) | Access token lifetime in seconds |

The app validates these at startup and refuses to start with a clear message if one is missing or invalid.
Never commit `.env`; it is in `.gitignore`.

## Database migrations

```bash
docker compose up -d postgres        # start only PostgreSQL
npm run prisma:deploy                # apply existing migrations
npm run prisma:migrate -- --name x   # after changing schema.prisma: create + apply a new migration
npm run prisma:studio                # browse the data in a GUI
```

## Running the application

```bash
npm run start:dev      # development, auto-reload
npm run build          # compile to dist/
npm run start:prod     # run the compiled app
```

- API base URL: `http://localhost:3000/api/v1`
- Health check: `http://localhost:3000/api/v1/health`
- **Swagger UI: `http://localhost:3000/api/docs`** (OpenAPI JSON: `/api/docs-json`)

In Swagger: call `/auth/register` or `/auth/login`, copy `accessToken`, click **Authorize**, paste it,
and try the protected endpoints.

## API endpoints

All routes are under `/api/v1`. 🔒 = requires `Authorization: Bearer <accessToken>`.

### Auth

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| POST | `/auth/register` | Create an account, returns `{ accessToken, user }` | 201 |
| POST | `/auth/login` | Log in, returns `{ accessToken, user }` | 200 |
| GET | `/auth/me` 🔒 | The current user | 200 |
| POST | `/auth/logout` 🔒 | Log out (stateless: the client deletes its token) | 200 |

### Notes 🔒

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| POST | `/notes` | Create a note | 201 |
| GET | `/notes` | List my notes (filters + pagination) | 200 |
| GET | `/notes/search?q=keyword` | Search my notes (same filters + pagination) | 200 |
| GET | `/notes/:id` | Get one note | 200 |
| PATCH | `/notes/:id` | Update some fields | 200 |
| DELETE | `/notes/:id` | Delete a note | 204 |

**Note body**: `title` (required, ≤200), `content` (required, ≤20000), `category` (optional, ≤50, `null` clears it in PATCH), `isPinned` (optional boolean).

**List query parameters**: `category` (exact match), `isPinned` (`true`/`false`), `search` (case-insensitive, title or content),
`page` (default 1), `limit` (default 10, max 100). Pinned notes come first, then newest.

**List response**:

```json
{
  "data": [{ "id": "…", "title": "…", "content": "…", "category": "work", "isPinned": true,
             "createdAt": "…", "updatedAt": "…", "userId": "…" }],
  "meta": { "total": 23, "page": 1, "limit": 10, "totalPages": 3 }
}
```

### Errors

Every error has the same shape:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["title must not be empty"],
  "path": "/api/v1/notes",
  "timestamp": "2026-12-03T08:00:00.000Z"
}
```

| Status | When |
| --- | --- |
| 400 | Invalid body or query, unknown property, malformed id |
| 401 | Missing, invalid or expired token; wrong email or password |
| 404 | Note not found or owned by someone else; unknown route |
| 409 | Email already registered |
| 500 | Unexpected error (details are logged, never returned) |

### Example

```bash
API=http://localhost:3000/api/v1
TOKEN=$(curl -s -X POST $API/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"ali@example.com","password":"password123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')

curl -X POST $API/notes -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Shopping","content":"Milk, eggs","category":"home"}'

curl "$API/notes?category=home&page=1&limit=10" -H "Authorization: Bearer $TOKEN"
curl "$API/notes/search?q=milk" -H "Authorization: Bearer $TOKEN"
```

## Tests

```bash
npm test               # unit tests (no database needed)
npm run test:e2e       # end-to-end tests (PostgreSQL must be running, DATABASE_URL set)
npm run test:all       # both
npm run test:cov       # unit tests + coverage report (coverage/)
npm run test:e2e:cov   # e2e tests + coverage report (coverage-e2e/)
```

E2E tests create their own users with unique emails and delete them afterwards.
Test scripts run Node with `--experimental-vm-modules` because Prisma 7 uses dynamic imports;
the `ExperimentalWarning` it prints is expected.

## Docker

The whole stack (PostgreSQL, a one-off migration job, and the API):

```bash
cp .env.example .env               # set POSTGRES_PASSWORD and JWT_SECRET
docker compose up -d --build
docker compose ps                  # api and postgres should be "healthy"
```

Open `http://localhost:3000/api/docs`. Then:

```bash
docker compose logs -f api         # follow the API logs
docker compose down                # stop (database data is kept in a volume)
docker compose down -v             # stop and DELETE the database data
```

How it works:

- `Dockerfile` has three stages: **build** (all dependencies, compiles TypeScript),
  **prod-deps** (removes dev dependencies), **runtime** (small image with `dist/` and production
  `node_modules`, runs as the non-root `node` user, with a health check).
- The `migrate` service runs `prisma migrate deploy` once the database is healthy, then exits.
  The `api` service starts only after migrations succeeded.
- Inside Docker the database host is `postgres` (the service name), so Compose builds
  `DATABASE_URL` for the containers itself from the `POSTGRES_*` variables.

If ports 3000 or 5432 are already used on your machine, set `API_PORT` / `POSTGRES_PORT` in `.env`.

## Security notes

- Passwords are stored only as bcrypt hashes and never returned by the API.
- Secrets come from environment variables; `.env` is git- and docker-ignored.
- Logout is stateless: an access token stays valid until it expires, so keep `JWT_EXPIRES_IN` short.
  Refresh tokens and token revocation are intentionally out of scope for this version.

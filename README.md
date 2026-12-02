# 🎉 EventHive API

Event & ticket booking backend with seat-count inventory and role-based access (`attendee` / `organizer`).
Built for **Assignment 2**.

| | |
|---|---|
| **Live URL** | https://eventhive-api-lemon.vercel.app/ |
| **GitHub** | https://github.com/YOUR-USERNAME/eventhive-api |
| **Postman collection** | [`EventHive.postman_collection`](postman/EventHive.postman_collection.json) |
| **Hosting** | Backend: Vercel · Database: PostgreSQL on NeonDB |

---

## Table of contents
1. [Tech stack](#tech-stack)
2. [Features & business rules](#features--business-rules)
3. [Architecture](#architecture)
4. [Database schema](#database-schema)
5. [Setup (local)](#setup-local)
6. [Environment variables](#environment-variables)
7. [Deployment](#deployment)
8. [Authentication](#authentication)
9. [API documentation](#api-documentation)
10. [Response format & status codes](#response-format--status-codes)
11. [Testing with Postman](#testing-with-postman)


---

## Tech stack

| Technology | Usage |
|---|---|
| Node.js 22 | Runtime |
| TypeScript (`strict: true`) | Language |
| Express 5 | HTTP framework |
| PostgreSQL + `pg` (`Pool`) | Database, raw SQL only (no ORM) |
| bcrypt (10 salt rounds) | Password hashing |
| jsonwebtoken | JWT sign / verify |
| Zod | Request body validation (custom middleware) |
| tsup | Build (bundles `src` into `dist`) |

---

## Features & business rules

**Roles**
- `attendee`: register/login, browse & search events, book tickets, view and cancel own bookings.
- `organizer`: everything an attendee can do (except booking their **own** events → `403`), plus create, update and delete **their own** events.

**Key rules**
- `organizer_id` always comes from the JWT (`req.user.id`), never from the request body.
- `available_seats` starts equal to `total_seats`.
- Booking: event must exist (404) → not the organizer's own event (403) → event not in the past (400) → enough seats (400). `total_price = price × tickets_booked`, and seats are decremented in the same transaction.
- Cancel booking: booking must exist (404) → must be yours (403) → not already cancelled (409) → event not started (400). Seats are returned to the event.
- Update event: if `total_seats` changes, `available_seats = new_total_seats − confirmed_tickets_sold`; a negative result is rejected with `400`. Changing `price` only affects future bookings.
- Delete event: blocked with `400` if any **confirmed** booking exists. Cancelled bookings are removed with the event (`ON DELETE CASCADE`).
- For `:id` routes the order is always: resource exists (404) → ownership/permission (403).

**Safety**
- Booking, cancel, update and delete run inside a DB **transaction** with `SELECT … FOR UPDATE` on the event row, so parallel requests cannot oversell seats.
- Every query is parameterized (`$1, $2 …`). The dynamic `UPDATE` only uses a fixed whitelist of column names; values are always parameters.
- Passwords are hashed and never returned. Stack traces and raw SQL errors are never sent to the client.

---

## Architecture

Feature-based modules, each layered as **route → controller → service → repository**.

```
├── README.md
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── vercel.json
├── .env.example
├── postman/
│   └── EventHive.postman_collection.json
└── src/
    ├── app.ts                  Express app (routes + error handlers)
    ├── server.ts               Local / production entry (initDb + listen)
    ├── vercel.ts               Serverless entry for Vercel
    ├── config/
    │   ├── env.ts              Reads + checks environment variables
    │   ├── db.ts               pg Pool, withTransaction helper, initDb
    │   └── schema.ts           CREATE TABLE statements
    ├── middleware/
    │   ├── auth.middleware.ts      authenticate (JWT) + authorize (roles)
    │   ├── validate.middleware.ts  Zod body validation
    │   └── error.middleware.ts     notFoundHandler + 4-argument errorHandler
    ├── types/express.d.ts      Adds req.user to Express's Request type
    ├── utils/                  AppError, response helper, parseId
    └── modules/
        ├── auth/               route, controller, service, repository, schema
        ├── event/              route, controller, service, repository, schema
        └── booking/            route, controller, service, repository, schema
```

Errors are thrown as `AppError(statusCode, message, errors?)` anywhere in the layers. Express 5 forwards errors from async handlers automatically, so everything ends up in the one centralized error middleware.

---

## Database schema

Tables are created automatically on startup (`CREATE TABLE IF NOT EXISTS`). Rules are enforced in the database as well as in the application.

**users**: `id` PK · `name` NOT NULL · `email` UNIQUE NOT NULL · `password` NOT NULL (hash) · `role` NOT NULL DEFAULT `'attendee'` CHECK in (`attendee`, `organizer`) · `created_at` · `updated_at`

**events**: `id` PK · `title` · `description` · `category` · `date` · `location` (all NOT NULL) · `total_seats` CHECK `> 0` · `available_seats` CHECK `>= 0 AND <= total_seats` · `price` NUMERIC(10,2) CHECK `>= 0` · `organizer_id` FK → `users(id)` · `created_at` · `updated_at`

**bookings**: `id` PK · `event_id` FK → `events(id)` **ON DELETE CASCADE** · `attendee_id` FK → `users(id)` · `tickets_booked` CHECK `> 0` · `total_price` NUMERIC(10,2) CHECK `>= 0` · `status` DEFAULT `'confirmed'` CHECK in (`confirmed`, `cancelled`) · `created_at` · `updated_at`

---

## Setup (local)

Requirements: Node.js 22+, a PostgreSQL database (local or hosted).

```bash
git clone https://github.com/YOUR-USERNAME/eventhive-api.git
cd eventhive-api
npm install
cp .env.example .env        # then fill in DATABASE_URL and JWT_SECRET
npm run dev                 # http://localhost:5000 (tables are created on startup)
```

| Script | What it does |
|---|---|
| `npm run dev` | Start with auto-reload (`tsx watch`) |
| `npm run build` | Bundle to `dist/` with tsup |
| `npm start` | Run the built server (`node dist/server.js`) |

---

## Environment variables

Copy `.env.example` to `.env`:

```env
PORT=5000
DATABASE_URL=postgresql://user:password@localhost:5432/eventhive
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=7d
```

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (required) |
| `JWT_SECRET` | Secret used to sign JWTs (required) |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` (default `7d`) |
| `PORT` | Server port (default `5000`) |

The server stops at startup with a clear message if `DATABASE_URL` or `JWT_SECRET` is missing.

---

## Deployment

- **Backend:** Vercel (`src/vercel.ts` is the serverless entry; `vercel.json` routes every path to it).
- **Database:** hosted PostgreSQL (NeonDB / Supabase / Aiven).

Steps:
1. Create the hosted database and copy its connection string.
2. In the Vercel project, add the environment variables `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` (and optionally `PORT`) for **Production**.
3. From the project folder run `npm run build`, then `vercel --prod`.
4. Open `https://YOUR-APP.vercel.app/`. It should return `{"success":true,"message":"EventHive API is running","data":null}`.

---

## Authentication

Send the JWT in the `Authorization` header. Both formats are accepted:

```
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

- JWT payload: `{ "id": <user id>, "role": "<role>" }`
- Missing / malformed / expired / invalid token → `401`
- Valid token but wrong role → `403`
- After verification the middleware sets `req.user = { id, role }`.

---

## API documentation

Base path: `/api/v1`

| # | Method | Endpoint | Access |
|---|--------|----------|--------|
| 1 | POST | `/api/v1/auth/signup` | Public |
| 2 | POST | `/api/v1/auth/login` | Public |
| 3 | POST | `/api/v1/events` | Organizer |
| 4 | GET | `/api/v1/events` (`?search=`) | Public |
| 5 | GET | `/api/v1/events/:id` | Public |
| 6 | PATCH | `/api/v1/events/:id` | Organizer (owner only) |
| 7 | DELETE | `/api/v1/events/:id` | Organizer (owner only) |
| 8 | POST | `/api/v1/bookings` | Any authenticated user (not on own event) |
| 9 | GET | `/api/v1/bookings` | Any authenticated user (own bookings) |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner |

### 1. Signup
`POST /api/v1/auth/signup` · Public

`role` is optional (`attendee` by default; only `attendee` or `organizer` allowed).

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

**201 Created**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z",
    "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```
Errors: `400` validation · `409` email already registered

### 2. Login
`POST /api/v1/auth/login` · Public

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

**200 OK**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com", "role": "organizer" }
  }
}
```
Errors: `400` validation · `401` invalid email or password (same message for both)

### 3. Create event
`POST /api/v1/events` · Organizer · needs `Authorization`

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

**201 Created**
```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```
Errors: `400` validation · `401` · `403` not an organizer

### 4. Get all events
`GET /api/v1/events` or `GET /api/v1/events?search=TypeScript` · Public

`search` is a case-insensitive partial match (`ILIKE`) on `title` or `description`. Results are newest first. No match → `200` with `"data": []`.

**200 OK**: `data` is an array of event objects (same fields as in "Create event").

### 5. Get single event
`GET /api/v1/events/:id` · Public

**200 OK**: the event object plus an `organizer` object:
```json
"organizer": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com" }
```
Errors: `400` invalid id · `404` event not found

### 6. Update event
`PATCH /api/v1/events/:id` · Organizer who owns the event

Updatable fields: `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one). Only the fields sent are changed.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

If `total_seats` is sent: `available_seats = new total_seats − confirmed tickets sold` (negative → `400`).
Example: 50 seats with 10 sold, updated to 60 → `available_seats = 50`.

**200 OK**: the updated event object.
Errors: `400` validation / empty body / `total_seats` below tickets sold · `401` · `403` not the owner · `404`

### 7. Delete event
`DELETE /api/v1/events/:id` · Organizer who owns the event

**200 OK**
```json
{ "success": true, "message": "Event deleted successfully", "data": null }
```
Errors: `400` event has confirmed bookings · `401` · `403` not the owner · `404`

### 8. Book tickets
`POST /api/v1/bookings` · Authenticated user

```json
{ "event_id": 1, "tickets_booked": 2 }
```

**201 Created**
```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```
Errors: `400` validation / insufficient seats / event already passed · `401` · `403` organizer booking own event · `404` event not found

### 9. Get my bookings
`GET /api/v1/bookings` · Authenticated user · newest first

**200 OK**
```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```
No bookings → `200` with `"data": []`. Error: `401`

### 10. Cancel booking
`PATCH /api/v1/bookings/:id/cancel` · Owner of the booking

**200 OK**
```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T12:00:00.000Z"
  }
}
```
Errors: `400` invalid id / event already started · `401` · `403` booking belongs to another user · `404` · `409` already cancelled

---

## Response format & status codes

**Success**
```json
{ "success": true, "message": "Operation description", "data": {} }
```

**Error**
```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```
Business-rule failures (e.g. sold out) return a clear `message`; the `errors` array is only used for validation failures.

| Code | Meaning |
|---|---|
| 200 | Successful GET / PATCH / DELETE |
| 201 | Resource created |
| 400 | Validation failure, invalid id, insufficient seats, event already passed, `total_seats` below tickets sold, delete blocked by confirmed bookings |
| 401 | Missing, malformed, expired or invalid token |
| 403 | Wrong role, organizer booking own event, resource owned by another user |
| 404 | Event / booking / route not found |
| 409 | Duplicate email, booking already cancelled |
| 500 | Unexpected server error (generic message, details only in server logs) |



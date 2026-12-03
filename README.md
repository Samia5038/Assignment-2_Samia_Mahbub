# 🎉 EventHive API

Event & ticket booking backend with seat-count inventory and role-based access (`attendee` / `organizer`).


- **GitHub:** [https://eventhive-api-lemon.vercel.app/](https://eventhive-api-lemon.vercel.app/)
- **Video1:** https://drive.google.com/file/d/18LPgcxGuxMERbSt47eE78taliSwLqLvd/view?usp=sharing
- **Video2:** https://drive.google.com/file/d/1iKYzaXTJV52VFfXnr74WwqNKe0-RFXRW/view?usp=sharing

## Tech stack
Node.js 22 · TypeScript (strict) · Express 5 · PostgreSQL (`pg` Pool, raw parameterized SQL, no ORM) · bcrypt (10 rounds) · jsonwebtoken · Zod

## Architecture
Feature-based modules, each layered as `route → controller → service → repository`.

```
src/
├── app.ts, server.ts
├── config/        env.ts, db.ts (Pool + transaction helper), schema.ts
├── middleware/    auth.middleware.ts, validate.middleware.ts, error.middleware.ts
├── utils/         AppError.ts, response.ts, parseId.ts
├── types/         express.d.ts (req.user typing)
└── modules/       auth/ · event/ · booking/
```

Design notes:
- Booking, cancel, update and delete run inside a DB transaction with `SELECT ... FOR UPDATE` on the event row, so concurrent requests cannot oversell seats.
- Table rules are also enforced in the DB (`CHECK`, `UNIQUE`, `NOT NULL`, foreign keys, `ON DELETE CASCADE` for bookings).
- Every query is parameterized (`$1, $2`). The dynamic `UPDATE` only uses a fixed whitelist of column names.
- All errors flow into one 4-argument error middleware using a custom `AppError`. Stack traces and raw SQL errors are never returned.

## Setup
```bash
git clone <repo> && cd eventhive-api
npm install
cp .env.example .env     # fill DATABASE_URL and JWT_SECRET
npm run dev              # tables are created automatically on startup
```
Production: `npm run build && npm start`

### Vercel deployment
Set `DATABASE_URL` and `JWT_SECRET` in the Vercel project's Production Environment Variables. Then run `npm run build` followed by `vercel --prod` from this directory.

### Environment variables (`.env.example`)
```
PORT=5000
DATABASE_URL=postgresql://user:password@localhost:5432/eventhive
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=7d
```

## Auth header
`Authorization: Bearer <token>` or `Authorization: <token>` (both accepted).

## Endpoints

| # | Method | Path | Access |
|---|--------|------|--------|
| 1 | POST | `/api/v1/auth/signup` | Public |
| 2 | POST | `/api/v1/auth/login` | Public |
| 3 | POST | `/api/v1/events` | Organizer |
| 4 | GET | `/api/v1/events?search=` | Public |
| 5 | GET | `/api/v1/events/:id` | Public |
| 6 | PATCH | `/api/v1/events/:id` | Organizer (owner) |
| 7 | DELETE | `/api/v1/events/:id` | Organizer (owner) |
| 8 | POST | `/api/v1/bookings` | Any authenticated user (not on own event) |
| 9 | GET | `/api/v1/bookings` | Any authenticated user (own bookings) |
| 10 | PATCH | `/api/v1/bookings/:id/cancel` | Booking owner |

### 1. POST /api/v1/auth/signup
Body: `{ "name", "email", "password", "role"? }` (`role` = `attendee` default | `organizer`)
→ `201` user without password · `400` validation · `409` email exists

### 2. POST /api/v1/auth/login
Body: `{ "email", "password" }` → `200 { token, user }` · `400` · `401` invalid email or password

### 3. POST /api/v1/events
Body: `title, description, category, date, location, total_seats (>0), price (>=0)`.
`organizer_id` comes from the JWT; `available_seats = total_seats`.
→ `201` · `400` · `401` · `403`

### 4. GET /api/v1/events
Optional `search` (ILIKE on title/description). Newest first. Empty → `200` with `[]`.

### 5. GET /api/v1/events/:id
Returns the event plus `organizer { id, name, email }`. → `400` invalid id · `404`

### 6. PATCH /api/v1/events/:id
Any of `title, description, category, date, location, total_seats, price` (at least one).
If `total_seats` changes: `available_seats = new_total - confirmed_tickets_sold`; negative → `400`.
→ `200` · `400` · `401` · `403` · `404`

### 7. DELETE /api/v1/events/:id
Blocked with `400` if any confirmed booking exists; cancelled bookings cascade-delete.
→ `200 { data: null }` · `401` · `403` · `404`

### 8. POST /api/v1/bookings
Body: `{ "event_id", "tickets_booked" }`
Order of checks: `404` event missing → `403` organizer booking own event → `400` event passed → `400` insufficient seats → `201`.
`total_price = price * tickets_booked`; seats are decremented in the same transaction.

### 9. GET /api/v1/bookings
Own bookings, newest first, each with nested `event { id, title, date, location }`.

### 10. PATCH /api/v1/bookings/:id/cancel
`404` missing → `403` not owner → `409` already cancelled → `400` event passed → `200` (status `cancelled`, seats returned).

## Response format
```json
{ "success": true, "message": "...", "data": {} }
{ "success": false, "message": "Validation Error", "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }] }
```

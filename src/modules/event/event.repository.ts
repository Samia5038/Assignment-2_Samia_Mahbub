import { Db } from "../../config/db";

const EVENT_COLUMNS =
  "id, title, description, category, date, location, total_seats, available_seats, price, organizer_id, created_at, updated_at";

export async function createEvent(db: Db, data: any, organizerId: number) {
  // available_seats starts equal to total_seats (that is why $6 is used twice)
  const result = await db.query(
    `INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [data.title, data.description, data.category, data.date, data.location, data.total_seats, data.price, organizerId]
  );
  return result.rows[0];
}

export async function findAllEvents(db: Db, search?: string) {
  if (search) {
    // escape % and _ so they are searched as normal characters
    const safeSearch = search.replace(/[\\%_]/g, "\\$&");
    const result = await db.query(
      `SELECT ${EVENT_COLUMNS} FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [`%${safeSearch}%`]
    );
    return result.rows;
  }

  const result = await db.query(`SELECT ${EVENT_COLUMNS} FROM events ORDER BY created_at DESC, id DESC`);
  return result.rows;
}

export async function findEventById(db: Db, id: number) {
  const result = await db.query(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`, [id]);
  return result.rows[0];
}

// Same as above, but locks the row until the transaction ends (FOR UPDATE)
export async function findEventByIdForUpdate(db: Db, id: number) {
  const result = await db.query(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 FOR UPDATE`, [id]);
  return result.rows[0];
}

export async function findUserById(db: Db, id: number) {
  const result = await db.query("SELECT id, name, email FROM users WHERE id = $1", [id]);
  return result.rows[0];
}

// How many tickets are sold (only confirmed bookings count)
export async function countSoldTickets(db: Db, eventId: number) {
  const result = await db.query(
    `SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
     FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return result.rows[0].sold as number;
}

// Updates only the fields that were sent.
// Example: data = { title: "X" } -> "UPDATE events SET title = $1, updated_at = NOW() WHERE id = $2"
export async function updateEvent(db: Db, id: number, data: any, availableSeats?: number) {
  const setParts: string[] = [];
  const values: unknown[] = [];
  const allowedFields = ["title", "description", "category", "date", "location", "total_seats", "price"];

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      values.push(data[field]);
      setParts.push(`${field} = $${values.length}`); // field names come from our own list, values stay as $1, $2...
    }
  }

  if (availableSeats !== undefined) {
    values.push(availableSeats);
    setParts.push(`available_seats = $${values.length}`);
  }

  setParts.push("updated_at = NOW()");
  values.push(id);

  const result = await db.query(
    `UPDATE events SET ${setParts.join(", ")} WHERE id = $${values.length} RETURNING ${EVENT_COLUMNS}`,
    values
  );
  return result.rows[0];
}

// delta = -2 takes 2 seats, delta = +2 gives 2 seats back
export async function changeAvailableSeats(db: Db, eventId: number, delta: number) {
  await db.query("UPDATE events SET available_seats = available_seats + $1, updated_at = NOW() WHERE id = $2", [
    delta,
    eventId,
  ]);
}

export async function deleteEvent(db: Db, id: number) {
  await db.query("DELETE FROM events WHERE id = $1", [id]);
}

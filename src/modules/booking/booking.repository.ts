import { Db } from "../../config/db";

const BOOKING_COLUMNS = "id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at";

export async function createBooking(db: Db, eventId: number, attendeeId: number, tickets: number, totalPrice: string) {
  const result = await db.query(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES ($1, $2, $3, $4, 'confirmed')
     RETURNING ${BOOKING_COLUMNS}`,
    [eventId, attendeeId, tickets, totalPrice]
  );
  return result.rows[0];
}

// Locks the booking row until the transaction ends (FOR UPDATE)
export async function findBookingByIdForUpdate(db: Db, id: number) {
  const result = await db.query(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`, [id]);
  return result.rows[0];
}

// JOIN gives us the booking and its event in one query
export async function findBookingsByAttendee(db: Db, attendeeId: number) {
  const result = await db.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title, e.date, e.location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId]
  );
  return result.rows;
}

export async function markBookingCancelled(db: Db, id: number) {
  const result = await db.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1 RETURNING ${BOOKING_COLUMNS}`,
    [id]
  );
  return result.rows[0];
}

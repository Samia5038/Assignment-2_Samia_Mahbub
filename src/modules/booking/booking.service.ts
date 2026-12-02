import { pool, withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import * as eventRepository from "../event/event.repository";
import * as bookingRepository from "./booking.repository";

export function createBooking(userId: number, eventId: number, tickets: number) {
  return withTransaction(async (client) => {
    // Lock the event row so two people cannot take the last seats at the same time
    const event = await eventRepository.findEventByIdForUpdate(client, eventId);

    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id === userId) throw new AppError(403, "Organizers cannot book their own events");
    if (new Date(event.date) <= new Date()) throw new AppError(400, "This event has already passed");
    if (event.available_seats < tickets) throw new AppError(400, "Insufficient available seats for this event");

    // price comes as "1500.00" (a string), so we count in cents to avoid decimal errors
    const totalPrice = ((Math.round(Number(event.price) * 100) * tickets) / 100).toFixed(2);

    await eventRepository.changeAvailableSeats(client, eventId, -tickets);
    return bookingRepository.createBooking(client, eventId, userId, tickets, totalPrice);
  });
}

export async function getMyBookings(userId: number) {
  const rows = await bookingRepository.findBookingsByAttendee(pool, userId);

  // Shape each row like the spec: event details go inside an "event" object
  return rows.map((row) => ({
    id: row.id,
    event: { id: row.event_id, title: row.title, date: row.date, location: row.location },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
}

export function cancelBooking(userId: number, bookingId: number) {
  return withTransaction(async (client) => {
    const booking = await bookingRepository.findBookingByIdForUpdate(client, bookingId);

    if (!booking) throw new AppError(404, "Booking not found");
    if (booking.attendee_id !== userId) throw new AppError(403, "You can only cancel your own bookings");
    if (booking.status === "cancelled") throw new AppError(409, "Booking is already cancelled");

    const event = await eventRepository.findEventByIdForUpdate(client, booking.event_id);
    if (new Date(event.date) <= new Date()) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }

    const cancelled = await bookingRepository.markBookingCancelled(client, bookingId);
    await eventRepository.changeAvailableSeats(client, booking.event_id, booking.tickets_booked); // give seats back
    return cancelled;
  });
}

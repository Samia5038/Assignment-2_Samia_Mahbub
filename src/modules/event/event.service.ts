import { pool, withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import * as eventRepository from "./event.repository";

export function createEvent(organizerId: number, data: any) {
  return eventRepository.createEvent(pool, data, organizerId);
}

export function getEvents(search?: string) {
  return eventRepository.findAllEvents(pool, search);
}

export async function getEventById(id: number) {
  const event = await eventRepository.findEventById(pool, id);
  if (!event) throw new AppError(404, "Event not found");

  const organizer = await eventRepository.findUserById(pool, event.organizer_id);

  // Put "organizer" right after "organizer_id" like the spec example
  const { created_at, updated_at, ...rest } = event;
  return { ...rest, organizer, created_at, updated_at };
}

export function updateEvent(id: number, userId: number, data: any) {
  return withTransaction(async (client) => {
    // order matters: 404 first, then 403
    const event = await eventRepository.findEventByIdForUpdate(client, id);
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id !== userId) throw new AppError(403, "You can only update your own events");

    // If total_seats changed: available = new total - tickets already sold
    let availableSeats: number | undefined;
    if (data.total_seats !== undefined) {
      const sold = await eventRepository.countSoldTickets(client, id);
      availableSeats = data.total_seats - sold;
      if (availableSeats < 0) throw new AppError(400, "total_seats cannot be lower than tickets already sold");
    }

    return eventRepository.updateEvent(client, id, data, availableSeats);
  });
}

export function deleteEvent(id: number, userId: number) {
  return withTransaction(async (client) => {
    const event = await eventRepository.findEventByIdForUpdate(client, id);
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id !== userId) throw new AppError(403, "You can only delete your own events");

    const sold = await eventRepository.countSoldTickets(client, id);
    if (sold > 0) throw new AppError(400, "Cannot delete an event that has confirmed bookings");

    // cancelled bookings are removed automatically (ON DELETE CASCADE)
    await eventRepository.deleteEvent(client, id);
  });
}

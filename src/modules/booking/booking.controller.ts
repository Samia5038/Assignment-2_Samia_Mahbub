import { Request, Response } from "express";
import { parseId } from "../../utils/parseId";
import { sendSuccess } from "../../utils/response";
import * as bookingService from "./booking.service";

export async function create(req: Request, res: Response) {
  const { event_id, tickets_booked } = req.body;
  const booking = await bookingService.createBooking(req.user!.id, event_id, tickets_booked);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
}

export async function list(req: Request, res: Response) {
  const bookings = await bookingService.getMyBookings(req.user!.id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
}

export async function cancel(req: Request, res: Response) {
  const booking = await bookingService.cancelBooking(req.user!.id, parseId(req.params.id));
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
}

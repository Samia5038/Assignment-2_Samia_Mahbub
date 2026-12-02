import { Request, Response } from "express";
import { parseId } from "../../utils/parseId";
import { sendSuccess } from "../../utils/response";
import * as eventService from "./event.service";

export async function create(req: Request, res: Response) {
  // organizer_id comes from the token, never from the request body
  const event = await eventService.createEvent(req.user!.id, req.body);
  sendSuccess(res, 201, "Event created successfully", event);
}

export async function list(req: Request, res: Response) {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : undefined;
  const events = await eventService.getEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
}

export async function getOne(req: Request, res: Response) {
  const event = await eventService.getEventById(parseId(req.params.id));
  sendSuccess(res, 200, "Event retrieved successfully", event);
}

export async function update(req: Request, res: Response) {
  const event = await eventService.updateEvent(parseId(req.params.id), req.user!.id, req.body);
  sendSuccess(res, 200, "Event updated successfully", event);
}

export async function remove(req: Request, res: Response) {
  await eventService.deleteEvent(parseId(req.params.id), req.user!.id);
  sendSuccess(res, 200, "Event deleted successfully", null);
}

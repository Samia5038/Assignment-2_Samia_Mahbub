import { Response } from "express";

// Every success response has the same shape
export function sendSuccess(res: Response, status: number, message: string, data: unknown) {
  res.status(status).json({ success: true, message, data });
}

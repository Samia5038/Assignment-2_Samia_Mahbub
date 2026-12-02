import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

// Checks the token and puts { id, role } on req.user
export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header) throw new AppError(401, "Authentication token is missing");

  // Works with "Bearer <token>" and with just "<token>"
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    if (typeof payload.id !== "number" || (payload.role !== "attendee" && payload.role !== "organizer")) {
      throw new Error("bad payload");
    }
    req.user = { id: payload.id, role: payload.role };
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }
  next();
}

// Only lets the listed roles through, otherwise 403
export function authorize(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new AppError(403, "You do not have permission to perform this action");
    }
    next();
  };
}

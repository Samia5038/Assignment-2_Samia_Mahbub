import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

// Runs when no route matched
export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} not found`));
}

// Express knows this is the error handler because it has 4 parameters
export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors && { errors: err.errors }),
    });
    return;
  }

  // Broken JSON in the request body
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ success: false, message: "Invalid JSON body" });
    return;
  }

  // Anything unexpected: log it for us, send a safe message to the client
  console.error(err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
}

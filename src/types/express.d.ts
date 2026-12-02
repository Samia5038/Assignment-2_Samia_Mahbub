// Tells TypeScript that req.user exists (the auth middleware sets it)
export {};

declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: "attendee" | "organizer" };
    }
  }
}

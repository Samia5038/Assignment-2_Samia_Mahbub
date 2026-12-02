import express from "express";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import authRoutes from "./modules/auth/auth.route";
import bookingRoutes from "./modules/booking/booking.route";
import eventRoutes from "./modules/event/event.route";

const app = express();

app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ success: true, message: "EventHive API is running", data: null });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use(notFoundHandler); // unknown route -> 404
app.use(errorHandler); // must be the last middleware

export default app;

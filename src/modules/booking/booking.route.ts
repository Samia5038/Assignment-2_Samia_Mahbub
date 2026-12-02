import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import * as bookingController from "./booking.controller";
import { createBookingSchema } from "./booking.schema";

const router = Router();

// every booking route needs a logged-in user
router.use(authenticate);

router.post("/", validateBody(createBookingSchema), bookingController.create);
router.get("/", bookingController.list);
router.patch("/:id/cancel", bookingController.cancel);

export default router;

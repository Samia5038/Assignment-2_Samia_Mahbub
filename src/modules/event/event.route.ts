import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { validateBody } from "../../middleware/validate.middleware";
import * as eventController from "./event.controller";
import { createEventSchema, updateEventSchema } from "./event.schema";

const router = Router();

// Public
router.get("/", eventController.list);
router.get("/:id", eventController.getOne);

// Organizer only
router.post("/", authenticate, authorize("organizer"), validateBody(createEventSchema), eventController.create);
router.patch("/:id", authenticate, authorize("organizer"), validateBody(updateEventSchema), eventController.update);
router.delete("/:id", authenticate, authorize("organizer"), eventController.remove);

export default router;

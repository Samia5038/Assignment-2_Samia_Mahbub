import { z } from "zod";

// Small reusable rules (used by both create and update)
const title = z.string().trim().min(1, "Title is required");
const description = z.string().trim().min(1, "Description is required");
const category = z.string().trim().min(1, "Category is required");
const location = z.string().trim().min(1, "Location is required");
const date = z.string().refine((value) => !isNaN(Date.parse(value)), "Must be a valid date");
const totalSeats = z.number().int("Must be a whole number").gt(0, "Must be greater than 0");
const price = z
  .number()
  .min(0, "Must be 0 or greater")
  .refine((value) => Math.round(value * 100) / 100 === value, "Maximum 2 decimal places");

export const createEventSchema = z.object({
  title,
  description,
  category,
  date,
  location,
  total_seats: totalSeats,
  price,
});

// For update every field is optional, but at least one must be sent
export const updateEventSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    category: category.optional(),
    date: date.optional(),
    location: location.optional(),
    total_seats: totalSeats.optional(),
    price: price.optional(),
  })
  .refine((body) => Object.values(body).some((v) => v !== undefined), "At least one field is required");

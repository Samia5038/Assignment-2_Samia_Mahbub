import { AppError } from "./AppError";

// Turns the :id from the URL into a number, or throws 400
export function parseId(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !/^[1-9][0-9]{0,8}$/.test(value)) {
    throw new AppError(400, "Validation Error", [{ field: "id", message: "Must be a positive integer" }]);
  }
  return Number(value);
}

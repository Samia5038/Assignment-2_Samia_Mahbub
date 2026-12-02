import type { Request, Response } from "express";
import app from "./app";
import { initDb } from "./config/db";

let dbInitialization: Promise<void> | undefined;

export default async function handler(req: Request, res: Response): Promise<void> {
  if (!dbInitialization) {
    dbInitialization = initDb().catch((error: unknown) => {
      dbInitialization = undefined;
      throw error;
    });
  }

  await dbInitialization;
  app(req, res);
}

import { Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import * as authService from "./auth.service";

export async function signup(req: Request, res: Response) {
  const { name, email, password, role } = req.body;
  const user = await authService.signup(name, email, password, role);
  sendSuccess(res, 201, "User registered successfully", user);
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body;
  const data = await authService.login(email, password);
  sendSuccess(res, 200, "Login successful", data);
}

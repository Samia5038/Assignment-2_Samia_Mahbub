import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../../config/db";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import * as authRepository from "./auth.repository";

export async function signup(name: string, email: string, password: string, role: string) {
  const existing = await authRepository.findUserByEmail(pool, email);
  if (existing) throw new AppError(409, "Email already registered");

  const hashedPassword = await bcrypt.hash(password, 10);
  return authRepository.createUser(pool, name, email, hashedPassword, role);
}

export async function login(email: string, password: string) {
  const user = await authRepository.findUserByEmail(pool, email);

  // Same message for wrong email and wrong password (as the spec says)
  if (!user) throw new AppError(401, "Invalid email or password");
  const passwordOk = await bcrypt.compare(password, user.password);
  if (!passwordOk) throw new AppError(401, "Invalid email or password");

  const token = jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

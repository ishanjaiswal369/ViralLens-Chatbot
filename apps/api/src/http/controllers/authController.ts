import { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { User } from '../../models/User.js';
import * as authService from '../../services/authService.js';

// rules for the request body (like Laravel's validation)
const email = z.string().trim().toLowerCase().pipe(z.email());
const registerRequest = z.object({ email, password: z.string().min(8).max(100) });
const loginRequest = z.object({ email, password: z.string().min(1).max(100) });

const cookie: CookieOptions = {
  httpOnly: true, // JavaScript in the browser cannot read it
  sameSite: 'lax', // other websites cannot send it with their forms
  secure: env.NODE_ENV === 'production', // https only in production
};

export async function register(req: Request, res: Response) {
  const { email, password } = registerRequest.parse(req.body);
  const user = await authService.register(email, password);
  sendLogin(res.status(201), user);
}

export async function login(req: Request, res: Response) {
  const { email, password } = loginRequest.parse(req.body);
  const user = await authService.login(email, password);
  sendLogin(res, user);
}

export function logout(req: Request, res: Response) {
  res.clearCookie('token', cookie).status(204).end();
}

export async function me(req: Request, res: Response) {
  const user = await authService.getUser(req.userId!);
  res.json({ user });
}

function sendLogin(res: Response, user: User) {
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  const token = authService.createToken(user.id);
  res.cookie('token', token, { ...cookie, maxAge: sevenDays }).json({ user });
}

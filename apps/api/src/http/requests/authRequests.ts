// Rules for the request body (like Laravel's FormRequest).
import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());

export const registerRequest = z.object({
  email,
  password: z.string().min(8).max(100),
});

export const loginRequest = z.object({
  email,
  password: z.string().min(1).max(100),
});

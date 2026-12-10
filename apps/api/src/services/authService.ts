import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { UniqueViolationError } from 'objection';
import { env } from '../config/env.js';
import { AppError } from '../http/errors.js';
import { User } from '../models/User.js';

export async function register(email: string, password: string) {
  // never store the real password, only its hash
  const passwordHash = await argon2.hash(password);

  try {
    return await User.query().insert({ email, password_hash: passwordHash });
  } catch (error) {
    // the database allows each email only once
    if (error instanceof UniqueViolationError) {
      throw new AppError(409, 'Email already registered');
    }
    throw error;
  }
}

export async function login(email: string, password: string) {
  const user = await User.query().findOne({ email });
  const passwordOk = user && (await argon2.verify(user.password_hash, password));

  // same message for both cases, so nobody learns which part was wrong
  if (!passwordOk) throw new AppError(401, 'Wrong email or password');

  return user;
}

export async function getUser(id: string) {
  const user = await User.query().findById(id);
  if (!user) throw new AppError(401, 'Please log in');
  return user;
}

// the token is the proof of login; it holds the user id
export function createToken(userId: string) {
  return jwt.sign({}, env.JWT_SECRET, { subject: userId, expiresIn: '7d' });
}

export function readToken(token: string) {
  try {
    const data = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    return data.sub!;
  } catch {
    throw new AppError(401, 'Please log in');
  }
}

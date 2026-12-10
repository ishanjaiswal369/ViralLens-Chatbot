import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { UniqueViolationError } from 'objection';
import { Cradle } from '../container.js';
import { AppError } from '../http/errors.js';

export class AuthService {
  private userRepository: Cradle['userRepository'];
  private secret: string;

  constructor({ userRepository, env }: Cradle) {
    this.userRepository = userRepository;
    this.secret = env.JWT_SECRET;
  }

  async register(email: string, password: string) {
    // never store the real password, only its hash
    const passwordHash = await argon2.hash(password);

    try {
      return await this.userRepository.create(email, passwordHash);
    } catch (error) {
      // the database allows each email only once
      if (error instanceof UniqueViolationError) {
        throw new AppError(409, 'Email already registered');
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const user = await this.userRepository.findByEmail(email);
    const passwordOk = user && (await argon2.verify(user.password_hash, password));

    // same message for both cases, so nobody learns which part was wrong
    if (!passwordOk) throw new AppError(401, 'Wrong email or password');

    return user;
  }

  async getUser(id: string) {
    const user = await this.userRepository.findById(id);
    if (!user) throw new AppError(401, 'Please log in');
    return user;
  }

  // the token is the proof of login; it holds the user id
  createToken(userId: string) {
    return jwt.sign({}, this.secret, { subject: userId, expiresIn: '7d' });
  }

  readToken(token: string) {
    try {
      const data = jwt.verify(token, this.secret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
      return data.sub!;
    } catch {
      throw new AppError(401, 'Please log in');
    }
  }
}

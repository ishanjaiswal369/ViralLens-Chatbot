import { CookieOptions, Request, Response } from 'express';
import { Cradle } from '../../container.js';
import { User } from '../../models/User.js';
import { loginRequest, registerRequest } from '../requests/authRequests.js';

export class AuthController {
  private authService: Cradle['authService'];
  private cookie: CookieOptions;

  constructor({ authService, env }: Cradle) {
    this.authService = authService;
    this.cookie = {
      httpOnly: true, // JavaScript in the browser cannot read it
      sameSite: 'lax', // other websites cannot send it with their forms
      secure: env.NODE_ENV === 'production', // https only in production
    };
  }

  async register(req: Request, res: Response) {
    const { email, password } = registerRequest.parse(req.body);
    const user = await this.authService.register(email, password);
    this.sendLogin(res.status(201), user);
  }

  async login(req: Request, res: Response) {
    const { email, password } = loginRequest.parse(req.body);
    const user = await this.authService.login(email, password);
    this.sendLogin(res, user);
  }

  async logout(req: Request, res: Response) {
    res.clearCookie('token', this.cookie).status(204).end();
  }

  async me(req: Request, res: Response) {
    const user = await this.authService.getUser(req.userId!);
    res.json({ user });
  }

  private sendLogin(res: Response, user: User) {
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    const token = this.authService.createToken(user.id);
    res.cookie('token', token, { ...this.cookie, maxAge: sevenDays }).json({ user });
  }
}

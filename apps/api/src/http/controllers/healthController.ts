import { Request, Response } from 'express';
import { Cradle } from '../../container.js';

export class HealthController {
  private healthService: Cradle['healthService'];

  constructor({ healthService }: Cradle) {
    this.healthService = healthService;
  }

  async show(req: Request, res: Response) {
    const health = await this.healthService.check();
    res.status(health.ok ? 200 : 503).json(health);
  }
}

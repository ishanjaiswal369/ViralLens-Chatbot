import { makeClassInvoker } from 'awilix-express';
import { Router } from 'express';
import { HealthController } from '../http/controllers/healthController.js';

export const routes = Router();

const health = makeClassInvoker(HealthController);

routes.get('/health', health('show'));

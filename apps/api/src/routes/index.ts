// All URLs of the app (like Laravel's routes/api.php).
import { makeClassInvoker } from 'awilix-express';
import { Router } from 'express';
import { AuthController } from '../http/controllers/authController.js';
import { HealthController } from '../http/controllers/healthController.js';
import { auth } from '../http/middleware/auth.js';
import { authRateLimit } from '../http/middleware/authRateLimit.js';

export function createRoutes() {
  const routes = Router();
  const healthController = makeClassInvoker(HealthController);
  const authController = makeClassInvoker(AuthController);
  const limit = authRateLimit();

  routes.get('/health', healthController('show'));

  routes.post('/auth/register', limit, authController('register'));
  routes.post('/auth/login', limit, authController('login'));
  routes.post('/auth/logout', authController('logout'));
  routes.get('/auth/me', auth, authController('me'));

  return routes;
}

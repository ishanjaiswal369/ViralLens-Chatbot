// All URLs of the app (like Laravel's routes/api.php).
import { makeClassInvoker } from 'awilix-express';
import { Router } from 'express';
import { Env } from '../config/env.js';
import { AuthController } from '../http/controllers/authController.js';
import { DocumentController } from '../http/controllers/documentController.js';
import { HealthController } from '../http/controllers/healthController.js';
import { auth } from '../http/middleware/auth.js';
import { authRateLimit } from '../http/middleware/authRateLimit.js';
import { uploadFile } from '../http/middleware/upload.js';

export function createRoutes(env: Env) {
  const routes = Router();
  const healthController = makeClassInvoker(HealthController);
  const authController = makeClassInvoker(AuthController);
  const documentController = makeClassInvoker(DocumentController);
  const limit = authRateLimit();
  const upload = uploadFile(env.MAX_UPLOAD_MB);

  routes.get('/health', healthController('show'));

  routes.post('/auth/register', limit, authController('register'));
  routes.post('/auth/login', limit, authController('login'));
  routes.post('/auth/logout', authController('logout'));
  routes.get('/auth/me', auth, authController('me'));

  routes.get('/documents', auth, documentController('index'));
  routes.post('/documents', auth, upload, documentController('store'));
  routes.get('/documents/:id', auth, documentController('show'));
  routes.delete('/documents/:id', auth, documentController('destroy'));
  routes.post('/documents/:id/versions', auth, upload, documentController('storeVersion'));

  return routes;
}

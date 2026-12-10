// All URLs of the app (like Laravel's routes/api.php).
import { Router } from 'express';
import { env } from '../config/env.js';
import * as authController from '../http/controllers/authController.js';
import * as chatController from '../http/controllers/chatController.js';
import * as documentController from '../http/controllers/documentController.js';
import * as healthController from '../http/controllers/healthController.js';
import { auth } from '../http/middleware/auth.js';
import { authRateLimit, chatRateLimit } from '../http/middleware/rateLimits.js';
import { uploadFile } from '../http/middleware/upload.js';

export function createRoutes() {
  const routes = Router();
  const limit = authRateLimit();
  const upload = uploadFile(env.MAX_UPLOAD_MB);

  routes.get('/health', healthController.show);

  routes.post('/auth/register', limit, authController.register);
  routes.post('/auth/login', limit, authController.login);
  routes.post('/auth/logout', authController.logout);
  routes.get('/auth/me', auth, authController.me);

  routes.get('/documents', auth, documentController.index);
  routes.post('/documents', auth, upload, documentController.store);
  routes.get('/documents/:id', auth, documentController.show);
  routes.delete('/documents/:id', auth, documentController.destroy);
  routes.post('/documents/:id/versions', auth, upload, documentController.storeVersion);

  routes.post('/chat', auth, chatRateLimit(), chatController.store);
  routes.get('/messages', auth, chatController.index);

  return routes;
}

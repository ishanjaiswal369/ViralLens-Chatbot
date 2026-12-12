// All URLs of the app (like Laravel's routes/api.php).
import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import * as authController from '../http/controllers/authController.js';
import * as chatController from '../http/controllers/chatController.js';
import * as documentController from '../http/controllers/documentController.js';
import * as healthController from '../http/controllers/healthController.js';
import { auth } from '../http/middleware/auth.js';
import { authRateLimit, chatRateLimit, uploadRateLimit } from '../http/middleware/rateLimits.js';

export function createRoutes() {
  const routes = Router();
  const limit = authRateLimit();
  const uploadLimit = uploadRateLimit(); // one count for both upload routes
  // reads one file from the form field "file" and keeps it in memory
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 0 },
    defParamCharset: 'utf8', // keeps non-English file names readable
  }).single('file');

  routes.get('/health', healthController.show);

  routes.post('/auth/register', limit, authController.register);
  routes.post('/auth/login', limit, authController.login);
  routes.post('/auth/logout', authController.logout);
  routes.get('/auth/me', auth, authController.me);

  routes.get('/documents', auth, documentController.index);
  routes.post('/documents', auth, uploadLimit, upload, documentController.store);
  routes.get('/documents/:id', auth, documentController.show);
  routes.delete('/documents/:id', auth, documentController.destroy);
  routes.post(
    '/documents/:id/versions',
    auth,
    uploadLimit,
    upload,
    documentController.storeVersion,
  );

  routes.post('/chat', auth, chatRateLimit(), chatController.store);
  routes.get('/messages', auth, chatController.index);

  return routes;
}

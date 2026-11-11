import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import * as device from '../controllers/deviceController.js';
import * as filesCtl from '../controllers/filesController.js';
import * as lib from '../controllers/libraryController.js';
import { requireAuth, requireAdmin, requireFileAccess } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { authLimiter } from '../middleware/rateLimits.js';

const r = Router();

// Auth
r.get('/auth/config', auth.authConfig);
r.post('/auth/google', authLimiter, auth.googleLogin);
r.post('/auth/register', authLimiter, auth.register);
r.post('/auth/login', authLimiter, auth.login);
r.get('/auth/me', requireAuth, auth.me);
r.post('/auth/logout', requireAuth, auth.logout);
r.patch('/auth/me', requireAuth, auth.updateProfile);
r.post('/auth/password', requireAuth, authLimiter, auth.changePassword);

// Device
r.get('/device/status', requireAuth, device.status);
r.get('/device/storage', requireAuth, device.storage);
r.get('/device/info', requireAuth, device.info);
r.get('/device/config', requireAuth, device.getConfig);
r.patch('/device/config', requireAuth, requireAdmin, device.updateConfig);

// Files
r.get('/files', requireAuth, filesCtl.list);
r.get('/files/details', requireAuth, filesCtl.details);
r.get('/files/search', requireAuth, filesCtl.search);
r.get('/files/text', requireAuth, filesCtl.text);
r.get('/files/limits', requireAuth, filesCtl.limits);
r.post('/files/upload', requireAuth, uploadMiddleware, filesCtl.upload);
r.post('/files/link', requireAuth, filesCtl.link);
r.get('/files/download', requireFileAccess, filesCtl.download);
r.post('/files/folder', requireAuth, filesCtl.createFolder);
r.patch('/files/rename', requireAuth, filesCtl.rename);
r.delete('/files', requireAuth, filesCtl.remove);

// Library
r.get('/recent', requireAuth, lib.recent);
r.get('/uploads', requireAuth, lib.uploads);
r.get('/starred', requireAuth, lib.starredList);
r.post('/starred', requireAuth, lib.star);
r.delete('/starred/:id', requireAuth, lib.unstar);

// Trash
r.get('/trash', requireAuth, lib.trashList);
r.post('/trash/restore', requireAuth, lib.trashRestore);
r.delete('/trash/:id', requireAuth, lib.trashDeleteOne);
r.delete('/trash', requireAuth, lib.trashEmpty);

export default r;

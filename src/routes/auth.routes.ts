import express from 'express';
import { getMe, login, logout, register } from '../controllers/index.js';
import { authContextMiddleware, createRateLimiter } from '../middleware/index.js';

const router = express.Router();

const authLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
  message: 'Too many authentication attempts. Please try again shortly.',
});

// Public auth endpoints
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/logout', logout);

// Authenticated user profile endpoint
router.get('/me', authContextMiddleware, getMe);

export default router;

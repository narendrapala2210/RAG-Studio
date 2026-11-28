import { Request, Response } from 'express';
import { z } from 'zod';
import { cryptoService } from '../services/auth/crypto.service.js';
import { userStore } from '../services/auth/user.store.js';

const registerSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must not exceed 30 characters')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and dashes'),
  email: z.string().email('Please provide a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  displayName: z.string().max(50).optional(),
});

const loginSchema = z.object({
  identifier: z.string().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});

export async function register(req: Request, res: Response) {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid registration data',
      });
    }

    const { username, email, password, displayName } = parsed.data;

    // Check if user already exists
    const existingUser = await userStore.findByUsername(username);
    if (existingUser) {
      return res.status(409).json({ error: `Username '${username}' is already in use.` });
    }
    const existingEmail = await userStore.findByEmail(email);
    if (existingEmail) {
      return res.status(409).json({ error: `Email '${email}' is already registered.` });
    }

    // Hash password with salt
    const { hash, salt } = cryptoService.hashPassword(password);

    // Persist new user
    const newUser = await userStore.createUser({
      username,
      email,
      displayName: displayName || username,
      passwordHash: hash,
      salt,
    });

    // Generate JWT token
    const token = cryptoService.signToken({
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
    });

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      token,
      user: newUser,
    });
  } catch (err: any) {
    console.error('[Auth:Register] Error:', err);
    return res.status(500).json({ error: err.message || 'Registration failed' });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid login credentials format',
      });
    }

    const { identifier, password } = parsed.data;

    // Support logging in via username or email
    let user = await userStore.findByUsername(identifier);
    if (!user) {
      user = await userStore.findByEmail(identifier);
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    // Verify password hash
    const isValid = cryptoService.verifyPassword(password, user.passwordHash, user.salt);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    // Update last login
    await userStore.updateLastLogin(user.id);

    // Issue JWT token
    const token = cryptoService.signToken({
      userId: user.id,
      username: user.username,
      email: user.email,
    });

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      token,
      user: userStore.toSafeUser(user),
    });
  } catch (err: any) {
    console.error('[Auth:Login] Error:', err);
    return res.status(500).json({ error: err.message || 'Login failed' });
  }
}

export async function getMe(req: Request, res: Response) {
  try {
    const userId = req.userContext?.userId;
    if (!userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const user = await userStore.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    return res.status(200).json({
      success: true,
      user: userStore.toSafeUser(user),
    });
  } catch (err: any) {
    console.error('[Auth:Me] Error:', err);
    return res.status(500).json({ error: err.message || 'Failed to fetch user profile' });
  }
}

export async function logout(req: Request, res: Response) {
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
}

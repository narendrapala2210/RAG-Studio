import crypto from 'node:crypto';
import { appConfig } from '../../config';

export interface JWTPayload {
  userId: string;
  username: string;
  email?: string;
  role?: string;
  iat?: number;
  exp?: number;
}

export class CryptoService {
  private secret: string;

  constructor() {
    this.secret = appConfig.auth.jwtSecret;
  }

  /**
   * Hashes a password using Node.js scrypt with a unique random 16-byte salt
   */
  hashPassword(password: string): { hash: string; salt: string } {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return { hash, salt };
  }

  /**
   * Verifies a password against stored hash and salt using timing-safe comparison
   */
  verifyPassword(password: string, storedHash: string, salt: string): boolean {
    try {
      const calculatedHash = crypto.scryptSync(password, salt, 64).toString('hex');
      const hashBuffer = Buffer.from(storedHash, 'hex');
      const calcBuffer = Buffer.from(calculatedHash, 'hex');

      if (hashBuffer.length !== calcBuffer.length) {
        return false;
      }

      return crypto.timingSafeEqual(hashBuffer, calcBuffer);
    } catch {
      return false;
    }
  }

  /**
   * Signs a JWT token using HMAC-SHA256 (HS256)
   */
  signToken(payload: Omit<JWTPayload, 'iat' | 'exp'>, expiresInSeconds?: number): string {
    const now = Math.floor(Date.now() / 1000);
    const exp = now + (expiresInSeconds || appConfig.auth.jwtExpiresInSeconds);

    const fullPayload: JWTPayload = {
      ...payload,
      iat: now,
      exp,
    };

    const header = { alg: 'HS256', typ: 'JWT' };
    const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
    const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');

    const signature = crypto
      .createHmac('sha256', this.secret)
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest('base64url');

    return `${encodedHeader}.${encodedPayload}.${signature}`;
  }

  /**
   * Verifies and decodes a JWT token using HMAC-SHA256
   */
  verifyToken(token: string): JWTPayload | null {
    try {
      const parts = token.trim().split('.');
      if (parts.length !== 3) {
        return null;
      }

      const [encodedHeader, encodedPayload, signature] = parts;

      // Verify signature
      const expectedSignature = crypto
        .createHmac('sha256', this.secret)
        .update(`${encodedHeader}.${encodedPayload}`)
        .digest('base64url');

      const sigBuffer = Buffer.from(signature);
      const expectedBuffer = Buffer.from(expectedSignature);

      if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
        return null;
      }

      // Decode payload
      const payloadJson = Buffer.from(encodedPayload, 'base64url').toString('utf-8');
      const payload: JWTPayload = JSON.parse(payloadJson);

      // Check expiration
      if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
        return null;
      }

      return payload;
    } catch {
      return null;
    }
  }
}

export const cryptoService = new CryptoService();

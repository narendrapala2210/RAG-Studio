import { describe, expect, it } from 'vitest';
import { CryptoService } from '../../src/services/auth';

describe('Unit: Crypto & JWT Security Service', () => {
  const cryptoService = new CryptoService();

  describe('Password Hashing with Scrypt', () => {
    it('should generate high-entropy unique salt and hash', () => {
      const password = 'SuperSecretPassword_2026!';
      const res1 = cryptoService.hashPassword(password);
      const res2 = cryptoService.hashPassword(password);

      expect(res1.salt).toHaveLength(32); // 16 bytes hex
      expect(res1.hash.length).toBeGreaterThan(60);
      // Even with same password, two hashes must have different salts
      expect(res1.salt).not.toBe(res2.salt);
      expect(res1.hash).not.toBe(res2.hash);
    });

    it('should correctly verify valid password against hash and salt', () => {
      const password = 'CorrectPassword#1';
      const { hash, salt } = cryptoService.hashPassword(password);

      const isValid = cryptoService.verifyPassword(password, hash, salt);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', () => {
      const password = 'CorrectPassword#1';
      const { hash, salt } = cryptoService.hashPassword(password);

      const isInvalid = cryptoService.verifyPassword('WrongPassword#1', hash, salt);
      expect(isInvalid).toBe(false);
    });
  });

  describe('Native JWT Lifecycle & Tamper Resistance', () => {
    const payload = {
      userId: 'usr_test999',
      username: 'securitytester',
      email: 'tester@security.com',
    };

    it('should create valid 3-part base64url JWT', () => {
      const token = cryptoService.signToken(payload, 3600);
      const parts = token.split('.');
      expect(parts).toHaveLength(3);
    });

    it('should successfully verify and extract claims from valid JWT', () => {
      const token = cryptoService.signToken(payload, 3600);
      const verified = cryptoService.verifyToken(token);

      expect(verified).not.toBeNull();
      expect(verified?.userId).toBe('usr_test999');
      expect(verified?.username).toBe('securitytester');
      expect(verified?.exp).toBeGreaterThan(Date.now() / 1000);
    });

    it('should reject tampered token signatures', () => {
      const token = cryptoService.signToken(payload, 3600);
      // Alter signature portion
      const tampered = token.slice(0, -6) + 'abcdef';
      const verified = cryptoService.verifyToken(tampered);

      expect(verified).toBeNull();
    });

    it('should reject expired tokens', () => {
      // Create token expired 60 seconds ago
      const expiredToken = cryptoService.signToken(payload, -60);
      const verified = cryptoService.verifyToken(expiredToken);

      expect(verified).toBeNull();
    });
  });
});

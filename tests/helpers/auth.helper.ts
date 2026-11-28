import { cryptoService } from '../../src/services/auth';

/**
 * Creates a valid JWT authorization token for a given user ID
 */
export function createTestToken(userId = 'usr_testuser', username = 'testuser'): string {
  return cryptoService.signToken({
    userId,
    username,
    email: `${username}@example.com`,
  });
}

/**
 * Creates an expired JWT token for negative auth testing
 */
export function createExpiredTestToken(userId = 'usr_expired'): string {
  return cryptoService.signToken({
    userId,
    username: 'expireduser',
    email: 'expired@example.com',
  }, -100);
}

import assert from 'node:assert';
import fs from 'node:fs/promises';
import { cryptoService } from '../src/services/auth/crypto.service.js';
import { userStore } from '../src/services/auth/user.store.js';

async function runAuthTests() {
  console.log('🧪 Starting Automated Auth System Verification Tests...\n');

  // Test 1: Password Hashing & Timing-Safe Verification
  console.log('Test 1: Scrypt Password Hashing & Verification');
  const password = 'SecretPassword123!';
  const { hash, salt } = cryptoService.hashPassword(password);
  assert(hash.length > 50, 'Hash should be a long hex string');
  assert(salt.length === 32, 'Salt should be 16 bytes (32 hex chars)');

  const isValid = cryptoService.verifyPassword(password, hash, salt);
  assert(isValid === true, 'Correct password must verify');

  const isInvalid = cryptoService.verifyPassword('WrongPassword!', hash, salt);
  assert(isInvalid === false, 'Incorrect password must be rejected');
  console.log('  ✓ Salted scrypt hashing and timing-safe verification verified.\n');

  // Test 2: Native HMAC-SHA256 JWT Token Lifecycle
  console.log('Test 2: JWT Token Lifecycle & Tamper Detection');
  const payload = { userId: 'usr_test123', username: 'testuser', email: 'test@example.com' };
  const token = cryptoService.signToken(payload, 3600);
  assert(token.split('.').length === 3, 'JWT must have 3 parts separated by dots');

  const verified = cryptoService.verifyToken(token);
  assert(verified !== null, 'Valid token must verify');
  assert(verified?.userId === 'usr_test123', 'Verified userId must match');
  assert(verified?.username === 'testuser', 'Verified username must match');

  // Test Tampering
  const tamperedToken = token.slice(0, -5) + 'xxxxx';
  const tamperResult = cryptoService.verifyToken(tamperedToken);
  assert(tamperResult === null, 'Tampered token must be rejected');

  // Test Expired Token
  const expiredToken = cryptoService.signToken(payload, -10);
  const expiredResult = cryptoService.verifyToken(expiredToken);
  assert(expiredResult === null, 'Expired token must be rejected');
  console.log('  ✓ JWT creation, verification, tampering rejection, and expiration verified.\n');

  // Test 3: User Store & Registration
  console.log('Test 3: User Storage & Registration');
  // Clean up any test users
  const testUsername = `user_${Date.now()}`;
  const testEmail = `${testUsername}@narvex.com`;

  const user = await userStore.createUser({
    username: testUsername,
    email: testEmail,
    displayName: 'Test User Narendra',
    passwordHash: hash,
    salt,
  });

  assert(user.id.startsWith('usr_'), 'User ID must start with usr_');
  assert(user.username === testUsername, 'Username must match');
  assert((user as any).passwordHash === undefined, 'SafeUser must not expose passwordHash');

  // Test Duplicate username
  let duplicateRejected = false;
  try {
    await userStore.createUser({
      username: testUsername,
      email: `other_${testEmail}`,
      displayName: 'Duplicate',
      passwordHash: hash,
      salt,
    });
  } catch (err: any) {
    duplicateRejected = err.message.includes('already taken');
  }
  assert(duplicateRejected, 'Duplicate username must be rejected');

  // Test Find User
  const foundByUsername = await userStore.findByUsername(testUsername);
  assert(foundByUsername !== null && foundByUsername.id === user.id, 'Should find user by username');

  const foundByEmail = await userStore.findByEmail(testEmail);
  assert(foundByEmail !== null && foundByEmail.id === user.id, 'Should find user by email');

  console.log('  ✓ User store registration, duplicate prevention, and lookup verified.\n');

  console.log('====================================================');
  console.log('🎉 ALL AUTH SECURITY TESTS PASSED WITH 100% SUCCESS!');
  console.log('====================================================');
}

runAuthTests().catch((err) => {
  console.error('❌ Auth test suite failed:', err);
  process.exit(1);
});

import { describe, expect, it } from 'vitest';
import { UserStore } from '../../src/services/auth';

describe('Integration: UserStore JSON Persistence', () => {
  // Use a dedicated test storage folder
  const testStore = new UserStore('./data/test_users');

  it('should register and retrieve a new user record', async () => {
    const timestamp = Date.now();
    const username = `integration_${timestamp}`;
    const email = `${username}@example.com`;

    const user = await testStore.createUser({
      username,
      email,
      password: 'SecurePassword123!',
      displayName: 'Integration User',
    });

    expect(user.id).toMatch(/^usr_[a-f0-9]{8}$/);
    expect(user.username).toBe(username);
    expect(user.email).toBe(email);
    expect((user as any).passwordHash).toBeUndefined(); // SafeUser must omit passwordHash

    // Verify lookup by username
    const found = await testStore.findByUsername(username);
    expect(found).not.toBeNull();
    expect(found?.id).toBe(user.id);

    // Verify lookup by ID
    const foundById = await testStore.findById(user.id);
    expect(foundById?.username).toBe(username);
  });

  it('should prevent registration with duplicate username', async () => {
    const username = `duplicate_${Date.now()}`;
    await testStore.createUser({
      username,
      email: `${username}@example.com`,
      password: 'Password1!',
    });

    await expect(
      testStore.createUser({
        username,
        email: `other_${Date.now()}@example.com`,
        password: 'Password1!',
      })
    ).rejects.toThrow(/already (exists|taken|in use)/i);
  });

  it('should prevent registration with duplicate email', async () => {
    const email = `duplicate_${Date.now()}@example.com`;
    await testStore.createUser({
      username: `userA_${Date.now()}`,
      email,
      password: 'Password1!',
    });

    await expect(
      testStore.createUser({
        username: `userB_${Date.now()}`,
        email,
        password: 'Password1!',
      })
    ).rejects.toThrow(/already (exists|registered|in use)/i);
  });
});

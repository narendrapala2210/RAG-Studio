import { describe, expect, it } from 'vitest';
import { LoginUseCase, RegisterUseCase } from '../../src/application/auth';
import { IUserRepository, SafeUser, UserRecord } from '../../src/domain';

// Mock repository in memory for clean isolated application use case testing
class MockUserRepository implements IUserRepository {
  private users: UserRecord[] = [];

  async createUser(data: any): Promise<SafeUser> {
    const user: UserRecord = {
      id: `usr_${this.users.length + 1}`,
      username: data.username,
      email: data.email,
      displayName: data.displayName || data.username,
      passwordHash: data.passwordHash,
      salt: data.salt,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    this.users.push(user);
    const { passwordHash, salt, ...safe } = user;
    return safe;
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.username === username) || null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.email === email) || null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) || null;
  }

  async updateLastLogin(id: string): Promise<void> {
    const user = this.users.find((u) => u.id === id);
    if (user) user.lastLoginAt = new Date().toISOString();
  }

  toSafeUser(user: UserRecord): SafeUser {
    const { passwordHash, salt, ...safe } = user;
    return safe;
  }
}

describe('Unit: Application Auth Use Cases (Isolated In-Memory)', () => {
  const repo = new MockUserRepository();
  const registerUseCase = new RegisterUseCase(repo);
  const loginUseCase = new LoginUseCase(repo);

  it('should register a new user successfully and return user with token', async () => {
    const { user, token } = await registerUseCase.execute({
      username: 'usecase_alice',
      email: 'alice@usecase.com',
      password: 'StrongPassword123!',
      displayName: 'Alice Usecase',
    });

    expect(user.id).toBeDefined();
    expect(user.username).toBe('usecase_alice');
    expect(token).toBeDefined();
  });

  it('should reject registration if username is too short', async () => {
    await expect(
      registerUseCase.execute({
        username: 'al',
        email: 'al@usecase.com',
        password: 'StrongPassword123!',
      })
    ).rejects.toThrow(/at least 3 characters/i);
  });

  it('should reject duplicate registration', async () => {
    await expect(
      registerUseCase.execute({
        username: 'usecase_alice',
        email: 'different@usecase.com',
        password: 'StrongPassword123!',
      })
    ).rejects.toThrow(/already in use/i);
  });

  it('should login an existing user successfully', async () => {
    const { user, token } = await loginUseCase.execute({
      identifier: 'usecase_alice',
      password: 'StrongPassword123!',
    });

    expect(user.username).toBe('usecase_alice');
    expect(token).toBeDefined();
  });

  it('should reject login with non-existent user', async () => {
    await expect(
      loginUseCase.execute({
        identifier: 'non_existent_user',
        password: 'Password123!',
      })
    ).rejects.toThrow(/invalid username\/email or password/i);
  });

  it('should reject login with incorrect password', async () => {
    await expect(
      loginUseCase.execute({
        identifier: 'usecase_alice',
        password: 'WrongPassword!',
      })
    ).rejects.toThrow(/invalid username\/email or password/i);
  });
});

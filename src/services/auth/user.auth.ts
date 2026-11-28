import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface UserRecord {
  id: string;               // usr_8hex
  username: string;         // lowercase unique
  email: string;            // lowercase unique
  displayName: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  lastLoginAt: string;
}

export type SafeUser = Omit<UserRecord, 'passwordHash' | 'salt'>;

export class UserStore {
  private filePath: string;
  private users: UserRecord[] = [];
  private initialized = false;

  constructor(storageDir = './data') {
    this.filePath = path.join(storageDir, 'users.json');
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    try {
      const dir = path.dirname(this.filePath);
      await fs.mkdir(dir, { recursive: true });
      try {
        const raw = await fs.readFile(this.filePath, 'utf-8');
        this.users = JSON.parse(raw);
      } catch {
        this.users = [];
        await fs.writeFile(this.filePath, JSON.stringify(this.users, null, 2));
      }
      this.initialized = true;
    } catch (err: any) {
      console.error('Failed to initialize UserStore:', err);
      throw err;
    }
  }

  private async save(): Promise<void> {
    await fs.writeFile(this.filePath, JSON.stringify(this.users, null, 2));
  }

  async createUser(data: {
    username: string;
    email: string;
    displayName: string;
    passwordHash: string;
    salt: string;
  }): Promise<SafeUser> {
    await this.init();

    const normalizedUsername = data.username.toLowerCase().trim();
    const normalizedEmail = data.email.toLowerCase().trim();

    if (this.users.some((u) => u.username === normalizedUsername)) {
      throw new Error(`Username '${data.username}' is already taken.`);
    }
    if (this.users.some((u) => u.email === normalizedEmail)) {
      throw new Error(`Email '${data.email}' is already registered.`);
    }

    const now = new Date().toISOString();
    const newUser: UserRecord = {
      id: `usr_${crypto.randomUUID().slice(0, 8)}`,
      username: normalizedUsername,
      email: normalizedEmail,
      displayName: data.displayName ? data.displayName.trim() : data.username,
      passwordHash: data.passwordHash,
      salt: data.salt,
      createdAt: now,
      lastLoginAt: now,
    };

    this.users.push(newUser);
    await this.save();

    return this.toSafeUser(newUser);
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    await this.init();
    const normalized = username.toLowerCase().trim();
    return this.users.find((u) => u.username === normalized) || null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    await this.init();
    const normalized = email.toLowerCase().trim();
    return this.users.find((u) => u.email === normalized) || null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    await this.init();
    return this.users.find((u) => u.id === id) || null;
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.init();
    const user = this.users.find((u) => u.id === id);
    if (user) {
      user.lastLoginAt = new Date().toISOString();
      await this.save();
    }
  }

  toSafeUser(user: UserRecord): SafeUser {
    const { passwordHash, salt, ...safe } = user;
    return safe;
  }
}

export const userStore = new UserStore();

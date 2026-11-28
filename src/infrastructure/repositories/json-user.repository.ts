import { IUserRepository, SafeUser, UserRecord } from '../../domain';
import { UserStore } from '../../services/auth/user.auth';

export class JsonUserRepository implements IUserRepository {
  private store: UserStore;

  constructor(storageDir = './data') {
    this.store = new UserStore(storageDir);
  }

  async createUser(data: {
    username: string;
    email: string;
    displayName?: string;
    passwordHash: string;
    salt: string;
  }): Promise<SafeUser> {
    return this.store.createUser({
      ...data,
      displayName: data.displayName || data.username,
    });
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    return this.store.findByUsername(username);
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.store.findByEmail(email);
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.store.findById(id);
  }

  async updateLastLogin(id: string): Promise<void> {
    return this.store.updateLastLogin(id);
  }

  toSafeUser(user: UserRecord): SafeUser {
    return this.store.toSafeUser(user);
  }
}

export const jsonUserRepository = new JsonUserRepository();

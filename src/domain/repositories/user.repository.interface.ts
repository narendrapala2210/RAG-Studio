import { SafeUser, UserRecord } from '../models';

export interface IUserRepository {
  createUser(data: {
    username: string;
    email: string;
    displayName?: string;
    passwordHash: string;
    salt: string;
  }): Promise<SafeUser>;

  findByUsername(username: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  updateLastLogin(id: string): Promise<void>;
  toSafeUser(user: UserRecord): SafeUser;
}

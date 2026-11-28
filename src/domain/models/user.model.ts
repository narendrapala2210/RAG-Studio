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

export interface UserContext {
  userId: string;
}

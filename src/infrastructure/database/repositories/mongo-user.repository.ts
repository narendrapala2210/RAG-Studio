import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { IUserRepository, SafeUser, UserRecord } from '../../../domain';
import { JsonUserRepository } from '../../repositories/json-user.repository';
import { UserModel } from '../schemas/user.schema';

/**
 * Production-grade Mongoose implementation of IUserRepository
 * with automatic file-store resilience when MongoDB is offline.
 */
export class MongoUserRepository implements IUserRepository {
  private fallbackRepo: JsonUserRepository;

  constructor(storageDir = './data') {
    this.fallbackRepo = new JsonUserRepository(storageDir);
  }

  private isConnected(): boolean {
    return mongoose.connection.readyState === 1;
  }

  async createUser(data: {
    username: string;
    email: string;
    displayName?: string;
    passwordHash: string;
    salt: string;
  }): Promise<SafeUser> {
    if (!this.isConnected()) {
      return this.fallbackRepo.createUser(data);
    }

    const normalizedUsername = data.username.toLowerCase().trim();
    const normalizedEmail = data.email.toLowerCase().trim();

    // Check duplicate username or email
    const existing = await UserModel.findOne({
      $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
    }).lean();

    if (existing) {
      if (existing.username === normalizedUsername) {
        throw new Error(`Username '${data.username}' is already in use.`);
      }
      throw new Error(`Email '${data.email}' is already registered.`);
    }

    const userId = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const userDoc = await UserModel.create({
      userId,
      username: normalizedUsername,
      email: normalizedEmail,
      displayName: data.displayName?.trim() || data.username,
      passwordHash: data.passwordHash,
      salt: data.salt,
      lastLoginAt: new Date(),
    });

    return this.toSafeUser({
      id: userDoc.userId,
      username: userDoc.username,
      email: userDoc.email,
      displayName: userDoc.displayName,
      passwordHash: userDoc.passwordHash,
      salt: userDoc.salt,
      createdAt: userDoc.createdAt.toISOString(),
      lastLoginAt: userDoc.lastLoginAt.toISOString(),
    });
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    if (!this.isConnected()) {
      return this.fallbackRepo.findByUsername(username);
    }

    const doc = await UserModel.findOne({ username: username.toLowerCase().trim() }).lean();
    if (!doc) return null;

    return {
      id: doc.userId,
      username: doc.username,
      email: doc.email,
      displayName: doc.displayName,
      passwordHash: doc.passwordHash,
      salt: doc.salt,
      createdAt: (doc as any).createdAt ? (doc as any).createdAt.toISOString() : new Date().toISOString(),
      lastLoginAt: (doc as any).lastLoginAt ? (doc as any).lastLoginAt.toISOString() : new Date().toISOString(),
    };
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    if (!this.isConnected()) {
      return this.fallbackRepo.findByEmail(email);
    }

    const doc = await UserModel.findOne({ email: email.toLowerCase().trim() }).lean();
    if (!doc) return null;

    return {
      id: doc.userId,
      username: doc.username,
      email: doc.email,
      displayName: doc.displayName,
      passwordHash: doc.passwordHash,
      salt: doc.salt,
      createdAt: (doc as any).createdAt ? (doc as any).createdAt.toISOString() : new Date().toISOString(),
      lastLoginAt: (doc as any).lastLoginAt ? (doc as any).lastLoginAt.toISOString() : new Date().toISOString(),
    };
  }

  async findById(id: string): Promise<UserRecord | null> {
    if (!this.isConnected()) {
      return this.fallbackRepo.findById(id);
    }

    const doc = await UserModel.findOne({ userId: id }).lean();
    if (!doc) return null;

    return {
      id: doc.userId,
      username: doc.username,
      email: doc.email,
      displayName: doc.displayName,
      passwordHash: doc.passwordHash,
      salt: doc.salt,
      createdAt: (doc as any).createdAt ? (doc as any).createdAt.toISOString() : new Date().toISOString(),
      lastLoginAt: (doc as any).lastLoginAt ? (doc as any).lastLoginAt.toISOString() : new Date().toISOString(),
    };
  }

  async updateLastLogin(id: string): Promise<void> {
    if (!this.isConnected()) {
      return this.fallbackRepo.updateLastLogin(id);
    }

    await UserModel.updateOne({ userId: id }, { $set: { lastLoginAt: new Date() } });
  }

  toSafeUser(user: UserRecord): SafeUser {
    const { passwordHash, salt, ...safe } = user;
    return safe;
  }
}

export const mongoUserRepository = new MongoUserRepository();

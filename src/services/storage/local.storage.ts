import fs from 'node:fs/promises';
import path from 'node:path';
import { StorageService } from './storage.interface.js';

export class LocalStorageService implements StorageService {
  name = 'local-fs';
  private baseDir: string;

  constructor(baseDir = './uploads') {
    this.baseDir = path.resolve(baseDir);
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true });
  }

  async saveFile(key: string, data: Buffer): Promise<string> {
    await this.ensureDir();
    const safeKey = path.basename(key);
    const dest = path.join(this.baseDir, safeKey);
    await fs.writeFile(dest, data);
    return dest;
  }

  async getFile(key: string): Promise<Buffer> {
    const safeKey = path.basename(key);
    const dest = path.join(this.baseDir, safeKey);
    return await fs.readFile(dest);
  }

  async deleteFile(key: string): Promise<void> {
    const safeKey = path.basename(key);
    const dest = path.join(this.baseDir, safeKey);
    try {
      await fs.unlink(dest);
    } catch {}
  }

  getUrl(key: string): string {
    const safeKey = path.basename(key);
    return `/uploads/${safeKey}`;
  }
}

export const defaultStorage = new LocalStorageService();

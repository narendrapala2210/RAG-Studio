import { describe, expect, it } from 'vitest';
import { LocalStorageService } from '../../src/services/storage';

describe('Integration: LocalStorageService File Persistence', () => {
  const storage = new LocalStorageService('./uploads/test_storage');

  it('should store, read back, and delete a file buffer', async () => {
    const sampleContent = 'Test file contents for storage abstraction verification.';
    const buffer = Buffer.from(sampleContent, 'utf-8');
    const key = `test_file_${Date.now()}.txt`;

    // 1. Save file
    const savedPath = await storage.saveFile(key, buffer);
    expect(savedPath).toContain(key);

    // 2. Read file
    const retrieved = await storage.getFile(key);
    expect(retrieved.toString('utf-8')).toBe(sampleContent);

    // 3. Delete file
    await storage.deleteFile(key);
    await expect(storage.getFile(key)).rejects.toThrow();
  });
});

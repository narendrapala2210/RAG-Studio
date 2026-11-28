import { describe, expect, it } from 'vitest';
import {
  checkMongoHealth,
  mongoDocumentRepository,
  mongoUserRepository,
  MongoUserRepository,
  MongoDocumentRepository,
} from '../../src/infrastructure';

describe('Integration: Mongo Repositories & Resilience', () => {
  it('should provide health check reporting state gracefully', async () => {
    const health = await checkMongoHealth();
    expect(typeof health.ok).toBe('boolean');
    expect(typeof health.message).toBe('string');
  });

  it('should create and retrieve users via MongoUserRepository with resilience fallback', async () => {
    const timestamp = Date.now();
    const username = `mongouser_${timestamp}`;
    const email = `${username}@example.com`;

    const user = await mongoUserRepository.createUser({
      username,
      email,
      password: 'SecurePassword123!',
      displayName: 'Mongo Test User',
    });

    expect(user.id).toBeDefined();
    expect(user.username).toBe(username);
    expect(user.email).toBe(email);
    expect((user as any).passwordHash).toBeUndefined();

    // Verify lookup by username
    const foundByUsername = await mongoUserRepository.findByUsername(username);
    expect(foundByUsername).not.toBeNull();
    expect(foundByUsername?.username).toBe(username);

    // Verify lookup by id
    const foundById = await mongoUserRepository.findById(user.id);
    expect(foundById).not.toBeNull();
    expect(foundById?.id).toBe(user.id);
  });

  it('should handle document metadata lifecycle via MongoDocumentRepository gracefully', async () => {
    const docId = `doc_test_${Date.now()}`;
    const userId = `usr_test_${Date.now()}`;

    // Create document record
    const created = await mongoDocumentRepository.create({
      documentId: docId,
      userId,
      filename: 'test-doc.pdf',
      fileSize: 1024,
      mimeType: 'application/pdf',
      storageKey: '/tmp/test-doc.pdf',
      status: 'pending',
      vectorStore: 'qdrant',
    });

    expect(created).toBeDefined();

    // Update status
    await mongoDocumentRepository.updateStatus(docId, 'indexed', {
      chunksCount: 5,
      charCount: 2500,
      processingTimeMs: 120,
    });

    // Delete document record
    const deleted = await mongoDocumentRepository.delete(docId, userId);
    expect(deleted).toBe(true);
  });
});

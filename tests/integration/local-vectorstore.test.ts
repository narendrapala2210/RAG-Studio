import { describe, expect, it } from 'vitest';
import { LocalVectorStore } from '../../src/services/vectorstore';
import { DocumentChunk } from '../../src/types';

describe('Integration: LocalVectorStore Multi-User Isolation', () => {
  const store = new LocalVectorStore('./data/test_vectors.json');

  const aliceChunks: DocumentChunk[] = [
    {
      id: 'chunk_alice_1',
      documentId: 'doc_alice_secrets',
      userId: 'usr_alice_sec',
      filename: 'confidential_alice.txt',
      chunkIndex: 1,
      totalChunks: 1,
      text: 'Alice private keys and architectural encryption design.',
      vector: [0.9, 0.1, 0.0, 0.0],
    },
  ];

  const bobChunks: DocumentChunk[] = [
    {
      id: 'chunk_bob_1',
      documentId: 'doc_bob_notes',
      userId: 'usr_bob_sec',
      filename: 'notes_bob.txt',
      chunkIndex: 1,
      totalChunks: 1,
      text: 'Bob team meeting notes and marketing roadmap.',
      vector: [0.0, 0.0, 0.9, 0.1],
    },
  ];

  it('should initialize and insert chunks with vectors', async () => {
    await store.init(4);
    await store.upsertChunks(aliceChunks);
    await store.upsertChunks(bobChunks);

    const count = await store.count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  it('should retrieve nearest cosine match strictly isolated by userContext', async () => {
    await store.init(4);
    await store.upsertChunks(aliceChunks);
    await store.upsertChunks(bobChunks);

    // Alice searches using query vector close to Alice's vector [0.9, 0.1, 0.0, 0.0]
    const aliceQuery = [0.85, 0.15, 0.0, 0.0];
    const aliceResults = await store.search(aliceQuery, 2, { userId: 'usr_alice_sec' });

    expect(aliceResults.length).toBe(1);
    expect(aliceResults[0].chunk.id).toBe('chunk_alice_1');
    expect(aliceResults[0].score).toBeGreaterThan(0.9);

    // Bob searches using the exact same query vector -> MUST NOT leak Alice's chunk
    const bobResults = await store.search(aliceQuery, 2, { userId: 'usr_bob_sec' });
    // Should return either 0 results or only Bob's chunks, never Alice's
    const leaked = bobResults.some((r) => r.chunk.userId === 'usr_alice_sec');
    expect(leaked).toBe(false);
  });

  it('should delete all chunks belonging to a document', async () => {
    await store.init(4);
    await store.deleteDocument('doc_alice_secrets', 'usr_alice_sec');

    const searchAfterDelete = await store.search([0.9, 0.1, 0.0, 0.0], 2, { userId: 'usr_alice_sec' });
    expect(searchAfterDelete.length).toBe(0);
  });
});

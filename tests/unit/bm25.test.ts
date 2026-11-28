import { describe, expect, it } from 'vitest';
import { BM25Service } from '../../src/services/search';
import { DocumentChunk } from '../../src/types';

describe('Unit: BM25 Lexical Search Service', () => {
  const userAChunks: DocumentChunk[] = [
    {
      id: 'chunk_1',
      documentId: 'doc_1',
      userId: 'usr_alice',
      filename: 'network.md',
      chunkIndex: 1,
      totalChunks: 2,
      text: 'Kubernetes cluster failover and high availability configuration.',
    },
    {
      id: 'chunk_2',
      documentId: 'doc_1',
      userId: 'usr_alice',
      filename: 'network.md',
      chunkIndex: 2,
      totalChunks: 2,
      text: 'Distributed cache invalidation using Redis pub-sub channels.',
    },
  ];

  const userBChunks: DocumentChunk[] = [
    {
      id: 'chunk_3',
      documentId: 'doc_2',
      userId: 'usr_bob',
      filename: 'finance.md',
      chunkIndex: 1,
      totalChunks: 1,
      text: 'Quarterly financial report and revenue projections for Q4.',
    },
  ];

  it('should index and retrieve exact lexical matches with ranking score', () => {
    const bm25 = new BM25Service();
    bm25.indexChunks(userAChunks);

    const results = bm25.search('Kubernetes failover', 2, 'usr_alice');
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].chunk.id).toBe('chunk_1');
    expect(results[0].score).toBeGreaterThan(0);
    expect(results[0].chunk.text).toContain('Kubernetes');
  });

  it('should enforce user-level index isolation', () => {
    const bm25 = new BM25Service();
    bm25.indexChunks(userAChunks);
    bm25.indexChunks(userBChunks);

    // Alice queries about Kubernetes -> found
    const aliceResults = bm25.search('Kubernetes', 2, 'usr_alice');
    expect(aliceResults.length).toBe(1);

    // Bob queries about Kubernetes -> should NOT find Alice's document
    const bobResults = bm25.search('Kubernetes', 2, 'usr_bob');
    expect(bobResults.length).toBe(0);

    // Bob queries about finance -> found
    const bobFinance = bm25.search('revenue projections', 2, 'usr_bob');
    expect(bobFinance.length).toBe(1);
    expect(bobFinance[0].chunk.id).toBe('chunk_3');
  });

  it('should cleanly remove document chunks on removeDocument', () => {
    const bm25 = new BM25Service();
    bm25.indexChunks(userAChunks);

    bm25.removeDocument('doc_1', 'usr_alice');
    const results = bm25.search('Kubernetes', 'usr_alice', 2);
    expect(results.length).toBe(0);
  });
});

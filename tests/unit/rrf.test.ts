import { describe, expect, it } from 'vitest';
import { reciprocalRankFusion } from '../../src/services/search';
import { SearchResult } from '../../src/types';

describe('Unit: Reciprocal Rank Fusion (RRF)', () => {
  const denseResults: SearchResult[] = [
    {
      chunk: { id: 'chunk_A', documentId: 'doc_1', userId: 'user1', filename: 'docA.md', chunkIndex: 1, totalChunks: 1, text: 'Dense result 1' },
      score: 0.95,
    },
    {
      chunk: { id: 'chunk_B', documentId: 'doc_2', userId: 'user1', filename: 'docB.md', chunkIndex: 1, totalChunks: 1, text: 'Dense result 2' },
      score: 0.82,
    },
  ];

  const sparseResults: SearchResult[] = [
    {
      chunk: { id: 'chunk_B', documentId: 'doc_2', userId: 'user1', filename: 'docB.md', chunkIndex: 1, totalChunks: 1, text: 'Dense result 2' },
      score: 1.5,
    },
    {
      chunk: { id: 'chunk_C', documentId: 'doc_3', userId: 'user1', filename: 'docC.md', chunkIndex: 1, totalChunks: 1, text: 'Sparse result 3' },
      score: 0.9,
    },
  ];

  it('should rank items present in both dense and sparse higher (rank boost)', () => {
    const fused = reciprocalRankFusion(denseResults, sparseResults, 3, {
      k: 60,
      denseWeight: 0.6,
      sparseWeight: 0.4,
    });

    expect(fused.length).toBe(3);
    // chunk_B appears in both lists, so its combined RRF score should be highest!
    expect(fused[0].chunk.id).toBe('chunk_B');
    expect(fused[0].score).toBeGreaterThan(fused[1].score);
  });

  it('should respect topK limit parameter', () => {
    const fused = reciprocalRankFusion(denseResults, sparseResults, 1);
    expect(fused.length).toBe(1);
  });

  it('should handle empty sparse results gracefully', () => {
    const fused = reciprocalRankFusion(denseResults, [], 2);
    expect(fused.length).toBe(2);
    expect(fused[0].chunk.id).toBe('chunk_A');
  });

  it('should handle empty dense results gracefully', () => {
    const fused = reciprocalRankFusion([], sparseResults, 2);
    expect(fused.length).toBe(2);
    expect(fused[0].chunk.id).toBe('chunk_B');
  });
});

import { describe, expect, it } from 'vitest';
import { rerankerService } from '../../src/services/search/reranker.search';
import { SearchResult } from '../../src/types';

describe('Unit: Advanced RAG Reranker Service', () => {
  it('should compute higher cross interaction score for exact phrase match than partial match', () => {
    const query = 'enterprise database security policy';
    const docExact = 'This document covers the official enterprise database security policy for all cloud clusters.';
    const docPartial = 'Our enterprise has database engines deployed in clusters.';
    const docIrrelevant = 'The weather in the southern region is warm and sunny today.';

    const scoreExact = rerankerService.computeCrossScore(query, docExact);
    const scorePartial = rerankerService.computeCrossScore(query, docPartial);
    const scoreIrrelevant = rerankerService.computeCrossScore(query, docIrrelevant);

    expect(scoreExact).toBeGreaterThan(scorePartial);
    expect(scorePartial).toBeGreaterThan(scoreIrrelevant);
    expect(scoreIrrelevant).toBe(0);
  });

  it('should rerank and promote high-precision chunk over drift candidate', async () => {
    const query = 'zero retention logging rules';

    const candidates: SearchResult[] = [
      {
        chunk: {
          id: 'chunk_drift',
          documentId: 'doc_1',
          chunkIndex: 0,
          totalChunks: 1,
          text: 'General cloud retention rules and policies for archive logs and metrics storage.',
          filename: 'cloud.md',
        },
        score: 0.92, // High initial stage 1 vector score, but missing "zero retention"
      },
      {
        chunk: {
          id: 'chunk_exact',
          documentId: 'doc_2',
          chunkIndex: 0,
          totalChunks: 1,
          text: 'Under our strict compliance regime, zero retention logging rules must be applied immediately.',
          filename: 'compliance.md',
        },
        score: 0.70, // Lower initial stage 1 vector score, but exact phrase match
      },
    ];

    const reranked = await rerankerService.rerank(query, candidates, 2);

    expect(reranked).toHaveLength(2);
    // The exact phrase match should be boosted to the top rank
    expect(reranked[0].chunk.id).toBe('chunk_exact');
    expect(reranked[0].score).toBeGreaterThan(reranked[1].score);
  });

  it('should handle edge cases safely (empty candidates, single candidate, topK cutoff)', async () => {
    const emptyResult = await rerankerService.rerank('query', [], 4);
    expect(emptyResult).toEqual([]);

    const singleCandidate: SearchResult = {
      chunk: {
        id: 'chunk_1',
        documentId: 'doc_1',
        chunkIndex: 0,
        totalChunks: 1,
        text: 'Single chunk test text.',
        filename: 'test.md',
      },
      score: 0.5,
    };

    const singleResult = await rerankerService.rerank('query', [singleCandidate], 4);
    expect(singleResult).toHaveLength(1);
    expect(singleResult[0].chunk.id).toBe('chunk_1');

    // Test topK cutoff
    const threeCandidates: SearchResult[] = [
      { ...singleCandidate, chunk: { ...singleCandidate.chunk, id: 'c1' }, score: 0.4 },
      { ...singleCandidate, chunk: { ...singleCandidate.chunk, id: 'c2' }, score: 0.8 },
      { ...singleCandidate, chunk: { ...singleCandidate.chunk, id: 'c3' }, score: 0.6 },
    ];
    const top1 = await rerankerService.rerank('test text', threeCandidates, 1);
    expect(top1).toHaveLength(1);
  });
});

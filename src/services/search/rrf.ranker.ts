import { SearchResult } from '../../types/index.js';

export interface RRFOptions {
  k?: number; // Smoothing constant (standard default: 60)
  denseWeight?: number; // Weight for dense vector search (default: 0.6)
  sparseWeight?: number; // Weight for lexical BM25 search (default: 0.4)
}

export function reciprocalRankFusion(
  denseResults: SearchResult[],
  sparseResults: SearchResult[],
  limit = 4,
  options: RRFOptions = {}
): SearchResult[] {
  const k = options.k ?? 60;
  const denseWeight = options.denseWeight ?? 0.6;
  const sparseWeight = options.sparseWeight ?? 0.4;

  const scoreMap = new Map<string, { chunk: any; rrfScore: number; denseRank?: number; sparseRank?: number }>();

  // 1. Process Dense Vector Ranks
  for (let rank = 0; rank < denseResults.length; rank++) {
    const item = denseResults[rank];
    const chunkId = item.chunk.id;
    const contribution = denseWeight / (k + (rank + 1));

    if (!scoreMap.has(chunkId)) {
      scoreMap.set(chunkId, {
        chunk: item.chunk,
        rrfScore: contribution,
        denseRank: rank + 1,
      });
    } else {
      const existing = scoreMap.get(chunkId)!;
      existing.rrfScore += contribution;
      existing.denseRank = rank + 1;
    }
  }

  // 2. Process Sparse BM25 Ranks
  for (let rank = 0; rank < sparseResults.length; rank++) {
    const item = sparseResults[rank];
    const chunkId = item.chunk.id;
    const contribution = sparseWeight / (k + (rank + 1));

    if (!scoreMap.has(chunkId)) {
      scoreMap.set(chunkId, {
        chunk: item.chunk,
        rrfScore: contribution,
        sparseRank: rank + 1,
      });
    } else {
      const existing = scoreMap.get(chunkId)!;
      existing.rrfScore += contribution;
      existing.sparseRank = rank + 1;
    }
  }

  // 3. Sort by aggregated RRF score descending
  const merged = Array.from(scoreMap.values());
  merged.sort((a, b) => b.rrfScore - a.rrfScore);

  // Normalize scores to 0..1 for UI display
  const maxScore = merged.length > 0 ? merged[0].rrfScore : 1;

  return merged.slice(0, limit).map((m) => ({
    chunk: m.chunk,
    score: maxScore > 0 ? Math.round((m.rrfScore / maxScore) * 100) / 100 : 0,
  }));
}

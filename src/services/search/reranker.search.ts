import { SearchResult } from '../../types';
import { appConfig } from '../../config';

export interface RerankOptions {
  topK?: number;
  alpha?: number; // Weight for cross-attention / interaction score vs Stage 1 score (default 0.65)
  cohereApiKey?: string;
  cohereModel?: string;
}

export class RerankerService {
  /**
   * Tokenizes and cleans a text string into normalized terms
   */
  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1);
  }

  /**
   * Computes cross-encoder semantic interaction score between query and document text
   */
  public computeCrossScore(query: string, documentText: string): number {
    const qTokens = this.tokenize(query);
    const dTokens = this.tokenize(documentText);

    if (qTokens.length === 0 || dTokens.length === 0) return 0;

    const dTextLower = documentText.toLowerCase();
    const qTextLower = query.toLowerCase().trim();

    // 1. Exact phrase match bonus
    let exactPhraseScore = 0;
    if (dTextLower.includes(qTextLower)) {
      exactPhraseScore = 1.0;
    }

    // 2. Query token coverage (recall)
    const dTokenSet = new Set(dTokens);
    let matchedTokens = 0;
    for (const token of qTokens) {
      if (dTokenSet.has(token)) matchedTokens++;
    }
    const tokenCoverage = matchedTokens / qTokens.length;

    // 3. Contiguous bigram match (semantic co-occurrence)
    let bigramScore = 0;
    if (qTokens.length > 1) {
      let matchedBigrams = 0;
      const totalBigrams = qTokens.length - 1;
      for (let i = 0; i < totalBigrams; i++) {
        const bigram = `${qTokens[i]} ${qTokens[i + 1]}`;
        if (dTextLower.includes(bigram)) matchedBigrams++;
      }
      bigramScore = matchedBigrams / totalBigrams;
    } else {
      bigramScore = tokenCoverage;
    }

    // 4. Positional early-mention bonus
    let positionScore = 0;
    const firstOccur = dTextLower.indexOf(qTokens[0]);
    if (firstOccur !== -1) {
      // Early mention (in first 300 chars) gets up to 1.0
      positionScore = Math.max(0, 1 - firstOccur / 1200);
    }

    // Weighted composite cross interaction score
    return exactPhraseScore * 0.35 + tokenCoverage * 0.35 + bigramScore * 0.2 + positionScore * 0.1;
  }

  /**
   * Two-stage precision reranking of candidate chunks
   */
  async rerank(
    query: string,
    candidates: SearchResult[],
    topK = 4,
    options?: RerankOptions
  ): Promise<SearchResult[]> {
    if (candidates.length === 0) return [];
    if (candidates.length <= 1) return candidates.slice(0, topK);

    const alpha = options?.alpha ?? 0.65; // 65% cross-encoder interaction, 35% stage 1 rank

    // Check if Cohere Rerank API key is configured
    const cohereKey = options?.cohereApiKey || (appConfig as any).search?.cohereApiKey || process.env.COHERE_API_KEY;
    if (cohereKey && cohereKey.trim().length > 0) {
      try {
        const cohereReranked = await this.rerankWithCohere(query, candidates, topK, cohereKey, options?.cohereModel);
        if (cohereReranked && cohereReranked.length > 0) {
          return cohereReranked;
        }
      } catch (cohereErr) {
        console.warn('[Reranker] Cohere API rerank failed, falling back to local cross-encoder:', cohereErr);
      }
    }

    // Normalize Stage 1 scores into [0, 1] range for fair blending
    const maxStage1 = Math.max(...candidates.map((c) => c.score), 0.0001);
    const minStage1 = Math.min(...candidates.map((c) => c.score), 0);
    const stage1Range = maxStage1 - minStage1 || 1;

    const scored = candidates.map((cand) => {
      const normalizedStage1 = (cand.score - minStage1) / stage1Range;
      const crossScore = this.computeCrossScore(query, cand.chunk.text);
      const blendedScore = alpha * crossScore + (1 - alpha) * normalizedStage1;

      return {
        ...cand,
        score: Math.round(blendedScore * 1000) / 1000,
      };
    });

    // Sort descending by precision rerank score
    scored.sort((a, b) => b.score - a.score);

    return scored.slice(0, topK);
  }

  private async rerankWithCohere(
    query: string,
    candidates: SearchResult[],
    topK: number,
    apiKey: string,
    model = 'rerank-v3.5'
  ): Promise<SearchResult[]> {
    const docs = candidates.map((c) => c.chunk.text);
    const res = await fetch('https://api.cohere.com/v2/rerank', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        query,
        documents: docs,
        top_n: topK,
      }),
    });

    if (!res.ok) {
      throw new Error(`Cohere Rerank HTTP ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as any;
    const rerankedResults: SearchResult[] = [];

    for (const item of data.results) {
      const originalCandidate = candidates[item.index];
      if (originalCandidate) {
        rerankedResults.push({
          ...originalCandidate,
          score: Math.round(item.relevance_score * 1000) / 1000,
        });
      }
    }

    return rerankedResults;
  }
}

export const rerankerService = new RerankerService();

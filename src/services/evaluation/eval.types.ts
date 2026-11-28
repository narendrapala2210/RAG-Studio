export interface EvalSample {
  id: string;
  question: string;
  groundTruth: string;
  referenceContext?: string[];
}

export interface EvalResult {
  sampleId: string;
  question: string;
  retrievedChunksCount: number;
  faithfulnessScore: number;       // 0 to 1 (hallucination resistance)
  contextRecallScore: number;      // 0 to 1 (ground truth context capture)
  contextPrecisionScore: number;   // 0 to 1 (ranking quality of chunks)
  answerRelevanceScore: number;    // 0 to 1 (direct query answering alignment)
  overallScore: number;            // 0 to 1 (weighted composite)
  pass: boolean;                   // true if overallScore >= threshold
  latencyMs: number;
  generatedAnswer?: string;
}

export interface BenchmarkReport {
  timestamp: string;
  totalSamples: number;
  passedSamples: number;
  passRate: number;                // percentage 0 to 100
  averageFaithfulness: number;
  averageRecall: number;
  averagePrecision: number;
  averageRelevance: number;
  averageOverallScore: number;
  averageLatencyMs: number;
  results: EvalResult[];
}

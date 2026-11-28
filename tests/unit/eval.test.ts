import { describe, expect, it } from 'vitest';
import { evaluationService } from '../../src/services/evaluation';

describe('Unit: RAG Evaluation Service (Triad Metrics)', () => {
  it('should accurately calculate Context Recall and Precision', () => {
    const referenceTexts = [
      'Clean Architecture separates code into Domain, Application, and Infrastructure layers.',
      'Scrypt is used for password hashing.',
    ];

    const retrievedGood = [
      'Clean Architecture separates code into Domain, Application, and Infrastructure layers.',
      'Scrypt is used for high-entropy password hashing with random salt.',
    ];

    const retrievedPoor = [
      'The system is written in TypeScript and runs on Node.js.',
      'Express is an HTTP framework.',
    ];

    const goodMetrics = evaluationService.evaluateRetrieval(retrievedGood, referenceTexts);
    expect(goodMetrics.contextRecall).toBeGreaterThanOrEqual(0.7);
    expect(goodMetrics.contextPrecision).toBeGreaterThanOrEqual(0.7);

    const poorMetrics = evaluationService.evaluateRetrieval(retrievedPoor, referenceTexts);
    expect(poorMetrics.contextRecall).toBeLessThan(0.4);
  });

  it('should measure Answer Faithfulness and detect ungrounded statements', () => {
    const context = [
      'The platform uses Qdrant for 768-dimensional vector embeddings and MongoDB for document metadata.',
    ];

    const faithfulAnswer = 'The platform uses Qdrant for vector embeddings and MongoDB for storing metadata.';
    const hallucinatedAnswer = 'The platform runs completely on Cassandra cluster and Postgres with 1536-dim Pinecone vectors.';

    const faithfulScore = evaluationService.evaluateFaithfulness(faithfulAnswer, context);
    const hallucinatedScore = evaluationService.evaluateFaithfulness(hallucinatedAnswer, context);

    expect(faithfulScore).toBeGreaterThanOrEqual(0.8);
    expect(hallucinatedScore).toBeLessThan(0.4);
  });

  it('should evaluate Answer Relevance against user questions', () => {
    const question = 'What database is used for storing metadata?';
    const relevantAnswer = 'MongoDB is used for storing document metadata and user authentication records.';
    const irrelevantAnswer = 'The weather in Tokyo is sunny today with mild winds.';

    const relScore = evaluationService.evaluateAnswerRelevance(question, relevantAnswer);
    const irrelScore = evaluationService.evaluateAnswerRelevance(question, irrelevantAnswer);

    expect(relScore).toBeGreaterThan(0.6);
    expect(irrelScore).toBeLessThan(0.3);
  });
});

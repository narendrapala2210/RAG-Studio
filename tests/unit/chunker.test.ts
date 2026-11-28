import { describe, expect, it } from 'vitest';
import { chunkText } from '../../src/services/ingestion';

describe('Unit: Chunker Service', () => {
  const sampleText = `First paragraph contains key information about architecture.
It details distributed clustering and failover.

Second paragraph discusses security policies.
Zero-trust architecture and cryptographic tokens are required.

Third paragraph is about performance benchmarks and latency.`;

  it('should split text into chunks adhering to chunkSize', () => {
    const chunks = chunkText(sampleText, 'doc_unit_1', 'sample.txt', {
      chunkSize: 100,
      chunkOverlap: 20,
      userId: 'usr_unit_test',
    });

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.documentId).toBe('doc_unit_1');
      expect(chunk.filename).toBe('sample.txt');
      expect(chunk.userId).toBe('usr_unit_test');
      expect(chunk.chunkIndex).toBeGreaterThan(0);
      expect(chunk.totalChunks).toBe(chunks.length);
      expect(chunk.text.length).toBeGreaterThan(0);
    }
  });

  it('should handle small text without unnecessary splitting', () => {
    const shortText = 'Short sentence under limit.';
    const chunks = chunkText(shortText, 'doc_unit_2', 'short.txt', {
      chunkSize: 500,
      userId: 'usr_unit_test',
    });

    expect(chunks.length).toBe(1);
    expect(chunks[0].text).toBe(shortText);
    expect(chunks[0].chunkIndex).toBe(1);
    expect(chunks[0].totalChunks).toBe(1);
  });

  it('should generate overlap markers across contiguous chunks', () => {
    const chunks = chunkText(sampleText, 'doc_unit_3', 'sample.txt', {
      chunkSize: 80,
      chunkOverlap: 25,
      userId: 'usr_unit_test',
    });

    expect(chunks.length).toBeGreaterThan(2);
    // Overlapped chunks should have the overlap prefix marker
    expect(chunks[1].text).toContain('...');
  });

  it('should return an empty array when given an empty text string', () => {
    const chunks = chunkText('', 'doc_empty', 'empty.txt', {
      userId: 'usr_unit_test',
    });
    expect(chunks).toEqual([]);
  });
});

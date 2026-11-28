import { describe, expect, it } from 'vitest';
import { hierarchicalChunkText } from '../../src/services/ingestion/chunker.ingestion';
import { ragService } from '../../src/services/rag';
import { SearchResult } from '../../src/types';

describe('Unit: Hierarchical Parent-Child Chunking & Small-to-Big Retrieval', () => {
  const sampleDocument = `
# Executive Overview
The enterprise platform delivers high-throughput Retrieval-Augmented Generation across multiple vector databases and language models.

# Infrastructure Architecture
Background workers powered by BullMQ and Redis 7 offload CPU-intensive file extraction, embedding generation, and Qdrant vector indexing.
This asynchronous separation completely prevents HTTP request timeouts during large file uploads.

# Security Policy
All document chunks and vector payloads are segregated strictly by multi-tenant userId filters, ensuring zero cross-user information leakage.
Passwords are encrypted using high-entropy scrypt hashes with 16-byte random salts.
`.trim();

  it('should split text into child chunks linked to parent contexts', () => {
    const chunks = hierarchicalChunkText(sampleDocument, 'doc_test_101', 'architecture.md', {
      parentChunkSize: 400,
      childChunkSize: 150,
      childOverlap: 30,
      userId: 'usr_architect',
    });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.parentId && c.parentId.startsWith('doc_test_101_parent_'))).toBe(true);
    expect(chunks.every((c) => typeof c.parentText === 'string' && c.parentText.length > 0)).toBe(true);
    expect(chunks.every((c) => c.userId === 'usr_architect')).toBe(true);
    expect(chunks.every((c) => c.totalChunks === chunks.length)).toBe(true);
  });

  it('should deduplicate parent contexts during formatContext for small-to-big retrieval', () => {
    const parentText1 = 'This is the complete parent section 1 describing database storage mechanisms.';
    const parentText2 = 'This is the complete parent section 2 describing network security firewalls.';

    const mockResults: SearchResult[] = [
      {
        chunk: {
          id: 'c1',
          documentId: 'doc_1',
          userId: 'usr_1',
          filename: 'guide.md',
          chunkIndex: 1,
          totalChunks: 3,
          text: 'database storage',
          parentId: 'doc_1_parent_0',
          parentText: parentText1,
        },
        score: 0.95,
      },
      {
        chunk: {
          id: 'c2',
          documentId: 'doc_1',
          userId: 'usr_1',
          filename: 'guide.md',
          chunkIndex: 2,
          totalChunks: 3,
          text: 'mechanisms in depth',
          parentId: 'doc_1_parent_0', // Same parent as c1!
          parentText: parentText1,
        },
        score: 0.91,
      },
      {
        chunk: {
          id: 'c3',
          documentId: 'doc_1',
          userId: 'usr_1',
          filename: 'guide.md',
          chunkIndex: 3,
          totalChunks: 3,
          text: 'network security',
          parentId: 'doc_1_parent_1',
          parentText: parentText2,
        },
        score: 0.82,
      },
    ];

    const { contextText, citations } = ragService.formatContext(mockResults);

    // Citations must preserve all 3 matched child chunks
    expect(citations).toHaveLength(3);
    expect(citations[0].snippet).toContain('database storage');
    expect(citations[1].snippet).toContain('mechanisms in depth');

    // ContextText must have only 2 parent blocks because c1 and c2 share parent_0
    expect(contextText).toContain(parentText1);
    expect(contextText).toContain(parentText2);
    // Count occurrences of parentText1
    const occurrences = contextText.split(parentText1).length - 1;
    expect(occurrences).toBe(1);
  });
});

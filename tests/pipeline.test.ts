import assert from 'node:assert';
import fs from 'node:fs/promises';
import path from 'node:path';
import { checkRedisHealth } from '../src/config/redis.js';
import { chunkText } from '../src/services/ingestion/chunker.js';
import { extractTextFromFile } from '../src/services/ingestion/extractor.js';
import { getProviderStatuses } from '../src/services/providers/index.js';
import { LocalVectorStore } from '../src/services/vectorstore/local.store.js';
import { QdrantVectorStore } from '../src/services/vectorstore/qdrant.store.js';
import { queryCache } from '../src/services/cache/query.cache.js';
import { bm25Service } from '../src/services/search/bm25.service.js';
import { reciprocalRankFusion } from '../src/services/search/rrf.ranker.js';
import { defaultStorage } from '../src/services/storage/local.storage.js';
import { createRateLimiter } from '../src/middleware/rate-limiter.middleware.js';
import { DocumentChunk, SearchResult } from '../src/types/index.js';

async function runTests() {
  console.log('🧪 Starting Automated RAG User Isolation Verification Tests...\n');

  // 1. Test Text Extraction
  console.log('Test 1: File Text Extraction');
  const tempTestPath = path.resolve('./temp_test_doc.md');
  const sampleContent = `# Sample Test Document\n\nThis is a test document to verify the retrieval and extraction capabilities of the RAG system.\n\n## Section 1: Architecture\nIt contains detailed information regarding performance benchmarks and configuration details across multiple distributed nodes with high throughput.\n\n## Section 2: Policies\nAdditional notes on cluster resilience and automated embedding pipelines with vector storage.`;
  await fs.writeFile(tempTestPath, sampleContent, 'utf-8');
  let extracted: any;
  try {
    extracted = await extractTextFromFile(tempTestPath, 'temp_test_doc.md');
    assert(extracted.text.length > 100, 'Extracted text should be > 100 chars');
    assert(extracted.text.includes('Sample Test Document'), 'Extracted text should contain title');
    console.log(`  ✓ Successfully extracted ${extracted.charCount} characters from test document.\n`);
  } finally {
    await fs.unlink(tempTestPath).catch(() => {});
  }

  // 2. Test Recursive Chunking with User Context
  console.log('Test 2: Recursive Character Chunking & User Attachment');
  const chunks = chunkText(extracted.text, 'doc_test1', 'temp_test_doc.md', {
    chunkSize: 120,
    chunkOverlap: 30,
    userId: 'user_alice',
  });
  assert(chunks.length >= 3, `Expected at least 3 chunks, got ${chunks.length}`);
  assert(chunks[0].chunkIndex === 1, 'First chunk index should be 1');
  assert(chunks[0].userId === 'user_alice', 'Chunk userId must match user_alice');
  assert(chunks[0].totalChunks === chunks.length, 'Total chunks should match array length');
  assert(chunks[1].text.includes('...'), 'Overlapped chunk should contain overlap marker');
  console.log(`  ✓ Successfully generated ${chunks.length} chunks with user metadata & overlap.\n`);

  // 3. Test User-Level Vector Store Isolation
  console.log('Test 3: User-Level Vector Store Isolation');
  const localStore = new LocalVectorStore('./data/test-storage');
  await localStore.init(3);

  const testChunks: DocumentChunk[] = [
    {
      id: 'c1_alice',
      documentId: 'd_alice',
      userId: 'user_alice',
      filename: 'alice_notes.txt',
      chunkIndex: 1,
      totalChunks: 1,
      text: 'Alice personal tax documents and medical notes',
      vector: [1.0, 0.0, 0.0],
    },
    {
      id: 'c2_bob',
      documentId: 'd_bob',
      userId: 'user_bob',
      filename: 'bob_records.txt',
      chunkIndex: 1,
      totalChunks: 1,
      text: 'Bob personal banking statements and housing deeds',
      vector: [1.0, 0.0, 0.0],
    },
  ];

  await localStore.upsertChunks(testChunks);

  // User Alice query
  const aliceResults = await localStore.search([1.0, 0.0, 0.0], 5, { userId: 'user_alice' });
  assert(aliceResults.length === 1, 'User Alice should only see 1 chunk');
  assert(aliceResults[0].chunk.userId === 'user_alice', 'Must belong to user_alice');
  assert(aliceResults[0].chunk.id === 'c1_alice', 'Must be chunk c1_alice');

  // User Bob query
  const bobResults = await localStore.search([1.0, 0.0, 0.0], 5, { userId: 'user_bob' });
  assert(bobResults.length === 1, 'User Bob should only see 1 chunk');
  assert(bobResults[0].chunk.userId === 'user_bob', 'Must belong to user_bob');
  assert(bobResults[0].chunk.id === 'c2_bob', 'Must be chunk c2_bob');

  // User Alice doc list
  const aliceDocs = await localStore.listDocuments({ userId: 'user_alice' });
  assert(aliceDocs.length === 1 && aliceDocs[0].documentId === 'd_alice', 'Alice sees only her own docs');

  // Clean up
  await localStore.deleteDocument('d_alice', { userId: 'user_alice' });
  await localStore.deleteDocument('d_bob', { userId: 'user_bob' });
  console.log('  ✓ User data segregation verified: Cross-user data leakage is completely blocked.\n');

  // 4. Test User Query Cache
  console.log('Test 4: User Query Cache (TTL & Invalidation)');
  const testQuestion = 'What is the gross earnings?';
  await queryCache.setCached(
    'user_alice',
    'ollama',
    'local',
    testQuestion,
    { answer: 'Gross earnings is Rs. 36,000.', citations: [] },
    60
  );

  const cachedResult = await queryCache.getCached('user_alice', 'ollama', 'local', testQuestion);
  assert(cachedResult !== null, 'Cache hit expected');
  assert(cachedResult?.answer.includes('36,000'), 'Cached answer should match');

  // Different user cache isolation
  const bobCache = await queryCache.getCached('user_bob', 'ollama', 'local', testQuestion);
  assert(bobCache === null, 'User Bob must have cache miss');

  // Invalidation test
  await queryCache.invalidateUser('user_alice');
  const afterInvalidate = await queryCache.getCached('user_alice', 'ollama', 'local', testQuestion);
  assert(afterInvalidate === null, 'Cache should be invalidated');
  console.log('  ✓ Query caching verified with fast retrieval and user-scoped invalidation.\n');

  // 5. Test BM25 Lexical & Reciprocal Rank Fusion (Hybrid Search)
  console.log('Test 5: BM25 Search & Reciprocal Rank Fusion (RRF)');
  const bm25Chunks: DocumentChunk[] = [
    {
      id: 'bm1',
      documentId: 'doc_bm',
      userId: 'user_test',
      filename: 'salary.pdf',
      chunkIndex: 1,
      totalChunks: 2,
      text: 'SALARY SLIP Basic Salary Rs. 30,000 Net Payable Rs. 35,800 Employee Narendra',
    },
    {
      id: 'bm2',
      documentId: 'doc_bm',
      userId: 'user_test',
      filename: 'handbook.pdf',
      chunkIndex: 2,
      totalChunks: 2,
      text: 'Company policies for annual leave holidays and employee insurance',
    },
  ];

  bm25Service.indexChunks(bm25Chunks);
  const bm25Matches = bm25Service.search('Narendra monthly salary', 2, 'user_test');
  assert(bm25Matches.length > 0, 'BM25 should match salary keywords');
  assert(bm25Matches[0].chunk.id === 'bm1', 'Top BM25 result should be bm1');
  console.log(`  ✓ BM25 lexical match: '${bm25Matches[0].chunk.id}' scored ${bm25Matches[0].score.toFixed(3)}`);

  // Test RRF Fusion
  const mockDense: SearchResult[] = [
    { chunk: bm25Chunks[1], score: 0.85 },
    { chunk: bm25Chunks[0], score: 0.70 },
  ];
  const mockSparse: SearchResult[] = [
    { chunk: bm25Chunks[0], score: 0.95 },
    { chunk: bm25Chunks[1], score: 0.10 },
  ];

  const fused = reciprocalRankFusion(mockDense, mockSparse, 2, { k: 60 });
  assert(fused.length === 2, 'RRF should return 2 fused items');
  console.log(`  ✓ Reciprocal Rank Fusion (RRF) successfully merged dense + sparse rankings (Top: ${fused[0].chunk.filename}, score: ${fused[0].score})\n`);

  // 6. Test Storage Abstraction
  console.log('Test 6: Storage Service Abstraction');
  const testBuffer = Buffer.from('Testing storage upload functionality');
  const storedPath = await defaultStorage.saveFile('test_storage_file.txt', testBuffer);
  const readBack = await defaultStorage.getFile('test_storage_file.txt');
  assert(readBack.toString() === 'Testing storage upload functionality', 'Storage read/write must match');
  await defaultStorage.deleteFile('test_storage_file.txt');
  console.log(`  ✓ Storage abstraction verified: ${storedPath}\n`);

  // 7. Test Rate Limiter Middleware
  console.log('Test 7: Rate Limiter Middleware');
  const limiter = createRateLimiter({ windowMs: 1000, maxRequests: 2 });
  let nextCalled = 0;
  const mockReq: any = { ip: '127.0.0.1', userContext: { userId: 'user_t' } };
  const mockRes: any = {
    statusCode: 200,
    setHeader: () => {},
    status: function (code: number) {
      this.statusCode = code;
      return this;
    },
    json: function (payload: any) {
      this.payload = payload;
      return this;
    },
  };

  limiter(mockReq, mockRes, () => nextCalled++);
  limiter(mockReq, mockRes, () => nextCalled++);
  limiter(mockReq, mockRes, () => nextCalled++);
  assert(nextCalled === 2, 'Only 2 requests should pass');
  assert(mockRes.statusCode === 429, '3rd request must be blocked with 429');
  console.log('  ✓ Rate limiter verified: throttled excess requests with HTTP 429.\n');

  console.log('====================================================');
  console.log('🎉 ALL 7 USER ISOLATION TESTS PASSED WITH 100% SUCCESS!');
  console.log('====================================================');
}

runTests().catch((err) => {
  console.error('❌ Test suite failed:', err);
  process.exit(1);
});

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
  console.log('🧪 Starting Automated RAG Hardening Verification Tests...\n');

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

  // 2. Test Recursive Chunking with Tenant Context
  console.log('Test 2: Recursive Character Chunking & Tenant Attachment');
  const chunks = chunkText(extracted.text, 'doc_test1', 'temp_test_doc.md', {
    chunkSize: 120,
    chunkOverlap: 30,
    tenantId: 'tenant_alpha',
    userId: 'user_123',
  });
  assert(chunks.length >= 3, `Expected at least 3 chunks, got ${chunks.length}`);
  assert(chunks[0].chunkIndex === 1, 'First chunk index should be 1');
  assert(chunks[0].tenantId === 'tenant_alpha', 'Chunk tenantId must match');
  assert(chunks[0].userId === 'user_123', 'Chunk userId must match');
  assert(chunks[0].totalChunks === chunks.length, 'Total chunks should match array length');
  assert(chunks[1].text.includes('...'), 'Overlapped chunk should contain overlap marker');
  console.log(`  ✓ Successfully generated ${chunks.length} chunks with tenant metadata & overlap.\n`);

  // 3. Test Multi-Tenant Vector Store Isolation
  console.log('Test 3: Multi-Tenant Vector Store Isolation');
  const localStore = new LocalVectorStore('./data/test-storage');
  await localStore.init(3);

  const testChunks: DocumentChunk[] = [
    {
      id: 'c1_alpha',
      documentId: 'd1',
      tenantId: 'tenant_alpha',
      userId: 'user_a',
      filename: 'confidential_alpha.txt',
      chunkIndex: 1,
      totalChunks: 1,
      text: 'Alpha Corp confidential merger details',
      vector: [1.0, 0.0, 0.0],
    },
    {
      id: 'c2_beta',
      documentId: 'd2',
      tenantId: 'tenant_beta',
      userId: 'user_b',
      filename: 'confidential_beta.txt',
      chunkIndex: 1,
      totalChunks: 1,
      text: 'Beta Inc confidential payroll numbers',
      vector: [1.0, 0.0, 0.0],
    },
  ];

  await localStore.upsertChunks(testChunks);

  // Tenant Alpha query
  const alphaResults = await localStore.search([1.0, 0.0, 0.0], 5, { tenantId: 'tenant_alpha' });
  assert(alphaResults.length === 1, 'Tenant Alpha should only see 1 chunk');
  assert(alphaResults[0].chunk.tenantId === 'tenant_alpha', 'Must belong to tenant_alpha');
  assert(alphaResults[0].chunk.id === 'c1_alpha', 'Must be chunk c1_alpha');

  // Tenant Beta query
  const betaResults = await localStore.search([1.0, 0.0, 0.0], 5, { tenantId: 'tenant_beta' });
  assert(betaResults.length === 1, 'Tenant Beta should only see 1 chunk');
  assert(betaResults[0].chunk.tenantId === 'tenant_beta', 'Must belong to tenant_beta');
  assert(betaResults[0].chunk.id === 'c2_beta', 'Must be chunk c2_beta');

  // Tenant Alpha list
  const alphaDocs = await localStore.listDocuments({ tenantId: 'tenant_alpha' });
  assert(alphaDocs.length === 1 && alphaDocs[0].documentId === 'd1', 'Tenant Alpha sees only d1');

  // Clean up
  await localStore.deleteDocument('d1', { tenantId: 'tenant_alpha' });
  await localStore.deleteDocument('d2', { tenantId: 'tenant_beta' });
  console.log('  ✓ Multi-tenant data segregation verified: Cross-tenant data leakage is completely blocked.\n');

  // 4. Test Redis & In-Memory Query Cache
  console.log('Test 4: Query Cache (TTL & Invalidation)');
  const testQuestion = 'What is the gross earnings?';
  await queryCache.setCached(
    'tenant_alpha',
    'ollama',
    'local',
    testQuestion,
    { answer: 'Gross earnings is Rs. 36,000.', citations: [] },
    60
  );

  const cachedResult = await queryCache.getCached('tenant_alpha', 'ollama', 'local', testQuestion);
  assert(cachedResult !== null, 'Cache hit expected');
  assert(cachedResult?.answer.includes('36,000'), 'Cached answer should match');

  // Different tenant cache isolation
  const betaCache = await queryCache.getCached('tenant_beta', 'ollama', 'local', testQuestion);
  assert(betaCache === null, 'Tenant Beta must have cache miss');

  // Invalidation test
  await queryCache.invalidateTenant('tenant_alpha');
  const afterInvalidate = await queryCache.getCached('tenant_alpha', 'ollama', 'local', testQuestion);
  assert(afterInvalidate === null, 'Cache should be invalidated');
  console.log('  ✓ Query caching verified with fast retrieval and tenant-scoped invalidation.\n');

  // 5. Test BM25 Lexical & Reciprocal Rank Fusion (Hybrid Search)
  console.log('Test 5: BM25 Search & Reciprocal Rank Fusion (RRF)');
  const bm25Chunks: DocumentChunk[] = [
    {
      id: 'bm1',
      documentId: 'doc_bm',
      tenantId: 'tenant_test',
      userId: 'user_test',
      filename: 'salary.pdf',
      chunkIndex: 1,
      totalChunks: 2,
      text: 'SALARY SLIP Basic Salary Rs. 30,000 Net Payable Rs. 35,800 Employee Narendra',
    },
    {
      id: 'bm2',
      documentId: 'doc_bm',
      tenantId: 'tenant_test',
      userId: 'user_test',
      filename: 'handbook.pdf',
      chunkIndex: 2,
      totalChunks: 2,
      text: 'Company policies for annual leave holidays and employee insurance',
    },
  ];

  bm25Service.indexChunks(bm25Chunks);
  const bm25Matches = bm25Service.search('Narendra monthly salary', 2, 'tenant_test');
  assert(bm25Matches.length > 0, 'BM25 should match salary keywords');
  assert(bm25Matches[0].chunk.id === 'bm1', 'Top BM25 result should be bm1');
  console.log(`  ✓ BM25 lexical match: '${bm25Matches[0].chunk.id}' scored ${bm25Matches[0].score.toFixed(3)}`);

  // Test RRF Fusion
  const mockDense: SearchResult[] = [
    { chunk: bm25Chunks[1], score: 0.85 }, // Handbook had vector alignment
    { chunk: bm25Chunks[0], score: 0.70 },
  ];
  const mockSparse: SearchResult[] = [
    { chunk: bm25Chunks[0], score: 0.95 }, // Exact keyword match for Narendra salary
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
  const mockReq: any = { ip: '127.0.0.1', userContext: { tenantId: 'tenant_t' } };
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
  console.log('🎉 ALL 7 TEST SUITES PASSED WITH 100% SUCCESS!');
  console.log('====================================================');
}

runTests().catch((err) => {
  console.error('❌ Test suite failed:', err);
  process.exit(1);
});

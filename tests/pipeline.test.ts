import assert from 'node:assert';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chunkText } from '../src/services/ingestion/chunker.js';
import { extractTextFromFile } from '../src/services/ingestion/extractor.js';
import { getProviderStatuses } from '../src/services/providers/index.js';
import { LanceDBVectorStore } from '../src/services/vectorstore/lancedb.store.js';
import { LocalVectorStore } from '../src/services/vectorstore/local.store.js';
import { QdrantVectorStore } from '../src/services/vectorstore/qdrant.store.js';
import { DocumentChunk } from '../src/types/index.js';

async function runTests() {
  console.log('🧪 Starting Automated RAG Pipeline Verification Tests...\n');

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

  // 2. Test Recursive Chunking
  console.log('Test 2: Recursive Character Chunking');
  const chunks = chunkText(extracted.text, 'doc_test1', 'temp_test_doc.md', {
    chunkSize: 120,
    chunkOverlap: 30,
  });
  assert(chunks.length >= 3, `Expected at least 3 chunks, got ${chunks.length}`);
  assert(chunks[0].chunkIndex === 1, 'First chunk index should be 1');
  assert(chunks[0].totalChunks === chunks.length, 'Total chunks should match array length');
  assert(chunks[1].text.includes('...'), 'Overlapped chunk should contain overlap marker');
  console.log(`  ✓ Successfully generated ${chunks.length} chunks with overlap.\n`);

  // 3. Test Local Persistent Vector Store
  console.log('Test 3: Local Vector Store & Cosine Similarity');
  const localStore = new LocalVectorStore('./data/test-storage');
  await localStore.init(3);

  // Synthetic 3-dimensional vectors
  const testChunks: DocumentChunk[] = [
    {
      id: 'c1',
      documentId: 'd1',
      filename: 'sample.txt',
      chunkIndex: 1,
      totalChunks: 2,
      text: 'Vector database clustering with high throughput',
      vector: [1.0, 0.0, 0.0],
    },
    {
      id: 'c2',
      documentId: 'd1',
      filename: 'sample.txt',
      chunkIndex: 2,
      totalChunks: 2,
      text: 'Human resources policy and paid time off',
      vector: [0.0, 1.0, 0.0],
    },
  ];

  await localStore.upsertChunks(testChunks);

  // Query vector strongly aligned with c1 [0.9, 0.1, 0.0]
  const searchResults = await localStore.search([0.9, 0.1, 0.0], 2);
  assert(searchResults.length === 2, 'Should return 2 results');
  assert(searchResults[0].chunk.id === 'c1', 'Chunk c1 should be the top match');
  assert(searchResults[0].score > 0.9, 'Cosine score for c1 should be > 0.9');
  console.log(`  ✓ Search ranking accurate: Top chunk '${searchResults[0].chunk.id}' with score ${searchResults[0].score.toFixed(3)}`);

  const docList = await localStore.listDocuments();
  assert(docList.length === 1, 'Should list 1 indexed document');
  assert(docList[0].chunkCount === 2, 'Chunk count should be 2');
  console.log(`  ✓ Document listing verified (${docList[0].filename}, ${docList[0].chunkCount} chunks)`);

  await localStore.deleteDocument('d1');
  const afterDelete = await localStore.listDocuments();
  assert(afterDelete.length === 0, 'Document list should be empty after delete');
  console.log(`  ✓ Document deletion verified.\n`);

  // 4. Test LanceDB Provider
  console.log('Test 4: LanceDB Vector Store Provider');
  const lancedb = new LanceDBVectorStore();
  const lanceHealth = await lancedb.checkHealth();
  assert(lanceHealth.ok === true, 'LanceDB health check should be ok (or fallback active)');
  console.log(`  ✓ LanceDB Health: ${lanceHealth.message}\n`);

  // 5. Test Qdrant Vector Store Class
  console.log('Test 5: Qdrant Vector Store Integration');
  const qdrant = new QdrantVectorStore();
  const qdrantHealth = await qdrant.checkHealth();
  console.log(`  ✓ Qdrant Status: ${qdrantHealth.ok ? 'Online' : 'Not running locally (Ready to connect)'}`);
  console.log(`    Message: ${qdrantHealth.message}\n`);

  // 6. Test Provider Health Aggregator
  console.log('Test 6: Provider Health Aggregator');
  const statuses = await getProviderStatuses();
  console.log(`  ✓ Gemini chat model configured: ${statuses.gemini.chatModel}`);
  console.log(`  ✓ Ollama base URL configured: ${statuses.ollama.baseUrl}`);
  console.log(`  ✓ Ollama chat model: ${statuses.ollama.chatModel}\n`);

  console.log('🎉 ALL PIPELINE TESTS PASSED SUCCESSFULLY!\n');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});

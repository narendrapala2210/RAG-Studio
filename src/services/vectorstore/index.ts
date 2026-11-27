import { env } from '../../config/env.js';
import { LanceDBVectorStore } from './lancedb.store.js';
import { LocalVectorStore } from './local.store.js';
import { QdrantVectorStore } from './qdrant.store.js';
import type { VectorStore } from './types.js';

const localStore = new LocalVectorStore();
const lancedbStore = new LanceDBVectorStore();
const qdrantStore = new QdrantVectorStore();

export function getVectorStore(type?: string): VectorStore {
  const selected = (type || env.DEFAULT_VECTOR_STORE).toLowerCase();
  if (selected === 'qdrant') {
    return qdrantStore;
  }
  if (selected === 'lancedb') {
    return lancedbStore;
  }
  return localStore;
}

export async function getVectorStoreStatuses() {
  const [localHealth, lancedbHealth, qdrantHealth] = await Promise.all([
    localStore.checkHealth(),
    lancedbStore.checkHealth(),
    qdrantStore.checkHealth(),
  ]);

  return {
    local: localHealth,
    lancedb: lancedbHealth,
    qdrant: qdrantHealth,
  };
}

export type { VectorStore };
export {
  LanceDBVectorStore,
  LocalVectorStore,
  QdrantVectorStore,
};

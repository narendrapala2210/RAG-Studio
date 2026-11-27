import { env } from '../../config/env.js';
import { LocalVectorStore } from './local.store.js';
import { QdrantVectorStore } from './qdrant.store.js';
import type { VectorStore } from './types.js';

const localStore = new LocalVectorStore();
const qdrantStore = new QdrantVectorStore();

export function getVectorStore(type?: string): VectorStore {
  const selected = (type || env.DEFAULT_VECTOR_STORE).toLowerCase();
  if (selected === 'qdrant') {
    return qdrantStore;
  }
  return localStore;
}

export async function getVectorStoreStatuses() {
  const [localHealth, qdrantHealth] = await Promise.all([
    localStore.checkHealth(),
    qdrantStore.checkHealth(),
  ]);

  return {
    local: localHealth,
    qdrant: qdrantHealth,
  };
}

export type { VectorStore };
export {
  LocalVectorStore,
  QdrantVectorStore,
};

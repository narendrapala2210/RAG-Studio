import { appConfig } from '../../config/index.js';
import { LocalVectorStore } from './local.vectorstore.js';
import { QdrantVectorStore } from './qdrant.vectorstore.js';
import type { VectorStore } from './types.vectorstore.js';

const localStore = new LocalVectorStore();
const qdrantStore = new QdrantVectorStore();

export function getVectorStore(type?: string): VectorStore {
  const selected = (type || appConfig.defaults.vectorStore).toLowerCase();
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

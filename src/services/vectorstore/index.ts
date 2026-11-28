import { appConfig } from '../../config';
import { LocalVectorStore } from './local.vectorstore';
import { QdrantVectorStore } from './qdrant.vectorstore';
import type { VectorStore } from './types.vectorstore';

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

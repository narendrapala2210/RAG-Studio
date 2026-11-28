import { SearchResult, UserContext } from '../../domain';
import { ragService } from '../../services/rag';

export interface SearchChunksDTO {
  query: string;
  topK?: number;
  llmProvider?: string;
  vectorStore?: string;
  userContext?: UserContext;
}

export class SearchChunksUseCase {
  async execute(dto: SearchChunksDTO): Promise<SearchResult[]> {
    return ragService.retrieveRelevantChunks(dto.query, {
      topK: dto.topK || 4,
      llmProvider: dto.llmProvider,
      vectorStore: dto.vectorStore,
      userContext: dto.userContext,
    });
  }
}

export const searchChunksUseCase = new SearchChunksUseCase();

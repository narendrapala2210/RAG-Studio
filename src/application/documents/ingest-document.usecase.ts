import { IngestionResult, UserContext } from '../../domain';
import { ragService } from '../../services/rag';

export interface IngestDocumentDTO {
  filePath: string;
  originalFilename: string;
  llmProvider?: string;
  vectorStore?: string;
  userContext?: UserContext;
}

export class IngestDocumentUseCase {
  async execute(dto: IngestDocumentDTO): Promise<IngestionResult> {
    return ragService.ingestFile(dto.filePath, dto.originalFilename, {
      llmProvider: dto.llmProvider,
      vectorStore: dto.vectorStore,
      userContext: dto.userContext,
    });
  }
}

export const ingestDocumentUseCase = new IngestDocumentUseCase();

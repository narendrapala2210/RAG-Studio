export interface Citation {
  documentId: string;
  userId: string;
  filename: string;
  chunkIndex: number;
  snippet: string;
  score: number;
}

export interface StreamEvent {
  event: 'init' | 'citations' | 'delta' | 'done' | 'error';
  data: any;
}

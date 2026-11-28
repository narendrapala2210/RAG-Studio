export interface StorageService {
  name: string;
  saveFile(key: string, data: Buffer, contentType?: string): Promise<string>;
  getFile(key: string): Promise<Buffer>;
  deleteFile(key: string): Promise<void>;
  getUrl(key: string): string;
}

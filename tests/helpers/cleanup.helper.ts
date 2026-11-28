import fs from 'node:fs/promises';
import path from 'node:path';

export async function cleanupTestFiles(filePaths: string[]) {
  for (const fp of filePaths) {
    try {
      await fs.unlink(path.resolve(fp));
    } catch {
      // ignore
    }
  }
}

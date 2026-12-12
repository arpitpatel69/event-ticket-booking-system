import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createTempDbPath(): { dbPath: string; cleanup: () => void } {
  const tmpDir = path.join(process.cwd(), '.test-tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  const dbPath = path.join(tmpDir, `test-${crypto.randomUUID()}.db`);

  const cleanup = () => {
    for (const suffix of ['', '-wal', '-shm']) {
      const target = `${dbPath}${suffix}`;
      if (fs.existsSync(target)) {
        try {
          fs.unlinkSync(target);
        } catch {
          // Ignore file lock cleanup retries on Windows if already closed
        }
      }
    }
  };

  return { dbPath, cleanup };
}

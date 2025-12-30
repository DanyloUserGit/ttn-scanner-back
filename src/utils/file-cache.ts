import * as fs from 'fs';
import * as path from 'path';

type CacheEntry<T> = {
  expiresAt: number;
  data: T;
};

const TMP_DIR = path.resolve(process.cwd(), 'tmp', 'salesdrive');

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}


export async function cacheGet<T>(
  dateKey: string,
  key: string,
): Promise<T | null> {
  try {
    const dir = path.join(TMP_DIR, dateKey);
    const file = path.join(dir, `${safeKey(key)}.json`);

    if (!fs.existsSync(file)) return null;

    const raw = await fs.promises.readFile(file, 'utf8');
    const parsed: CacheEntry<T> = JSON.parse(raw);

    if (Date.now() > parsed.expiresAt) {
      await fs.promises.unlink(file).catch(() => {});
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}
function safeKey(key: string) {
  // ❗ прибрали :
  return key.replace(/[^a-z0-9_-]/gi, '_');
}

export async function cacheSet<T>(
  dateKey: string,
  key: string,
  data: T,
  ttlSeconds: number,
) {
  const dir = path.join(TMP_DIR, dateKey);

  // ✅ гарантія, навіть при race condition
  await fs.promises.mkdir(dir, { recursive: true });

  const file = path.join(dir, `${safeKey(key)}.json`);

  const payload: CacheEntry<T> = {
    data,
    expiresAt: Date.now() + ttlSeconds * 1000,
  };

  await fs.promises.writeFile(
    file,
    JSON.stringify(payload),
    'utf8',
  );
}

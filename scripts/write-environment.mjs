import { writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

export function renderEnvironment(apiBaseUrl, mediaStorageOrigins = '') {
  const normalizedUrl = apiBaseUrl.trim().replace(/\/+$/, '');
  let parsedUrl;

  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    throw new Error('API_BASE_URL must be an absolute http(s) URL ending in /api/v1');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol) || !parsedUrl.pathname.endsWith('/api/v1')) {
    throw new Error('API_BASE_URL must be an absolute http(s) URL ending in /api/v1');
  }

  const origins = [...new Set(mediaStorageOrigins.split(',').map(value => value.trim()).filter(Boolean))];
  for (const origin of origins) {
    let parsed;
    try { parsed = new URL(origin); } catch { /* Reject below without exposing the value. */ }
    if (!parsed || parsed.protocol !== 'https:' || parsed.username || parsed.password
      || parsed.origin !== origin) {
      throw new Error('MEDIA_STORAGE_ORIGINS must contain comma-separated exact HTTPS origins without credentials, paths, queries or fragments');
    }
  }
  return `export const environment = {\n  apiBaseUrl: ${JSON.stringify(normalizedUrl)},\n  mediaStorageOrigins: ${JSON.stringify(origins)},\n};\n`;
}

export async function writeEnvironment(apiBaseUrl, outputPath = path.resolve('src/environments/environment.ts'), mediaStorageOrigins = '') {
  await writeFile(outputPath, renderEnvironment(apiBaseUrl, mediaStorageOrigins), 'utf8');
}

async function main() {
  const apiBaseUrl = process.env.API_BASE_URL;
  if (!apiBaseUrl) {
    throw new Error('API_BASE_URL is required for a Railway build');
  }

  await writeEnvironment(apiBaseUrl, undefined, process.env.MEDIA_STORAGE_ORIGINS ?? '');
}

const invokedPath = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedPath === import.meta.url) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

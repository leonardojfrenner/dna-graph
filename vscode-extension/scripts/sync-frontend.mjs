import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const extRoot = path.resolve(__dirname, '..');
const frontendDist = path.resolve(extRoot, '..', 'frontend', 'dist');
const mediaDir = path.resolve(extRoot, 'media');

if (!fs.existsSync(frontendDist)) {
  console.error(`[sync-frontend] Frontend build not found at: ${frontendDist}`);
  console.error('[sync-frontend] Run "npm run build" inside frontend/ first.');
  process.exit(1);
}

fs.rmSync(mediaDir, { recursive: true, force: true });
fs.mkdirSync(mediaDir, { recursive: true });
fs.cpSync(frontendDist, mediaDir, { recursive: true });

console.log(`[sync-frontend] Copied ${frontendDist} -> ${mediaDir}`);

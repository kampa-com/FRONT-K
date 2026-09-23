import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(scriptDir, '..');
const repoRoot = resolve(frontendRoot, '..');
const distDir = resolve(frontendRoot, 'dist');
const backendFrontendDir = resolve(repoRoot, 'BACK-K', 'frontend');

await rm(backendFrontendDir, { recursive: true, force: true });
await mkdir(backendFrontendDir, { recursive: true });
await cp(distDir, backendFrontendDir, { recursive: true });

console.log(`Copied ${distDir} to ${backendFrontendDir}`);

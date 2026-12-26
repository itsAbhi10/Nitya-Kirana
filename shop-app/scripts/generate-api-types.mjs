import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const envPath = resolve(process.cwd(), '.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const docsUrl = process.env.EXPO_PUBLIC_API_DOCS_URL || 'http://localhost:3000/docs-json';
const binName = process.platform === 'win32' ? 'openapi-typescript.cmd' : 'openapi-typescript';
const binPath = resolve(process.cwd(), 'node_modules', '.bin', binName);

console.log(`Generating API types from ${docsUrl}...`);
execFileSync(binPath, [docsUrl, '-o', 'src/api/schema.d.ts'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

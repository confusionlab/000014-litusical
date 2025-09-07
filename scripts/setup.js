#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeFileIfMissing(filePath, content) {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, content);
    return true;
  }
  return false;
}

ensureDir(path.join(root, 'src', 'scenes'));
ensureDir(path.join(root, 'src', 'managers'));
ensureDir(path.join(root, 'public'));

// No environment variables needed - AssetManager uses import.meta.url for dynamic asset resolution

const gitignorePath = path.join(root, '.gitignore');
writeFileIfMissing(gitignorePath, `node_modules\n.DS_Store\ndist\n.env\n`);

const readmePath = path.join(root, 'README.md');
writeFileIfMissing(readmePath, `## embed-scene\n\nMinimal Vite + TS template for dynamic scene embeds.\n`);

console.log('Setup complete.');



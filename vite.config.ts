import { defineConfig, loadEnv } from 'vite';
import path from 'node:path';
import { copyFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    root: '.',
    publicDir: 'public',
    server: {
      open: true,
    },
    resolve: {
      alias: {
        '@managers': path.resolve(__dirname, 'src/managers'),
        '@scenes': path.resolve(__dirname, 'src/scenes'),
      },
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      rollupOptions: {
        input: 'index.html',
        output: {
          entryFileNames: 'main.js',
          chunkFileNames: 'scenes/[name].js',
        },
      },
      sourcemap: false,
      emptyOutDir: true,
    },
    plugins: [
      {
        name: 'copy-public-to-assets',
        writeBundle() {
          const publicDir = path.resolve('public');
          const assetsDir = path.resolve('dist/assets');
          const distDir = path.resolve('dist');
          
          if (!statSync(publicDir, { throwIfNoEntry: false })) return;
          
          mkdirSync(assetsDir, { recursive: true });
          
          const copyRecursive = (src: string, dest: string) => {
            const entries = readdirSync(src, { withFileTypes: true });
            for (const entry of entries) {
              const srcPath = path.join(src, entry.name);
              const destPath = path.join(dest, entry.name);
              
              if (entry.isDirectory()) {
                mkdirSync(destPath, { recursive: true });
                copyRecursive(srcPath, destPath);
              } else {
                copyFileSync(srcPath, destPath);
                // Remove the file from root dist since we copied it to assets
                const rootFile = path.join(distDir, entry.name);
                try {
                  unlinkSync(rootFile);
                } catch {
                  // File doesn't exist in root, that's fine
                }
              }
            }
          };
          
          copyRecursive(publicDir, assetsDir);
        },
      },
    ],
  };
});



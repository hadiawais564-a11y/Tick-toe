import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'serve-android-builds',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const url = req.url?.split('?')[0];
            const files: Record<string, {file: string; type: string}> = {
              '/downloads/tic-tac-toe-arena.apk': {
                file: 'src/tic-tac-toe-arena.apk',
                type: 'application/vnd.android.package-archive',
              },
              '/downloads/tic-tac-toe-arena.aab': {
                file: 'src/tic-tac-toe-arena.aab',
                type: 'application/octet-stream',
              },
            };
            if (url && files[url]) {
              const target = path.resolve(__dirname, files[url].file);
              if (fs.existsSync(target)) {
                res.setHeader('Content-Type', files[url].type);
                res.setHeader(
                  'Content-Disposition',
                  `attachment; filename="${path.basename(target)}"`,
                );
                fs.createReadStream(target).pipe(res);
                return;
              }
            }
            next();
          });
        },
        closeBundle(error?: Error): void {
          if (error || process.env.ANDROID_BUNDLE === '1') {
            return;
          }
          const distDownloads = path.resolve(__dirname, 'dist/downloads');
          const artifacts = [
            'tic-tac-toe-arena.apk',
            'tic-tac-toe-arena.aab',
          ];
          for (const name of artifacts) {
            const srcFile = path.resolve(__dirname, 'src', name);
            if (fs.existsSync(srcFile)) {
              fs.mkdirSync(distDownloads, {recursive: true});
              fs.copyFileSync(srcFile, path.join(distDownloads, name));
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

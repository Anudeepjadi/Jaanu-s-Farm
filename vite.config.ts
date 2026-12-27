import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const APK_PATH = path.resolve(
  __dirname,
  'capacitor-android/app/build/outputs/apk/debug/app-debug.apk'
);
const APK_DOWNLOAD_NAME = 'Jaanus-Farm.apk';
const APK_URL = '/download/jaanus-farm.apk';

function getApkMeta() {
  if (!fs.existsSync(APK_PATH)) {
    return { available: false, filename: APK_DOWNLOAD_NAME, sizeMB: 0, url: APK_URL };
  }
  const stats = fs.statSync(APK_PATH);
  return {
    available: true,
    filename: APK_DOWNLOAD_NAME,
    sizeMB: Number((stats.size / (1024 * 1024)).toFixed(1)),
    bytes: stats.size,
    url: APK_URL,
  };
}

function renderDownloadPage(meta: ReturnType<typeof getApkMeta>) {
  const apkCard = meta.available
    ? `<div class="card">
        <div class="row">
          <strong>Android App (.apk)</strong>
          <span class="badge">${meta.sizeMB.toFixed(1)} MB</span>
        </div>
        <p>Tap below to download <code>${meta.filename}</code> directly onto your Android phone, then open it to install. Allow &ldquo;Install unknown apps&rdquo; if prompted.</p>
        <a class="btn primary" href="${meta.url}" download="${meta.filename}">Download Android APK</a>
      </div>`
    : `<div class="card">
        <strong>Android App (.apk)</strong>
        <p>No APK build was found at <code>capacitor-android/app/build/outputs/apk/debug/app-debug.apk</code>.</p>
      </div>`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Download Jaanu's Farm</title>
    <link rel="icon" type="image/png" href="/assets/icons/icon-192.png" />
    <link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#13361C" />
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: linear-gradient(180deg, #FAF6EC 0%, #EFE5CE 100%);
        color: #1B241C;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .wrap {
        width: 100%;
        max-width: 440px;
        background: #FFF;
        border: 1px solid #E3D7BC;
        border-radius: 24px;
        padding: 28px 24px;
        box-shadow: 0 20px 45px rgba(79, 48, 23, 0.1);
      }
      .header { text-align: center; margin-bottom: 22px; }
      .logo {
        width: 88px; height: 88px; border-radius: 50%;
        object-fit: cover; border: 2px solid #D9C79B; background: #fff;
      }
      h1 { margin: 12px 0 4px; font-size: 26px; color: #13361C; }
      .tag { margin: 0; font-size: 13px; color: #4F3017; font-style: italic; font-weight: 600; }
      .card {
        background: #FAF6EC; border: 1px solid #E3D7BC;
        border-radius: 16px; padding: 16px; margin-bottom: 14px;
      }
      .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .badge {
        font-size: 12px; font-weight: 700; color: #5E8439;
        background: rgba(94, 132, 57, 0.12); padding: 3px 10px; border-radius: 999px;
      }
      p, ol { font-size: 13px; line-height: 1.5; color: #665B4B; margin: 8px 0 12px; }
      ol { padding-left: 18px; margin-bottom: 4px; }
      .btn {
        display: block; width: 100%; text-align: center; text-decoration: none;
        font-weight: 700; font-size: 14px; padding: 13px 16px; border-radius: 12px;
      }
      .btn.primary { background: #13361C; color: #FBF6E9; }
      .btn.secondary { background: #5E8439; color: #FFFFFF; margin-top: 6px; }
      code { background: rgba(19, 54, 28, 0.08); padding: 1px 5px; border-radius: 4px; }
    </style>
  </head>
  <body>
    <main class="wrap">
      <div class="header">
        <img class="logo" src="/assets/icons/icon-192.png" alt="Jaanu's Farm" />
        <h1>Jaanu's Farm</h1>
        <p class="tag">Pure as Mother's Milk</p>
      </div>
      ${apkCard}
      <div class="card">
        <strong>iPhone (Safari) &amp; Web App</strong>
        <ol>
          <li>Open this server in <strong>Safari</strong> (iPhone) or <strong>Chrome</strong> (Android).</li>
          <li>Tap <strong>Share &rarr; Add to Home Screen</strong> (iPhone) or <strong>&#8942; &rarr; Add to Home screen</strong> (Android).</li>
          <li>Launch Jaanu's Farm directly from your home screen.</li>
        </ol>
      </div>
      <a class="btn secondary" href="/">Open Web App</a>
    </main>
  </body>
</html>`;
}

function createMiddlewareHandler() {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const pathname = (req.url ?? '/').split('?')[0];

    if (pathname === '/api/apk-info') {
      const meta = getApkMeta();
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ available: meta.available, filename: meta.filename, sizeMB: meta.sizeMB, url: meta.url }));
      return;
    }

    if (pathname === '/download' || pathname === '/download/') {
      const meta = getApkMeta();
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(renderDownloadPage(meta));
      return;
    }

    if (pathname === APK_URL) {
      const meta = getApkMeta();
      if (!meta.available || !('bytes' in meta)) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('APK file not found on server.');
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${meta.filename}"`);
      res.setHeader('Content-Length', String(meta.bytes));
      res.setHeader('Cache-Control', 'no-store');
      fs.createReadStream(APK_PATH).pipe(res);
      return;
    }

    next();
  };
}

function appDownloadPlugin(): Plugin {
  const handler = createMiddlewareHandler();
  return {
    name: 'jaanus-farm-app-download',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), appDownloadPlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
});

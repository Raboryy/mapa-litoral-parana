/**
 * @file Servidor HTTP local de desenvolvimento (Zero dependências externas).
 * Mapeamento de rotas idêntico ao build de produção (Etapa 3.6):
 *   /data/*   -> src/data/*
 *   /assets/* -> dist/assets/*
 *   /js/*     -> src/js/*
 *   rotas sem extensão -> fallback SPA para index.html
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const SRC_DATA_DIR = path.join(ROOT_DIR, 'src', 'data');
const DIST_ASSETS_DIR = path.join(ROOT_DIR, 'dist', 'assets');
const SRC_JS_DIR = path.join(ROOT_DIR, 'src', 'js');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const INDEX_HTML_PATH = path.join(ROOT_DIR, 'index.html');

/** @type {Record<string, string>} */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2'
};

/** Extensões permitidas na raiz do projeto fora dos prefixos mapeados */
const ROOT_STATIC_EXTENSIONS = new Set([
  '.svg',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.ico',
  '.txt',
  '.xml',
  '.webmanifest'
]);

/**
 * Garante que targetPath esteja estritamente contido em baseDir (proteção contra path traversal).
 *
 * @param {string} baseDir
 * @param {string} targetPath
 * @returns {boolean}
 */
function isPathInside(baseDir, targetPath) {
  const relative = path.relative(baseDir, targetPath);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/**
 * Verifica se um caminho aponta para um arquivo existente.
 *
 * @param {string} filePath
 * @returns {Promise<boolean>}
 */
async function isExistingFile(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

/**
 * Resolve o arquivo físico correspondente a uma URL requisitada.
 *
 * @param {string} rawPathname
 * @returns {Promise<{ filePath: string, isFallback?: boolean } | null>}
 */
export async function resolveRequestFile(rawPathname) {
  let pathname;
  try {
    pathname = decodeURIComponent(rawPathname);
  } catch {
    return null;
  }

  /** @type {Array<[string, string]>} */
  const prefixMappings = [
    ['/data/', SRC_DATA_DIR],
    ['/assets/', DIST_ASSETS_DIR],
    ['/js/', SRC_JS_DIR]
  ];

  for (const [prefix, targetDir] of prefixMappings) {
    if (pathname.startsWith(prefix)) {
      const subPath = pathname.slice(prefix.length);
      const resolved = path.resolve(targetDir, subPath);
      if (!isPathInside(targetDir, resolved)) {
        return null;
      }
      if (await isExistingFile(resolved)) {
        return { filePath: resolved };
      }
      // Se dist/assets/styles.css foi substituído por styles.[hash].css pelo build, serve o hash mais recente no dev
      if (pathname === '/assets/styles.css') {
        try {
          const files = await fs.readdir(DIST_ASSETS_DIR);
          const hashed = files.find((name) => /^styles\.[a-f0-9]+\.css$/.test(name));
          if (hashed) {
            return { filePath: path.join(DIST_ASSETS_DIR, hashed) };
          }
        } catch {
          return null;
        }
      }
      return null;
    }
  }

  const ext = path.extname(pathname).toLowerCase();

  if (ext) {
    const relativePath = pathname.replace(/^\/+/, '');
    const publicCandidate = path.resolve(PUBLIC_DIR, relativePath);
    if (isPathInside(PUBLIC_DIR, publicCandidate) && (await isExistingFile(publicCandidate))) {
      return { filePath: publicCandidate };
    }

    if (ROOT_STATIC_EXTENSIONS.has(ext)) {
      const rootCandidate = path.resolve(ROOT_DIR, relativePath);
      if (isPathInside(ROOT_DIR, rootCandidate) && (await isExistingFile(rootCandidate))) {
        return { filePath: rootCandidate };
      }
    }

    return null;
  }

  if (await isExistingFile(INDEX_HTML_PATH)) {
    return { filePath: INDEX_HTML_PATH, isFallback: true };
  }

  return null;
}

/**
 * Cria a instância do servidor HTTP de desenvolvimento.
 *
 * @returns {http.Server}
 */
export function createDevServer() {
  return http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const requestUrl = new URL(req.url || '/', 'http://localhost');
    const resolved = await resolveRequestFile(requestUrl.pathname);

    if (!resolved) {
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store'
      });
      if (method === 'HEAD') {
        res.end();
        return;
      }
      res.end(`404 Não encontrado: ${requestUrl.pathname}`);
      return;
    }

    const ext = path.extname(resolved.filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    try {
      const content = await fs.readFile(resolved.filePath);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': content.byteLength,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Cache-Control': 'no-store'
      });

      if (method === 'HEAD') {
        res.end();
        return;
      }

      res.end(content);
    } catch (error) {
      console.error('Erro ao servir arquivo:', resolved.filePath, error);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Erro interno ao ler arquivo.');
    }
  });
}

const isEntryPoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntryPoint) {
  const PORT = Number(process.env.PORT || 3000);
  const HOST = process.env.HOST || '127.0.0.1';
  const server = createDevServer();

  server.listen(PORT, HOST, () => {
    console.log(`Servidor de desenvolvimento ativo em http://${HOST}:${PORT}`);
    console.log('Mapeamentos:');
    console.log('  /data/*   -> src/data/*');
    console.log('  /assets/* -> dist/assets/*');
    console.log('  /js/*     -> src/js/*');
    console.log('  /*        -> fallback SPA (index.html)');
  });
}

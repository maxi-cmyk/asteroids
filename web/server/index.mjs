import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleHtml } from '../tools/assemble-html.mjs';
import { buildInfo } from '../tools/build-info.mjs';
import { RoomManager } from './room.mjs';
import { attachWebSocketServer, normalizeOrigin } from './ws.mjs';

const serverDir = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(serverDir, '..');
const distDir = resolve(webRoot, 'dist');

const LIVE_DIRS = ['src', 'styles', 'assets'].map((name) => resolve(webRoot, name) + sep);
const DEV_DIR = resolve(webRoot, 'dev') + sep;
const LIVE_FILES = ['style.css', 'theme.css'].map((name) => resolve(webRoot, name));
const inside = (file, base) => file.startsWith(base);

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css',
    '.wasm': 'application/wasm',
    '.txt': 'text/plain',
    '.woff2': 'font/woff2',
    '.png': 'image/png',
    '.json': 'application/json',
    '.mp3': 'audio/mpeg',
    '.m4a': 'audio/mp4',
};

function lanAddresses() {
    const out = [];
    const nets = networkInterfaces();
    for (const entries of Object.values(nets)) {
        for (const info of entries || []) {
            if (info.family === 'IPv4' && !info.internal) out.push(info.address);
        }
    }
    return [...new Set(out)];
}

function locate(path, { developer = false } = {}) {
    if (path === '/' || path === '/index.html') return { page: true };
    const live = resolve(webRoot, '.' + path);
    if (
        LIVE_DIRS.some((base) => inside(live, base)) ||
        (developer && inside(live, DEV_DIR)) ||
        LIVE_FILES.includes(live)
    ) {
        return { file: live };
    }
    if (developer && path.endsWith('.html')) {
        for (const sub of ['', 'tools', 'bosses']) {
            const devPage = resolve(webRoot, 'dev', sub, '.' + path);
            if (inside(devPage, DEV_DIR) && existsSync(devPage)) return { file: devPage };
        }
    }
    const built = resolve(distDir, '.' + path);
    return inside(built, distDir + sep) ? { file: built } : null;
}

export async function startServer({
    port = Number(process.env.PORT || 4173),
    lan = false,
    devUnlock = false,
    developer = devUnlock,
    serveTestBuilds = devUnlock || process.env.SERVE_TEST_WASM === '1',
    allowedOrigins = null,
    graceMs = 10_000,
    quiet = false,
    wasmPath = resolve(distDir, 'game.wasm'),
} = {}) {
    if (!existsSync(wasmPath)) {
        execFileSync(process.execPath, [resolve(webRoot, 'build.mjs')], { stdio: 'inherit' });
    }
    if (devUnlock && !existsSync(resolve(distDir, 'test.wasm'))) {
        execFileSync(process.execPath, [resolve(webRoot, 'build.mjs'), '--test'], {
            stdio: 'inherit',
        });
    }
    const wasmBytes = await readFile(wasmPath);
    const build = buildInfo();
    const manager = new RoomManager({ wasmBytes, buildId: build.id, graceMs });

    const server = createServer(async (request, response) => {
        try {
            const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
            if (developer && request.method === 'POST' && path === '/dev-report') {
                let body = '';
                for await (const chunk of request) {
                    body += chunk;
                    if (body.length > 65536) break;
                }
                try {
                    console.log(`[dev-report] ${JSON.stringify(JSON.parse(body))}`);
                    response.writeHead(204).end();
                } catch {
                    response.writeHead(400).end();
                }
                return;
            }
            if (path === '/health') {
                response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
                response.end('ok');
                return;
            }
            if (path === '/api/lan-info') {
                const actualPort = server.address()?.port || port;
                const ips = lan ? lanAddresses() : [];
                const urls = ips.map((ip) => `http://${ip}:${actualPort}/`);
                response.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Cache-Control': 'no-store',
                });
                response.end(
                    JSON.stringify({
                        ok: true,
                        lan,
                        encrypted: false,
                        buildId: build.id,
                        lanUrls: urls,
                    }),
                );
                return;
            }

            const found = locate(path, { developer });
            if (
                !found ||
                (!serveTestBuilds &&
                    (found.file?.endsWith('/test.wasm') || found.file?.endsWith('/oled-test.wasm')))
            ) {
                response.writeHead(404).end();
                return;
            }
            const file = found.page ? 'index.html' : found.file;
            const bytes = found.page
                ? Buffer.from(assembleHtml(undefined, { developer, devUnlock, build }))
                : await readFile(file);
            const headers = {
                'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
                'Cache-Control': 'no-store',
                'Accept-Ranges': 'bytes',
                'X-Content-Type-Options': 'nosniff',
            };
            const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
            if (range && (range[1] || range[2])) {
                const start = range[1]
                    ? Number(range[1])
                    : Math.max(0, bytes.length - Number(range[2]));
                const end =
                    range[1] && range[2]
                        ? Math.min(Number(range[2]), bytes.length - 1)
                        : bytes.length - 1;
                if (start > end || start >= bytes.length) {
                    response.writeHead(416, { 'Content-Range': `bytes */${bytes.length}` }).end();
                    return;
                }
                response.writeHead(206, {
                    ...headers,
                    'Content-Range': `bytes ${start}-${end}/${bytes.length}`,
                    'Content-Length': end - start + 1,
                });
                response.end(bytes.subarray(start, end + 1));
                return;
            }
            response.writeHead(200, headers);
            response.end(bytes);
        } catch {
            response.writeHead(404).end('Not found');
        }
    });

    const envOrigins = (process.env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((s) => normalizeOrigin(s.trim()))
        .filter(Boolean);

    attachWebSocketServer(server, {
        path: '/ws',
        isOriginAllowed: (origin) => {
            const norm = normalizeOrigin(origin);
            if (!norm) return false;
            if (allowedOrigins) return allowedOrigins.includes(norm);
            const actualPort = server.address()?.port || port;
            const valid = new Set([
                `http://127.0.0.1:${actualPort}`,
                `http://localhost:${actualPort}`,
                ...lanAddresses().map((ip) => `http://${ip}:${actualPort}`),
                ...envOrigins,
            ]);
            return valid.has(norm);
        },
        onConnection: (conn) => manager.attachConnection(conn),
    });

    const host = lan ? '0.0.0.0' : '127.0.0.1';
    await new Promise((resolveListen, rejectListen) => {
        server.once('error', rejectListen);
        server.listen(port, host, resolveListen);
    });

    const actualPort = server.address().port;
    const urls = lan ? lanAddresses().map((ip) => `http://${ip}:${actualPort}/`) : [];
    if (!quiet) {
        console.log(`Asteroids host server listening on http://127.0.0.1:${actualPort}/`);
        if (lan) {
            console.log(
                '[LAN WARNING] Bound to 0.0.0.0 over plain HTTP/WS (local network only, unencrypted).',
            );
            if (urls.length) {
                for (const url of urls) console.log(`  Guest URL: ${url}`);
            } else {
                console.log(
                    `  No external IPv4 interface detected; use http://<your-ip>:${actualPort}/`,
                );
            }
        }
    }

    const close = () =>
        new Promise((done) => {
            manager.shutdown();
            server.close(() => done());
        });

    return { server, manager, port: actualPort, buildId: build.id, urls, close };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    const args = new Set(process.argv.slice(2));
    const lan = args.has('--lan');
    const devUnlock = args.has('dev') || process.env.DEV_UNLOCK === '1';
    const port = Number(process.env.PORT || (devUnlock ? 4174 : 4173));
    const srv = await startServer({ port, lan, devUnlock, developer: devUnlock });
    const stop = async () => {
        await srv.close();
        process.exit(0);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
}

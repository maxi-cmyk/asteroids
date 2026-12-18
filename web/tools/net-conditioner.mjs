import { createConnection, createServer } from 'node:net';

// Lightweight TCP impairment proxy (latency, jitter, optional random stall/drop) for S4.9 acceptance.
export async function createConditioner({
    targetHost = '127.0.0.1',
    targetPort,
    listenHost = '127.0.0.1',
    listenPort = 0,
    latencyMs = 0,
    jitterMs = 0,
    dropPct = 0,
} = {}) {
    if (!targetPort) throw new TypeError('targetPort required');
    const sockets = new Set();
    const server = createServer((client) => {
        const upstream = createConnection({ host: targetHost, port: targetPort });
        sockets.add(client);
        sockets.add(upstream);

        let closed = false;
        const finish = () => {
            if (closed) return;
            closed = true;
            sockets.delete(client);
            sockets.delete(upstream);
            client.destroy();
            upstream.destroy();
        };

        const relay = (from, to) => {
            let queue = Promise.resolve();
            from.on('data', (chunk) => {
                if (dropPct > 0 && Math.random() * 100 < dropPct) return;
                const delay =
                    latencyMs + (jitterMs > 0 ? Math.round(Math.random() * jitterMs) : 0);
                queue = queue.then(
                    () =>
                        new Promise((res) => {
                            if (closed || !to.writable) {
                                res();
                                return;
                            }
                            if (delay <= 0) {
                                to.write(chunk, res);
                            } else {
                                setTimeout(() => {
                                    if (!closed && to.writable) to.write(chunk, res);
                                    else res();
                                }, delay);
                            }
                        }),
                );
            });
        };

        relay(client, upstream);
        relay(upstream, client);
        client.on('error', finish);
        upstream.on('error', finish);
        client.on('close', finish);
        upstream.on('close', finish);
    });

    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(listenPort, listenHost, resolve);
    });

    const address = server.address();
    return {
        port: address.port,
        close: () =>
            new Promise((resolve) => {
                for (const s of sockets) s.destroy();
                server.close(() => resolve());
            }),
    };
}

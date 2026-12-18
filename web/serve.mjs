import { startServer } from './server/index.mjs';

const args = new Set(process.argv.slice(2));
const devUnlock = args.has('dev') || process.env.DEV_UNLOCK === '1';
const lan = args.has('--lan') || devUnlock;
const port = Number(process.env.PORT || (devUnlock ? 4174 : 4173));

const srv = await startServer({ port, lan, developer: true, devUnlock });
const stop = async () => {
    await srv.close();
    process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

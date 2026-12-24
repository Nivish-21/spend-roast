// Runs the statement reader in a thread of its own, with a memory cap and a clock. A hostile PDF can only kill the thread.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { readStatement, StatementError } from './statement.js';

const LIMIT_MS = 15_000;
const HEAP_MB = 192;

if (!isMainThread && workerData?.statement) {
  readStatement(workerData.statement, workerData.password)
    .then((value) => parentPort.postMessage({ value }), (e) => parentPort.postMessage({ code: e instanceof StatementError ? e.code : 'broken' }));
}

export function readSafely(bytes, password, limitMs = LIMIT_MS) {
  return new Promise((yes, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { statement: new Uint8Array(bytes), password }, resourceLimits: { maxOldGenerationSizeMb: HEAP_MB }, stderr: true, stdout: true });
    const end = (act) => { clearTimeout(clock); w.terminate(); act(); };
    const clock = setTimeout(() => end(() => no(new StatementError('too-slow'))), limitMs);
    w.once('message', (m) => end(() => (m.code ? no(new StatementError(m.code)) : yes(m.value))));
    w.once('error', () => end(() => no(new StatementError('broken')))); // out of memory lands here
  });
}

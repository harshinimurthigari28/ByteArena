import { spawn } from 'node:child_process';
import crypto from 'node:crypto';

const MAX_OUTPUT = 64 * 1024;
// Docker needs time to create the container; the time limit is wall-clock and includes this slack.
export const STARTUP_SLACK_MS = 1500;

// Runs one program in a throwaway, network-less, resource-limited container.
export function runInSandbox({ lang, code, stdin, timeLimitMs, memoryMb }) {
  return new Promise((resolve) => {
    const name = 'judge-' + crypto.randomBytes(8).toString('hex');
    const { env, argv } = lang.command({ codeB64: Buffer.from(code, 'utf8').toString('base64') });
    const args = [
      'run', '--rm', '-i', '--name', name,
      '--network', 'none',
      '--memory', `${memoryMb}m`, '--memory-swap', `${memoryMb}m`,
      '--cpus', '0.5', '--pids-limit', '64',
      '--read-only', '--tmpfs', '/tmp:rw,noexec,nosuid,size=16m',
      '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      '--user', '65534:65534',
      // Pass env by name only so the code never appears in the host process list.
      ...Object.keys(env).flatMap((k) => ['-e', k]),
      lang.image, ...argv,
    ];

    const started = Date.now();
    let stdout = '', stderr = '', timedOut = false, truncated = false, spawnError = null, done = false;
    const kill = () => spawn('docker', ['kill', name], { stdio: 'ignore' }).on('error', () => {});

    const child = spawn('docker', args, { env: { ...process.env, ...env } });
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeLimitMs + STARTUP_SLACK_MS);

    child.stdout.on('data', (d) => {
      if (stdout.length < MAX_OUTPUT) stdout += d;
      else if (!truncated) { truncated = true; kill(); }
    });
    child.stderr.on('data', (d) => { if (stderr.length < MAX_OUTPUT) stderr += d; });
    child.on('error', (e) => { spawnError = e.message; });
    child.stdin.on('error', () => {});
    child.stdin.end(stdin ?? '');
    child.on('close', (exitCode) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve({ exitCode, stdout, stderr: stderr.slice(0, 4000), timedOut, truncated, spawnError, timeMs: Date.now() - started });
    });
  });
}

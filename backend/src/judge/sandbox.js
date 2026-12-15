import { config } from '../config.js';

const API_URL = 'https://api.onlinecompiler.io/api/run-code-sync/';
const REQUEST_SLACK_MS = 5000;
const MAX_RETRIES = 3;

function result({ exitCode = null, stdout = '', stderr = '', timedOut = false, truncated = false, spawnError = null, timeMs }) {
  return { exitCode, stdout, stderr, timedOut, truncated, spawnError, timeMs };
}

async function responseError(response) {
  const text = await response.text();
  try {
    const body = JSON.parse(text);
    return body.error || text || response.statusText;
  } catch {
    return text || response.statusText;
  }
}

function retryDelay(response) {
  const value = response.headers.get('retry-after');
  const seconds = Number(value);
  return value !== null && Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('The operation was aborted', 'AbortError'));
      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('The operation was aborted', 'AbortError'));
    };

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function execute(body, signal) {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        Authorization: config.onlineCompilerApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    });

    if (response.ok) return response;

    const delay = retryDelay(response);
    if (![429, 503].includes(response.status) || delay === null || attempt === MAX_RETRIES - 1) {
      throw new Error(`OnlineCompiler API ${response.status}: ${await responseError(response)}`);
    }

    await wait(delay, signal);
  }

  throw new Error('OnlineCompiler API request failed');
}

export async function runInSandbox({ lang, code, stdin, timeLimitMs, memoryMb }) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeLimitMs + REQUEST_SLACK_MS);

  try {
    const response = await execute({
      compiler: lang.compiler,
      code,
      input: stdin ?? '',
      time_limit: timeLimitMs / 1000,
      memory_limit: memoryMb,
    }, controller.signal);

    const data = await response.json();
    if (!Number.isInteger(data.exit_code) || typeof data.output !== 'string' || typeof data.error !== 'string') {
      throw new Error('OnlineCompiler API returned an invalid response');
    }

    const apiTimeMs = Number(data.time) * 1000;
    return result({
      exitCode: data.exit_code,
      stdout: data.output,
      stderr: data.error.slice(0, 4000),
      timedOut: data.exit_code === 124,
      truncated: data.truncated === true || data.exit_code === 153,
      timeMs: Number.isFinite(apiTimeMs) ? apiTimeMs : Date.now() - started,
    });
  } catch (error) {
    const timedOut = error.name === 'AbortError';
    return result({
      timedOut,
      spawnError: timedOut ? null : error.message,
      timeMs: Date.now() - started,
    });
  } finally {
    clearTimeout(timer);
  }
}

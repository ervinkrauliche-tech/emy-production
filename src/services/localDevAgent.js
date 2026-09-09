const AGENT_BASE = '/__emy_dev_agent';
const POLL_INTERVAL_MS = 2000;
const MAX_WAIT_MS = 30 * 60 * 1000;
const LOCAL_HOST_PATTERN = /^(?:localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
const IS_LOCAL_DEV = typeof window !== 'undefined' && LOCAL_HOST_PATTERN.test(window.location.hostname);

const EXPLICIT_DEV_PREFIX = /^(?:\/dev\b|dev\s*:|hermes\s*:|@hermes\b)/i;
const DEV_ACTION = /\b(?:ajust|ajeit|arrum|corrig|consert|implement|adicion|remov|alter|mud|edit|refator|restaur|crie|criar|faça|fazer|adicione|remova|corrija)\w*/i;
const DEV_TARGET = /\b(?:emy|app|c[oó]digo|arquivo|componente|bot[aã]o|layout|frontend|backend|live2d|tela|menu|css|react|vite|bug|erro|fun[cç][aã]o|server|servidor|kanban|hermes)\b/i;

export function isLocalDevAgentRequest(text = '', extraOptions = {}) {
  if (!IS_LOCAL_DEV) return false;
  if (extraOptions?.localDevAgent === true) return true;

  const value = String(text || '').trim();
  if (!value) return false;
  if (EXPLICIT_DEV_PREFIX.test(value)) return true;

  return DEV_ACTION.test(value) && DEV_TARGET.test(value);
}

export function isExplicitLocalDevAgentRequest(text = '') {
  return Boolean(IS_LOCAL_DEV && EXPLICIT_DEV_PREFIX.test(String(text || '').trim()));
}

function stripExplicitPrefix(text = '') {
  return String(text || '')
    .replace(/^(?:\/dev\b|dev\s*:|hermes\s*:|@hermes\b)\s*/i, '')
    .trim();
}

async function readJson(response) {
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error || `HTTP ${response.status}`;
    throw new Error(message);
  }
  return data;
}

export async function getLocalDevAgentHealth({ timeoutMs = 900 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${AGENT_BASE}/health`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    return await readJson(response);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function createLocalDevAgentJob(message) {
  const response = await fetch(`${AGENT_BASE}/v1/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: stripExplicitPrefix(message) || String(message || '').trim() }),
  });
  return await readJson(response);
}

export async function getLocalDevAgentJob(jobId) {
  const response = await fetch(`${AGENT_BASE}/v1/jobs/${encodeURIComponent(jobId)}`, {
    method: 'GET',
    cache: 'no-store',
  });
  return await readJson(response);
}

/** @param {string} jobId @param {{ onProgress?: (job: any) => void }} [options] */
export async function waitForLocalDevAgentJob(jobId, options = {}) {
  const onProgress = options.onProgress;
  const startedAt = Date.now();
  let lastProgress = '';

  while (Date.now() - startedAt < MAX_WAIT_MS) {
    const job = await getLocalDevAgentJob(jobId);
    const progress = String(job?.progress || job?.status || '').trim();
    if (progress && progress !== lastProgress) {
      lastProgress = progress;
      onProgress?.(job);
    }
    if (job?.status === 'done' || job?.status === 'failed') return job;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  throw new Error('O agente local excedeu o tempo máximo de execução.');
}

export function formatLocalDevAgentResult(job) {
  if (job?.status === 'done') {
    const shortSha = String(job?.commit_sha || '').slice(0, 8);
    return shortSha
      ? `Pronto. Coder, Reviewer e Tester aprovaram a alteração. Commit local: ${shortSha}.`
      : 'Pronto. Coder, Reviewer e Tester aprovaram a alteração.';
  }
  const error = String(job?.error || 'Falha desconhecida no agente local.').trim();
  return `Não consegui concluir a alteração. ${error}`;
}

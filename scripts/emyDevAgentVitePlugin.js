import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const HOST = '127.0.0.1';
const PORT = 8765;

async function isAgentHealthy() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 500);
  try {
    const response = await fetch(`http://${HOST}:${PORT}/health`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function emyDevAgentPlugin() {
  let child = null;

  return {
    name: 'emy-local-dev-agent',
    apply: 'serve',
    async configureServer(server) {
      if (process.platform !== 'win32' || process.env.EMY_DEV_AGENT === '0') return;
      if (await isAgentHealthy()) return;

      const localAppData = process.env.LOCALAPPDATA || '';
      const bridgeScript = join(localAppData, 'hermes', 'multiagent-bridge', 'emy_dev_agent_server.py');
      if (!existsSync(bridgeScript)) {
        console.warn('[emy-dev-agent] bridge script not found; normal Emy chat remains available.');
        return;
      }

      child = spawn('py', [
        '-3.11', bridgeScript,
        '--workspace', process.cwd(),
        '--host', HOST,
        '--port', String(PORT),
      ], {
        cwd: process.cwd(),
        stdio: ['ignore', 'inherit', 'inherit'],
        windowsHide: true,
      });

      child.on('error', (error) => {
        console.warn('[emy-dev-agent] failed to start:', error?.message || error);
      });

      server.httpServer?.once('close', () => {
        if (child && !child.killed) child.kill();
      });
    },
  };
}

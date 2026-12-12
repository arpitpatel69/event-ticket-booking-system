import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';

function launch(name, args) {
  const proc = isWindows
    ? spawn('cmd.exe', ['/c', 'npm', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
    : spawn('npm', args, { stdio: ['ignore', 'inherit', 'inherit'] });

  proc.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });
  return proc;
}

const backend = launch('backend', ['--prefix', 'backend', 'run', 'dev']);
const frontend = launch('frontend', ['--prefix', 'frontend', 'run', 'dev']);

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

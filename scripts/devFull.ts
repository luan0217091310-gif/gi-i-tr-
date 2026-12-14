import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const backend = spawn(npmCmd, ['run', 'server'], { stdio: 'inherit', shell: isWin });
const frontend = spawn(npmCmd, ['run', 'dev', '--', '--port', '5173', '--strictPort'], { stdio: 'inherit', shell: isWin });

const shutdown = () => {
  backend.kill();
  frontend.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
backend.on('exit', (code) => {
  if (code) console.error(`[dev:full] Backend thoát với mã ${code}`);
});
frontend.on('exit', (code) => {
  backend.kill();
  process.exit(code ?? 0);
});

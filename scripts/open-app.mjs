// Opens app/index.html in the default browser.
import { exec } from 'node:child_process';
import path from 'node:path';

const file = path.resolve('app/index.html');
const cmd = process.platform === 'win32' ? `start "" "${file}"`
  : process.platform === 'darwin' ? `open "${file}"` : `xdg-open "${file}"`;
exec(cmd);
console.log(`Opening ${file}`);

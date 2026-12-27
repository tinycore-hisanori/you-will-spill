'use strict';
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { app, BrowserWindow, session, ipcMain, safeStorage, shell } = require('electron');

const arg = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').split('=')[1] || '';
// After a restart, wait for the old process to go so both never share one profile.
for (let pid = Number(arg('after')), i = 0; pid && i < 100; i++) {
  try { process.kill(pid, 0); } catch { break; }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
}
// The SDK can block for a long time while winding down (seen after a rejected
// key), so leaving never waits for it. Files are written synchronously before this.
function hardExit() { session.defaultSession.flushStorageData(); setTimeout(() => process.kill(process.pid, 'SIGKILL'), 200); }

const DEMO = process.argv.includes('--demo');
const LAB = process.argv.includes('--lab');
const DATA = path.join(__dirname, 'data');
const keyFile = () => path.join(app.getPath('userData'), 'presage-key.bin');

function createWindow() {
  const win = new BrowserWindow({
    width: 1180, height: 860, minWidth: 960, minHeight: 600, fullscreen: !LAB && !process.argv.includes('--window'), backgroundColor: '#f4f1ea', autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'dist', 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  // The demo uses synthetic signals, so the native SDK is not loaded there.
  if (!DEMO) require('@smartspectra/node-sdk/main').bindSmartSpectraIpc(win);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // F11 switches full screen, Esc leaves it.
  win.webContents.on('before-input-event', (e, k) => {
    if (LAB || k.type !== 'keyDown') return;
    if (k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } else if (k.key === 'Escape' && win.isFullScreen()) win.setFullScreen(false);
  });
  win.loadFile(path.join(__dirname, LAB ? 'lab.html' : 'index.html'));
}

ipcMain.handle('lab:info', () => ({ demo: DEMO, version: app.getVersion(), lastError: arg('err') }));
ipcMain.handle('lab:loadKey', () => {
  try { return safeStorage.decryptString(fs.readFileSync(keyFile())); } catch { return ''; }
});
ipcMain.handle('lab:saveKey', (_e, k) => {
  if (!safeStorage.isEncryptionAvailable()) return false;   // never written in plain text
  fs.writeFileSync(keyFile(), safeStorage.encryptString(String(k)));
  return true;
});
ipcMain.handle('lab:forgetKey', () => { fs.rmSync(keyFile(), { force: true }); return true; });
ipcMain.handle('lab:save', (_e, name, text) => {
  if (!/^[\w.-]+\.(csv|json)$/.test(name)) throw new Error('bad file name');
  fs.mkdirSync(DATA, { recursive: true });
  const p = path.join(DATA, name);
  fs.writeFileSync(p, text, 'utf8');
  return p;
});
ipcMain.handle('lab:restart', (_e, code) => {
  const args = process.argv.slice(1).filter((a) => !/^--(after|err)=/.test(a));
  args.push(`--after=${process.pid}`); if (Number.isInteger(code)) args.push(`--err=${code}`);
  spawn(process.execPath, args, { detached: true, stdio: 'ignore', cwd: process.cwd() }).unref();
  hardExit();
});
ipcMain.handle('lab:quit', hardExit);
ipcMain.handle('lab:openData', () => { fs.mkdirSync(DATA, { recursive: true }); return shell.openPath(DATA); });

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, d) => {
    const url = (d && d.requestingUrl) || wc.getURL() || '';
    const t = (d && d.mediaTypes) || [];
    cb(permission === 'media' && t.length === 1 && t[0] === 'video' && url.startsWith('file://'));
  });
  createWindow();
});
app.on('window-all-closed', hardExit);

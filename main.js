'use strict';
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, session, ipcMain, safeStorage, shell } = require('electron');

const DEMO = process.argv.includes('--demo');
const DATA = path.join(__dirname, 'data');
const keyFile = () => path.join(app.getPath('userData'), 'presage-key.bin');

function createWindow() {
  const win = new BrowserWindow({
    width: 1180, height: 860, backgroundColor: '#f4f1ea', autoHideMenuBar: true,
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
  win.loadFile(path.join(__dirname, 'index.html'));
}

ipcMain.handle('lab:info', () => ({ demo: DEMO, version: app.getVersion() }));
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
ipcMain.handle('lab:openData', () => { fs.mkdirSync(DATA, { recursive: true }); return shell.openPath(DATA); });

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, d) => {
    const url = (d && d.requestingUrl) || wc.getURL() || '';
    const t = (d && d.mediaTypes) || [];
    cb(permission === 'media' && t.length === 1 && t[0] === 'video' && url.startsWith('file://'));
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());

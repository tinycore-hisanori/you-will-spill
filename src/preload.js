'use strict';
require('@smartspectra/node-sdk/preload');
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lab', {
  info: () => ipcRenderer.invoke('lab:info'),
  loadKey: () => ipcRenderer.invoke('lab:loadKey'),
  saveKey: (k) => ipcRenderer.invoke('lab:saveKey', k),
  forgetKey: () => ipcRenderer.invoke('lab:forgetKey'),
  save: (name, text) => ipcRenderer.invoke('lab:save', name, text),
  restart: (code) => ipcRenderer.invoke('lab:restart', code),
  quit: () => ipcRenderer.invoke('lab:quit'),
  openData: () => ipcRenderer.invoke('lab:openData'),
});

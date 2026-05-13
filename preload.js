const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('noti', {
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (c) => ipcRenderer.invoke('config:save', c),
  testAlert: () => ipcRenderer.invoke('alert:test'),
  getPort: () => ipcRenderer.invoke('app:getPort'),
  getStatus: () => ipcRenderer.invoke('app:status'),
  onStatusChange: (cb) => ipcRenderer.on('status:update', (_, s) => cb(s))
})

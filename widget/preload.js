const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mawazo', {
  size: h => ipcRenderer.send('size', h),
  move: (x, y) => ipcRenderer.send('move', x, y),
  drop: () => ipcRenderer.send('drop'),
  greeting: () => ipcRenderer.invoke('greeting'),
  hide: () => ipcRenderer.send('hide'),
  show: () => ipcRenderer.send('show'),
  onPop: cb => ipcRenderer.on('pop', cb),
  bounds: () => ipcRenderer.invoke('bounds'),
  ask: t => ipcRenderer.invoke('ask', t),
  openSite: q => ipcRenderer.send('open-site', q),
  menu: () => ipcRenderer.send('menu'),
  mic: () => ipcRenderer.invoke('mic'),
  asrReady: () => ipcRenderer.invoke('asr-ready'),
  transcribe: f32 => ipcRenderer.invoke('transcribe', f32),
  onProgress: cb => ipcRenderer.on('asr-progress', (_e, n) => cb(n)),
  onSide: cb => ipcRenderer.on('side', (_e, s) => cb(s)),
});

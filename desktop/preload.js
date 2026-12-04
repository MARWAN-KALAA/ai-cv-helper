const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('desktopInfo', {
  platform: process.platform,
  appName: 'AI CV Helper',
  version: '1.0.0',
});

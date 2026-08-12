const { contextBridge, ipcRenderer } = require('electron');

/* Exposes window.desktopStore with EXACTLY the method names GST-Suite.html already
   calls (it checks `if(window.desktopStore)` first, before falling back to the
   browser's File System Access API). No changes to GST-Suite.html are needed —
   this is why the app already had these hooks built in. */
contextBridge.exposeInMainWorld('desktopStore', {
  saveInvoices: (gstin, invoices) => ipcRenderer.invoke('desktop-save-invoices', gstin, invoices),
  listInvoices: (gstin) => ipcRenderer.invoke('desktop-list-invoices', gstin),
  saveReturnFile: (gstin, filename, textContent) => ipcRenderer.invoke('desktop-save-return-file', gstin, filename, textContent),
  loadReturnFile: (gstin, filename) => ipcRenderer.invoke('desktop-load-return-file', gstin, filename),
  saveReturnFileB64: (gstin, filename, base64Content) => ipcRenderer.invoke('desktop-save-return-file-b64', gstin, filename, base64Content)
});

/* Small extras for a "Backup folder: <path>" indicator or a manual re-pick button,
   if you want to wire either into the app's Settings screen later. Not required —
   the app works fully without ever calling these. */
contextBridge.exposeInMainWorld('desktopFolder', {
  get: () => ipcRenderer.invoke('desktop-get-folder'),
  pick: () => ipcRenderer.invoke('desktop-pick-folder')
});

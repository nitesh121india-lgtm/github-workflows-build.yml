const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch (e) { return {}; }
}
function writeConfig(cfg) {
  try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2)); } catch (e) { /* ignore */ }
}

function getBackupFolder() {
  const cfg = readConfig();
  return cfg.backupFolder || null;
}
function setBackupFolder(folderPath) {
  const cfg = readConfig();
  cfg.backupFolder = folderPath;
  writeConfig(cfg);
}

/* Ensure <folder>/<GSTIN>/ exists and return its path */
function gstinDir(gstin) {
  const folder = getBackupFolder();
  if (!folder) throw new Error('No backup folder is set yet.');
  const dir = path.join(folder, sanitize(gstin));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
function sanitize(name) {
  return String(name || '').replace(/[<>:"/\\|?*]/g, '_').trim() || 'UNKNOWN';
}

async function pickBackupFolder(win) {
  const res = await dialog.showOpenDialog(win, {
    title: 'Choose a folder for GST Suite backups',
    properties: ['openDirectory', 'createDirectory']
  });
  if (res.canceled || !res.filePaths[0]) return null;
  setBackupFolder(res.filePaths[0]);
  return res.filePaths[0];
}

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: 'GST Suite',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      /* GST-Suite.html opens the Tracker/Reco inside a srcdoc <iframe>, which is its OWN
         separate frame with its own window object — that's where saveInvoicesFile() etc.
         actually run. Without this flag, the preload script (and window.desktopStore)
         would only exist in the top-level window, not inside that iframe, and every
         desktopStore call would silently fail over to the browser file-picker path
         instead. This makes preload.js run in every frame, including that iframe. */
      nodeIntegrationInSubFrames: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'app', 'GST-Suite.html'));

  const menu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        {
          label: 'Change Backup Folder…',
          click: async () => {
            const folder = await pickBackupFolder(mainWindow);
            if (folder) {
              dialog.showMessageBox(mainWindow, {
                type: 'info',
                title: 'Backup Folder Updated',
                message: 'New backup folder set:\n' + folder,
                detail: 'Existing data in the previous folder is untouched. New saves will go to this folder from now on.'
              });
            }
          }
        },
        {
          label: 'Open Backup Folder',
          click: () => {
            const folder = getBackupFolder();
            if (folder) shell.openPath(folder);
            else dialog.showErrorBox('No Folder Set', 'Choose a backup folder first (File → Change Backup Folder…).');
          }
        },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { role: 'resetZoom' }
      ]
    }
  ]);
  Menu.setApplicationMenu(menu);

  mainWindow.once('ready-to-show', async () => {
    mainWindow.show();
    if (!getBackupFolder()) {
      const choice = await dialog.showMessageBox(mainWindow, {
        type: 'question',
        buttons: ['Choose Folder Now', 'Later'],
        defaultId: 0,
        title: 'Set up your backup folder',
        message: 'Where should GST Suite save your data on this computer?',
        detail: 'Every client, invoice, and filing record will be saved here automatically — real files, no browser permissions to re-grant. You can change this later from File → Change Backup Folder.'
      });
      if (choice.response === 0) await pickBackupFolder(mainWindow);
    }
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

/* ---------- IPC: the exact interface GST-Suite.html's window.desktopStore expects ---------- */

ipcMain.handle('desktop-save-invoices', async (evt, gstin, invoices) => {
  const dir = gstinDir(gstin);
  fs.writeFileSync(path.join(dir, 'invoices.json'), JSON.stringify({ gstin, invoices: invoices || [] }, null, 2));
  return true;
});

ipcMain.handle('desktop-list-invoices', async (evt, gstin) => {
  try {
    const dir = gstinDir(gstin);
    const p = path.join(dir, 'invoices.json');
    if (!fs.existsSync(p)) return [];
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    return data.invoices || [];
  } catch (e) { return []; }
});

ipcMain.handle('desktop-save-return-file', async (evt, gstin, filename, textContent) => {
  const dir = gstinDir(gstin);
  const safeName = path.basename(filename);
  /* Generated exports (GSTR-1 JSON/Excel from Excel→JSON, IFF converter, etc.) go in a
     Returns subfolder; the always-overwritten returns.json / ARN.txt live at the top level. */
  const targetDir = (safeName === 'returns.json' || safeName === 'ARN.txt') ? dir : path.join(dir, 'Returns');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, safeName), textContent, 'utf8');
  return true;
});

ipcMain.handle('desktop-load-return-file', async (evt, gstin, filename) => {
  try {
    const dir = gstinDir(gstin);
    const safeName = path.basename(filename);
    const p = path.join(dir, safeName);
    if (!fs.existsSync(p)) return null;
    return fs.readFileSync(p, 'utf8');
  } catch (e) { return null; }
});

ipcMain.handle('desktop-save-return-file-b64', async (evt, gstin, filename, base64Content) => {
  const dir = gstinDir(gstin);
  const safeName = path.basename(filename);
  const targetDir = path.join(dir, 'Returns');
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, safeName), Buffer.from(base64Content, 'base64'));
  return true;
});

ipcMain.handle('desktop-get-folder', async () => getBackupFolder());
ipcMain.handle('desktop-pick-folder', async () => pickBackupFolder(mainWindow));

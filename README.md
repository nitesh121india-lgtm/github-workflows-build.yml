# GST Suite — Desktop Edition (Electron)

A real desktop app wrapper around GST Suite v3.0, giving it genuine, unrestricted
local file storage — no browser permission grants to re-link after a cache clear,
no Chrome/Edge-only limitation. This uses the SAME per-GSTIN backup logic already
built into the app (`invoices.json`, `returns.json`, `ARN.txt` per client folder) —
`GST-Suite.html` itself is completely unmodified. It already checks for
`window.desktopStore` first before falling back to the browser's folder picker;
this project simply provides that object, backed by real file access.

## What you need (one-time, free)

- **Node.js** (which includes npm) — download from https://nodejs.org (LTS version).
  That's the only thing you need to install first.

## Build steps

1. Unzip this project anywhere.
2. Open a terminal/command prompt **in this folder**.
3. Install dependencies (downloads Electron itself — only needed once):
   ```
   npm install
   ```
4. To run it directly during development/testing:
   ```
   npm start
   ```
5. To build a proper Windows installer (`.exe`):
   ```
   npm run build
   ```
   The installer will appear in the `dist/` folder, e.g. `dist/GST Suite Setup 3.0.0.exe`.
   Give that single file to anyone — running it installs the app normally, with a
   Start Menu shortcut, like any other Windows program.

## What happens the first time it opens

You'll be asked to choose a folder — this is where every client's data will be
saved as real files on your computer:

```
<your chosen folder>/
  07ABCDE1234F1Z5/
    invoices.json      ← that client's invoices, always overwritten in place
    returns.json        ← filing status + ARN for every period
    ARN.txt              ← human-readable ARN list
    Returns/
      07ABCDE1234F1Z5_GSTR1_072026.json   ← generated exports (Excel→JSON, IFF converter, etc.)
  29XYZAB5678C1Z9/
    ...
```

You can change this folder later from **File → Change Backup Folder…**, or open it
directly from **File → Open Backup Folder**.

## Updating the app later

If I send you an updated `GST-Suite.html` in the future, just replace the file at
`app/GST-Suite.html` in this project and rebuild (`npm run build`) — your data stays
exactly where it is, since it lives in the backup folder, not inside the app itself.

## Known limitation, stated honestly

I can't compile the actual `.exe` inside the environment that generated this project —
building requires Windows/Electron tooling this sandbox doesn't have. The `npm run build`
step above is a single command that takes a few minutes on your own machine; after that
you have a real, distributable installer.

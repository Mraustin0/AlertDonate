process.on('uncaughtException', (err) => {
  console.error('[CRASH]', err.stack || err.message)
  try {
    const { dialog, app } = require('electron')
    dialog.showErrorBox('NotiDonation Crash', err.stack || err.message)
    app.exit(1)
  } catch {}
})

const { app, BrowserWindow, Tray, Menu, nativeImage, clipboard, ipcMain, dialog } = require('electron')
const path = require('path')

console.log('[main] loading...')

const { getConfig, saveConfig } = require('./config/config')
const { startServer, stopServer, sendTestAlert, reconnectTipMe, isConnected } = require('./server/server')

console.log('[main] modules loaded')

// Generate icons on first run
try { require('./assets/create-icon') } catch (e) { console.warn('[icons]', e.message) }

const isDev = process.argv.includes('--dev')
let tray = null
let configWindow = null

app.setAppUserModelId('th.notidonation.app')
app.on('window-all-closed', (e) => e.preventDefault())

app.whenReady().then(async () => {
  console.log('[main] app ready')
  const config = getConfig()

  // 1. Open config window FIRST so user always sees something
  openConfig()

  // 2. Start server (without TipMe yet)
  try {
    await startServer({ ...config, tipmeToken: '' })
    console.log('[main] server started')
  } catch (err) {
    console.error('[server] failed:', err.message)
    dialog.showErrorBox('NotiDonation — Server เริ่มไม่ได้', err.message)
  }

  // 3. Create tray (non-fatal)
  try {
    createTray(config)
    console.log('[main] tray created')
  } catch (err) {
    console.error('[tray] failed:', err.message)
  }

  // 4. Connect TipMe in background, doesn't block anything
  if (config.tipmeToken) {
    setTimeout(() => {
      try {
        reconnectTipMe(config.tipmeToken)
        console.log('[main] tipme connection initiated')
      } catch (err) {
        console.error('[tipme] connection failed:', err.message)
      }
    }, 1500)
  }

  setInterval(() => refreshTray(), 5000)
})

function loadTrayIcon() {
  const p = path.join(__dirname, 'assets', 'tray.png')
  try {
    const img = nativeImage.createFromPath(p)
    if (!img.isEmpty()) return img.resize({ width: 16, height: 16 })
  } catch (e) {
    console.warn('[tray icon]', e.message)
  }
  // Last-resort fallback: 1×1 gold pixel as PNG data URL
  return nativeImage.createFromDataURL(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIABQ' +
    'AABjkB6QAAAABJRU5ErkJggg=='
  )
}

function createTray(config) {
  tray = new Tray(loadTrayIcon())
  refreshTray()
  tray.on('double-click', openConfig)
}

function refreshTray() {
  if (!tray) return
  const config = getConfig()
  const connected = isConnected()

  const menu = Menu.buildFromTemplate([
    { label: `NotiDonation ${connected ? '🟢' : '🔴'}`, enabled: false },
    { type: 'separator' },
    { label: '⚙️  ตั้งค่า', click: openConfig },
    {
      label: '📋  คัดลอก Overlay URL',
      click: () => clipboard.writeText(`http://localhost:${config.port}/overlay`)
    },
    { label: '🎯  ทดสอบ Alert', click: () => sendTestAlert() },
    { type: 'separator' },
    { label: '❌  ออกจากโปรแกรม', click: () => { stopServer(); app.exit(0) } }
  ])

  tray.setContextMenu(menu)
  tray.setToolTip(`NotiDonation (port ${config.port})`)
}

function openConfig() {
  if (configWindow) { configWindow.focus(); return }

  const port = getConfig().port
  configWindow = new BrowserWindow({
    width: 540,
    height: 740,
    resizable: false,
    maximizable: false,
    title: 'NotiDonation — ตั้งค่า',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    backgroundColor: '#0f0f1a'
  })

  configWindow.webContents.on('did-finish-load', () => console.log('[config] page loaded'))
  configWindow.webContents.on('did-fail-load', (_, code, desc) => console.error('[config] FAIL:', code, desc))
  configWindow.webContents.on('render-process-gone', (_, details) => console.error('[config] renderer gone:', details))

  configWindow.loadURL(`http://localhost:${port}/config`)
  configWindow.setMenuBarVisibility(false)
  configWindow.on('closed', () => { configWindow = null })
  if (isDev) configWindow.webContents.openDevTools({ mode: 'detach' })
}

// ── IPC ──────────────────────────────────────────────────────────────────────
ipcMain.handle('config:get', () => getConfig())

ipcMain.handle('config:save', (_, updates) => {
  const clean = {
    tipmeToken: typeof updates.tipmeToken === 'string' ? updates.tipmeToken.slice(0, 500) : '',
    volume: Math.min(1, Math.max(0, parseFloat(updates.volume) || 0.8)),
    alertDuration: Math.min(60, Math.max(1, parseInt(updates.alertDuration) || 8)),
    port: Math.min(65535, Math.max(1024, parseInt(updates.port) || 4753)),
    setupDone: true
  }
  const saved = saveConfig(clean)
  reconnectTipMe(saved.tipmeToken)
  refreshTray()
  return { success: true }
})

ipcMain.handle('alert:test', () => {
  sendTestAlert()
  return { success: true }
})

ipcMain.handle('app:getPort', () => getConfig().port)

ipcMain.handle('app:status', () => ({
  connected: isConnected(),
  port: getConfig().port
}))

app.on('before-quit', () => stopServer())

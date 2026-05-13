const path = require('path')

let tipmeWindow = null
let _onDonation = null
let _ipcReady = false

function buildUrl(input) {
  if (!input) return null
  const t = input.trim()
  try {
    const u = new URL(t.startsWith('http') ? t : `https://tipme.in.th/overlay/${t}`)
    if (u.protocol !== 'https:') return null
    if (!u.hostname.endsWith('tipme.in.th')) return null
    return u.toString()
  } catch {
    return null
  }
}

function normalizeDonation(data) {
  return {
    username: data.username || data.name || data.user || data.donor || data.sender || 'ไม่ระบุชื่อ',
    amount: parseFloat(data.amount || data.tip || data.value || data.total || 0),
    currency: data.currency || 'THB',
    message: data.message || data.note || data.comment || data.text || '',
    timestamp: Date.now()
  }
}

function setupIpc() {
  if (_ipcReady) return
  _ipcReady = true
  const { ipcMain } = require('electron')

  ipcMain.on('tipme:donation', (_, payload) => {
    console.log('[TipMe] ✅ Donation:', payload)
    if (_onDonation) _onDonation(normalizeDonation(payload))
  })

  ipcMain.on('tipme:event', (_, { eventName, payload }) => {
    console.log(`[TipMe] 📡 event "${eventName}":`, JSON.stringify(payload).slice(0, 120))
  })

  ipcMain.on('tipme:dom-donation', (_, data) => {
    console.log('[TipMe] 🔎 DOM fallback:', data)
    if (_onDonation) {
      _onDonation({
        username: 'ผู้บริจาค',
        amount: data.amount,
        currency: 'THB',
        message: '',
        timestamp: Date.now()
      })
    }
  })
}

function connectTipMe(tokenOrUrl, onDonation) {
  _onDonation = onDonation

  const url = buildUrl(tokenOrUrl)
  if (!url) return

  setupIpc()

  const { BrowserWindow } = require('electron')

  if (tipmeWindow && !tipmeWindow.isDestroyed()) {
    tipmeWindow.destroy()
    tipmeWindow = null
  }

  // Create a 1px×1px, transparent, no-frame, no-focus window.
  // Even if Electron tries to "show" it, the user will never see it.
  tipmeWindow = new BrowserWindow({
    show: false,
    width: 1,
    height: 1,
    transparent: true,
    frame: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'tipme-preload.js'),
      contextIsolation: false,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })

  tipmeWindow.setOpacity(0)
  tipmeWindow.setIgnoreMouseEvents(true)

  // Mute audio immediately — TipMe's overlay has its own TTS that reads
  // the donor's name. We only want OUR overlay to make sound.
  tipmeWindow.webContents.setAudioMuted(true)

  tipmeWindow.loadURL(url)

  tipmeWindow.webContents.on('did-finish-load', () => {
    console.log('[TipMe] โหลด overlay สำเร็จ')
    tipmeWindow.setOpacity(0)
    tipmeWindow.webContents.setAudioMuted(true)
  })

  tipmeWindow.webContents.on('did-fail-load', (_, code, desc) => {
    console.error(`[TipMe] โหลดล้มเหลว (${code}): ${desc}`)
  })

  tipmeWindow.on('closed', () => { tipmeWindow = null })

  console.log(`[TipMe] กำลังโหลด: ${url}`)
}

function disconnectTipMe() {
  if (tipmeWindow && !tipmeWindow.isDestroyed()) {
    tipmeWindow.destroy()
    tipmeWindow = null
  }
}

function isConnectedTipMe() {
  return tipmeWindow !== null && !tipmeWindow.isDestroyed()
}

module.exports = { connectTipMe, disconnectTipMe, isConnectedTipMe }

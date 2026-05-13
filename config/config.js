const path = require('path')
const fs = require('fs')
const os = require('os')

const defaults = {
  tipmeToken: '',
  port: 4753,
  volume: 0.8,
  alertDuration: 8,
  setupDone: false
}

function getConfigPath() {
  try {
    const { app } = require('electron')
    const dir = path.join(app.getPath('userData'))
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    return path.join(dir, 'notidonation.json')
  } catch {
    return path.join(os.homedir(), '.notidonation.json')
  }
}

function getConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf8')
    return { ...defaults, ...JSON.parse(raw) }
  } catch {
    return { ...defaults }
  }
}

function saveConfig(updates) {
  const merged = { ...getConfig(), ...updates }
  fs.writeFileSync(getConfigPath(), JSON.stringify(merged, null, 2), 'utf8')
  return merged
}

module.exports = { getConfig, saveConfig }

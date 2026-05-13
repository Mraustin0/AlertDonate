const express = require('express')
const http = require('http')
const { Server } = require('socket.io')
const path = require('path')
const { connectTipMe, disconnectTipMe, isConnectedTipMe } = require('./tipme')
const { getConfig } = require('../config/config')

const app = express()
const httpServer = http.createServer(app)
const io = new Server(httpServer, { cors: { origin: 'http://localhost' } })

const overlayDir = path.join(__dirname, '..', 'renderer', 'overlay')
const configDir = path.join(__dirname, '..', 'renderer', 'config')

app.get('/overlay', (req, res) => {
  res.sendFile(path.join(overlayDir, 'index.html'))
})
app.use('/overlay', express.static(overlayDir))

app.get('/config', (req, res) => {
  res.sendFile(path.join(configDir, 'index.html'))
})
app.use('/config', express.static(configDir))

app.get('/health', (_, res) => res.json({ ok: true }))
app.get('/test-donation', (_, res) => {
  handleDonation({ username: 'TestUser', amount: 99, currency: 'THB', message: 'ทดสอบ Alert ข้อความยาวๆ เพื่อดู responsive 🎉', volume: 0.8, alertDuration: 8 })
  res.json({ ok: true })
})

io.on('connection', (socket) => {
  console.log('[Overlay] เชื่อมต่อ overlay:', socket.id)
  socket.on('disconnect', () => console.log('[Overlay] ออก:', socket.id))
})

function handleDonation(rawData) {
  const config = getConfig()
  const data = { ...rawData, volume: config.volume, alertDuration: config.alertDuration }
  console.log('[Donation] ส่งไปยัง overlay:', data.username, data.amount)
  io.emit('donation', data)
}

async function startServer(config) {
  return new Promise((resolve, reject) => {
    httpServer.listen(config.port, '127.0.0.1', () => {
      console.log(`[Server] ทำงานที่ http://localhost:${config.port}`)
      if (config.tipmeToken) {
        connectTipMe(config.tipmeToken, handleDonation)
      }
      resolve()
    })
    httpServer.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        reject(new Error(`Port ${config.port} ถูกใช้งานอยู่แล้ว\nกรุณาเปลี่ยน port ในการตั้งค่า`))
      } else {
        reject(err)
      }
    })
  })
}

function stopServer() {
  disconnectTipMe()
  httpServer.close()
}

function sendTestAlert() {
  const config = getConfig()
  handleDonation({
    username: 'StreamerFan_TH',
    amount: 99,
    currency: 'THB',
    message: 'ทดสอบระบบ Alert 🎉 ถ้าเห็นข้อความนี้แสดงว่าทุกอย่างพร้อมใช้งานแล้ว! ขอบคุณมากๆ นะครับ ขอให้สตรีมสนุกและมีคนดูเยอะๆ ด้วยนะ! ❤️',
    isTest: true
  })
}

function reconnectTipMe(token) {
  disconnectTipMe()
  if (token) connectTipMe(token, handleDonation)
}

function isConnected() {
  return isConnectedTipMe()
}

module.exports = { startServer, stopServer, sendTestAlert, reconnectTipMe, isConnected }

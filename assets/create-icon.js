// Generates assets/icon.png (16x16 gold) using pure Node.js — no dependencies
const zlib = require('zlib')
const fs = require('fs')
const path = require('path')

function crc32(buf) {
  const table = Array.from({ length: 256 }, (_, i) => {
    let c = i
    for (let j = 0; j < 8; j++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : (c >>> 1)
    return c >>> 0
  })
  let crc = 0xFFFFFFFF
  for (const b of buf) crc = (table[(crc ^ b) & 0xFF] ^ (crc >>> 8)) >>> 0
  return (crc ^ 0xFFFFFFFF) >>> 0
}

function pngChunk(type, data) {
  const t = Buffer.from(type)
  const len = Buffer.allocUnsafe(4)
  len.writeUInt32BE(data.length)
  const crcInput = Buffer.concat([t, data])
  const crcBuf = Buffer.allocUnsafe(4)
  crcBuf.writeUInt32BE(crc32(crcInput))
  return Buffer.concat([len, t, data, crcBuf])
}

function createGoldPNG(size = 32) {
  const rows = []
  for (let y = 0; y < size; y++) {
    const row = Buffer.allocUnsafe(1 + size * 4)
    row[0] = 0 // filter: None
    for (let x = 0; x < size; x++) {
      const cx = x - size / 2, cy = y - size / 2
      const r2 = cx * cx + cy * cy
      const isCircle = r2 <= (size / 2 - 1) * (size / 2 - 1)
      const i = 1 + x * 4
      if (isCircle) {
        row[i] = 0xFF; row[i+1] = 0xD7; row[i+2] = 0x00; row[i+3] = 0xFF
      } else {
        row[i] = 0; row[i+1] = 0; row[i+2] = 0; row[i+3] = 0
      }
    }
    rows.push(row)
  }
  const raw = Buffer.concat(rows)
  const compressed = zlib.deflateSync(raw)

  const ihdr = Buffer.allocUnsafe(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0 // RGBA

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

const assetsDir = path.join(__dirname)
const iconPath = path.join(assetsDir, 'icon.png')
const trayPath = path.join(assetsDir, 'tray.png')

if (!fs.existsSync(iconPath)) {
  fs.writeFileSync(iconPath, createGoldPNG(256))
  console.log('สร้าง icon.png แล้ว')
}
if (!fs.existsSync(trayPath)) {
  fs.writeFileSync(trayPath, createGoldPNG(16))
  console.log('สร้าง tray.png แล้ว')
}

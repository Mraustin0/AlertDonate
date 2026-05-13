const socket = io()
let audioCtx = null

// ── Sound synthesizer — 8 unique sounds, random pick each donation ──────────
const sounds = {
  coin(ctx, vol) {
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.connect(g); g.connect(ctx.destination)
      osc.type = 'sine'; osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.09
      g.gain.setValueAtTime(vol * 0.4, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
      osc.start(t); osc.stop(t + 0.28)
    })
  },
  chime(ctx, vol) {
    [1047, 1319, 1568, 2093].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.connect(g); g.connect(ctx.destination)
      osc.type = 'triangle'; osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.14
      g.gain.setValueAtTime(vol * 0.3, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.7)
      osc.start(t); osc.stop(t + 0.7)
    })
  },
  levelup(ctx, vol) {
    [392, 494, 587, 740, 880, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.connect(g); g.connect(ctx.destination)
      osc.type = 'square'; osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.065
      g.gain.setValueAtTime(vol * 0.15, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13)
      osc.start(t); osc.stop(t + 0.13)
    })
  },
  pop(ctx, vol) {
    const osc = ctx.createOscillator(), g = ctx.createGain()
    osc.connect(g); g.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(900, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.12)
    g.gain.setValueAtTime(vol * 0.55, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15)
    osc.start(); osc.stop(ctx.currentTime + 0.15)
  },
  sparkle(ctx, vol) {
    for (let i = 0; i < 6; i++) {
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.connect(g); g.connect(ctx.destination)
      osc.type = 'sine'; osc.frequency.value = 1400 + Math.random() * 900
      const t = ctx.currentTime + Math.random() * 0.28
      g.gain.setValueAtTime(vol * 0.18, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22)
      osc.start(t); osc.stop(t + 0.22)
    }
  },
  fanfare(ctx, vol) {
    [523, 659, 784, 659, 784, 1047, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.connect(g); g.connect(ctx.destination)
      osc.type = 'sawtooth'; osc.frequency.value = freq
      const t = ctx.currentTime + i * 0.09
      g.gain.setValueAtTime(vol * 0.12, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11)
      osc.start(t); osc.stop(t + 0.11)
    })
  },
  ding(ctx, vol) {
    const osc = ctx.createOscillator(), g = ctx.createGain()
    osc.connect(g); g.connect(ctx.destination)
    osc.type = 'sine'; osc.frequency.value = 1760
    g.gain.setValueAtTime(vol * 0.55, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9)
    osc.start(); osc.stop(ctx.currentTime + 0.9)
  },
  woosh(ctx, vol) {
    const len = Math.floor(ctx.sampleRate * 0.32)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1)
    const src = ctx.createBufferSource(); src.buffer = buf
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'
    bp.frequency.setValueAtTime(300, ctx.currentTime)
    bp.frequency.linearRampToValueAtTime(2200, ctx.currentTime + 0.22)
    bp.Q.value = 0.6
    const g = ctx.createGain()
    g.gain.setValueAtTime(vol * 0.38, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32)
    src.connect(bp); bp.connect(g); g.connect(ctx.destination)
    src.start(); src.stop(ctx.currentTime + 0.32)
  }
}

const soundKeys = Object.keys(sounds)

function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  if (audioCtx.state === 'suspended') audioCtx.resume()
  return audioCtx
}

function playRandom(vol = 0.8) {
  try {
    const ctx = getCtx()
    const key = soundKeys[Math.floor(Math.random() * soundKeys.length)]
    sounds[key](ctx, vol)
  } catch (e) {
    console.warn('[Sound] ไม่สามารถเล่นเสียงได้:', e.message)
  }
}

// ── TTS — reads only the donation message text ───────────────────────────────
function speakDonation(data) {
  if (!window.speechSynthesis) return
  if (!data.message || !data.message.trim()) return

  window.speechSynthesis.cancel()

  const utter = new SpeechSynthesisUtterance(data.message.trim())
  utter.volume = data.volume ?? 0.8
  utter.rate = 0.95
  utter.pitch = 1.0
  utter.lang = 'th-TH'

  // Prefer a Thai voice if installed
  const voices = window.speechSynthesis.getVoices()
  const thaiVoice = voices.find(v => v.lang === 'th-TH') || voices.find(v => v.lang.startsWith('th'))
  if (thaiVoice) utter.voice = thaiVoice

  setTimeout(() => window.speechSynthesis.speak(utter), 500)
}

// ── Particle burst ───────────────────────────────────────────────────────────
const particleEmojis = ['💰', '✨', '⭐', '🌟', '💛', '🎊', '🪙', '💫', '🔔']

function burst(cardEl) {
  const r = cardEl.getBoundingClientRect()
  const cx = r.left + r.width * 0.4
  const cy = r.top + r.height * 0.35

  for (let i = 0; i < 14; i++) {
    const p = document.createElement('div')
    p.className = 'particle'
    p.textContent = particleEmojis[Math.floor(Math.random() * particleEmojis.length)]

    const angle = (Math.PI * 2 / 14) * i + (Math.random() - 0.5) * 0.6
    const dist = 55 + Math.random() * 90
    const tx = Math.cos(angle) * dist
    const ty = Math.sin(angle) * dist - 30
    const dur = 0.9 + Math.random() * 0.4

    p.style.cssText = `left:${cx}px;top:${cy}px;--tx:${tx}px;--ty:${ty}px;--tr:${(Math.random()-0.5)*360}deg;--dur:${dur}s;animation-delay:${Math.random()*0.15}s`
    document.body.appendChild(p)
    setTimeout(() => p.remove(), (dur + 0.2) * 1000)
  }
}

// ── Format amount ────────────────────────────────────────────────────────────
function fmt(amount, currency) {
  const n = parseFloat(amount) || 0
  if (currency === 'THB') {
    return '฿' + n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  return n.toLocaleString() + ' ' + (currency || '')
}

function esc(str) {
  const d = document.createElement('div')
  d.textContent = String(str ?? '')
  return d.innerHTML
}

// ── Show donation card ───────────────────────────────────────────────────────
function showDonation(data) {
  const dur = (data.alertDuration || 8) * 1000
  const vol = data.volume ?? 0.8

  const card = document.createElement('div')
  card.className = 'card'
  card.innerHTML = `
    <div class="card-top">
      <div class="user-row">
        <span class="coin">💰</span>
        <span class="username">${esc(data.username)}</span>
      </div>
      <span class="badge">DONATED</span>
    </div>
    <div class="card-mid">
      <span class="amount">${fmt(data.amount, data.currency)}</span>
      <span class="tipme-tag">TipMe</span>
    </div>
    ${data.message ? `<div class="message">${esc(data.message)}</div>` : ''}
    <div class="progress"><div class="progress-fill" id="pf-${Date.now()}"></div></div>
  `

  document.getElementById('alerts').appendChild(card)

  // Start progress countdown
  const fill = card.querySelector('.progress-fill')
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      fill.style.transitionDuration = dur + 'ms'
      fill.style.width = '0%'
    })
  })

  // Particles + sound + TTS after card enters
  setTimeout(() => burst(card), 120)
  setTimeout(() => playRandom(vol), 60)
  speakDonation(data)

  // Dismiss
  setTimeout(() => {
    card.classList.add('out')
    setTimeout(() => card.remove(), 420)
  }, dur)
}

// ── Socket connection ────────────────────────────────────────────────────────
socket.on('donation', (data) => showDonation(data))

socket.on('connect', () => console.log('[Overlay] เชื่อมต่อ server แล้ว'))
socket.on('disconnect', () => console.log('[Overlay] หลุดการเชื่อมต่อ'))

// Pre-load TTS voices (async in some browsers)
if (window.speechSynthesis) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices()
}

// Allow AudioContext after first interaction (browser policy)
document.addEventListener('click', () => getCtx(), { once: true })

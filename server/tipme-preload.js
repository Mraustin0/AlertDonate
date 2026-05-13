// Runs inside the hidden TipMe window before any page scripts.
// Overrides window.WebSocket to intercept Socket.io messages.

const { ipcRenderer } = require('electron')

// ── Kill all sound/speech that TipMe's own page might play ─────────────────
// macOS speechSynthesis is system-level and bypasses webContents.setAudioMuted,
// so we no-op it directly. Same for Audio() and HTMLAudioElement.
try {
  if (window.speechSynthesis) {
    window.speechSynthesis.speak = () => {}
    window.speechSynthesis.cancel = () => {}
    window.speechSynthesis.pause = () => {}
    window.speechSynthesis.resume = () => {}
  }
  // Block any audio playback initiated by TipMe's overlay scripts
  const OrigAudio = window.Audio
  window.Audio = function () {
    const a = new OrigAudio(...arguments)
    a.play = () => Promise.resolve()
    a.muted = true
    a.volume = 0
    return a
  }
  // Also patch the prototype for `new Audio()` and `<audio>` elements
  const proto = HTMLMediaElement.prototype
  const origPlay = proto.play
  proto.play = function () {
    this.muted = true
    this.volume = 0
    return origPlay.call(this).catch(() => {})
  }
} catch (e) {}

const OrigWS = window.WebSocket

window.WebSocket = class extends OrigWS {
  constructor(url, protocols) {
    super(url, protocols)

    this.addEventListener('message', (event) => {
      try {
        const raw = event.data
        if (typeof raw !== 'string') return

        // Socket.io v4 event frame: 42["eventName", payload]
        if (raw.startsWith('42')) {
          const parsed = JSON.parse(raw.slice(2))
          if (!Array.isArray(parsed)) return

          const [eventName, payload] = parsed
          ipcRenderer.send('tipme:event', { eventName, payload })

          const donationEvents = ['donation', 'new_donation', 'tip', 'alert', 'donate', 'donateAlert', 'newAlert', 'streamAlert']
          if (donationEvents.includes(eventName)) {
            ipcRenderer.send('tipme:donation', payload)
          }
        }

        // Socket.io v2/v3 polling fallback: packets separated by \x1e
        if (raw.includes('\x1e')) {
          raw.split('\x1e').forEach(part => {
            if (part.startsWith('42')) {
              try {
                const parsed = JSON.parse(part.slice(2))
                if (Array.isArray(parsed)) {
                  const [eventName, payload] = parsed
                  ipcRenderer.send('tipme:event', { eventName, payload })
                  const donationEvents = ['donation', 'new_donation', 'tip', 'alert', 'donate', 'donateAlert']
                  if (donationEvents.includes(eventName)) {
                    ipcRenderer.send('tipme:donation', payload)
                  }
                }
              } catch {}
            }
          })
        }
      } catch {}
    })
  }
}

// Fallback: watch for DOM changes in case TipMe renders donation cards
const observer = new MutationObserver((mutations) => {
  for (const mut of mutations) {
    for (const node of mut.addedNodes) {
      if (node.nodeType !== 1) continue
      const text = node.textContent || ''
      const amountMatch = text.match(/฿\s*([\d,]+(?:\.\d{1,2})?)/)
      if (!amountMatch) continue

      // Looks like a donation card appeared in TipMe's own overlay
      ipcRenderer.send('tipme:dom-donation', {
        amount: parseFloat(amountMatch[1].replace(/,/g, '')),
        rawText: text.trim().slice(0, 300)
      })
    }
  }
})

window.addEventListener('DOMContentLoaded', () => {
  observer.observe(document.body, { childList: true, subtree: true })
})

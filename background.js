// Öffnet die Einstellungsseite, wenn das Toolbar-Symbol angeklickt wird.
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage())

// Beim ersten Installieren die Einstellungen einmalig öffnen.
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') chrome.runtime.openOptionsPage()
})

const GEMINI_MODEL = 'gemini-3.6-flash'

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'VSC_OPEN_OPTIONS') {
    chrome.runtime.openOptionsPage()
    sendResponse({ ok: true })
    return false
  }
  if (message?.type !== 'VSC_GEMINI_SUMMARY') return false

  ;(async () => {
    try {
      const { geminiApiKey = '' } = await chrome.storage.sync.get({ geminiApiKey: '' })
      const apiKey = String(geminiApiKey || '').trim()
      if (!apiKey) {
        sendResponse({ ok: false, error: 'API-Key nicht konfiguriert. Bitte in den Einstellungen hinterlegen.' })
        return
      }
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(message.payload),
        signal: AbortSignal.timeout(120000),
      })
      const rawText = await response.text()
      if (!response.ok) {
        let msg = `API Error ${response.status}`
        try {
          const err = JSON.parse(rawText)
          if (err.error?.message) msg += ': ' + err.error.message
        } catch {}
        if (!msg.includes(':')) msg += ': ' + rawText.substring(0, 300)
        sendResponse({ ok: false, error: msg })
        return
      }
      const data = JSON.parse(rawText)
      const text = data.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('')
      if (!text) {
        sendResponse({ ok: false, error: 'Keine Antwort von API: ' + JSON.stringify(data) })
        return
      }
      sendResponse({ ok: true, text })
    } catch (e) {
      sendResponse({ ok: false, error: e?.name === 'TimeoutError' ? 'Timeout (120s)' : `Netzwerkfehler: ${e?.message || e}` })
    }
  })()
  return true
})
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { tick, suite } = require('./harness')

const aiSummaryCode = fs.readFileSync(path.join(__dirname, '..', 'ai-summary.js'), 'utf8')
const backgroundCode = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8')

function makeNode(tag = 'div') {
  const listeners = new Map()
  const attrs = new Map()
  const node = {
    localName: tag,
    id: '',
    className: '',
    textContent: '',
    type: '',
    children: [],
    parentNode: null,
    nextSibling: null,
    style: {},
    setAttribute(k, v) { attrs.set(k, String(v)) },
    getAttribute(k) { return attrs.get(k) ?? null },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(fn)
    },
    dispatchEvent(event) {
      for (const fn of [...(listeners.get(event.type) ?? [])]) fn(event)
      return true
    },
    append(...items) {
      for (const item of items) {
        if (item && typeof item === 'object') item.parentNode = this
        this.children.push(item)
      }
    },
    replaceChildren(...items) {
      this.children = []
      this.append(...items)
    },
    remove() {
      if (this.parentNode) {
        this.parentNode.children = this.parentNode.children.filter(c => c !== this)
        this.parentNode = null
      }
    },
    insertBefore(newNode, refNode) {
      newNode.parentNode = this
      const idx = refNode ? this.children.indexOf(refNode) : -1
      if (idx >= 0) this.children.splice(idx, 0, newNode)
      else this.children.push(newNode)
      return newNode
    },
  }
  return node
}

function findById(root, id) {
  if (!root || typeof root !== 'object') return null
  if (root.id === id) return root
  for (const child of root.children || []) {
    const found = findById(child, id)
    if (found) return found
  }
  return null
}

function loadFallback({
  hostname = 'www.youtube.com',
  pathname = '/watch',
  search = '?v=abc123',
  nativeEnabled = false,
  fallbackEnabled = false,
  nativeTrigger = false,
  duration = 900,
  title = 'Test Video',
  geminiResponse = { ok: true, text: '## Kernaussage\n**Wichtig** und *klar*.\n- Punkt 1' },
  transcriptResponse = null,
} = {}) {
  const docListeners = new Map()
  const storageListeners = []
  const sentMessages = []
  const head = makeNode('head')
  const body = makeNode('body')
  const meta = makeNode('div')
  meta.id = 'meta'
  body.append(meta)
  const root = makeNode('html')
  root.append(head, body)
  const videoEl = { duration }
  const location = { hostname, pathname, search, href: `https://${hostname}${pathname}${search}` }

  const document = {
    documentElement: root,
    head,
    body,
    title: `${title} - YouTube`,
    getElementById: id => findById(root, id),
    createElement: tag => makeNode(tag),
    createTextNode: text => ({ nodeType: 3, textContent: String(text) }),
    querySelector: sel => {
      if (sel === '#video-summary ytd-expandable-metadata-renderer #collapsed-title') return nativeTrigger ? {} : null
      if (sel === 'video') return videoEl
      if (sel === '#meta') return meta
      return null
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set())
      docListeners.get(type).add(fn)
    },
    dispatchEvent(event) {
      for (const fn of [...(docListeners.get(event.type) ?? [])]) fn(event)
      return true
    },
  }

  const storage = { youtubeAiSummary: nativeEnabled, youtubeAiSummaryFallback: fallbackEnabled }
  vm.runInNewContext(aiSummaryCode, {
    document,
    location,
    URLSearchParams,
    btoa: str => Buffer.from(str, 'binary').toString('base64'),
    fetch: async () => ({ ok: Boolean(transcriptResponse), json: async () => transcriptResponse }),
    navigator: { clipboard: { writeText: async () => {} } },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    chrome: {
      storage: {
        sync: {
          get: (defaults, cb) => cb({ ...defaults, ...storage }),
        },
        onChanged: {
          addListener: fn => storageListeners.push(fn),
        },
      },
      runtime: {
        lastError: null,
        sendMessage: async msg => {
          sentMessages.push(msg)
          return geminiResponse
        },
      },
    },
  })

  return {
    sentMessages,
    container: () => findById(root, 'yt-ai-summary-container'),
    emitNative: available => document.dispatchEvent({ type: 'vsc-ai-summary-native', detail: { available, href: location.href } }),
    changeFallback: value => {
      storage.youtubeAiSummaryFallback = value
      for (const fn of storageListeners) fn({ youtubeAiSummaryFallback: { newValue: value } }, 'sync')
    },
  }
}

function loadBackground({ apiKey = '', fetchResponse = { ok: true, status: 200, body: '{"candidates":[{"content":{"parts":[{"text":"Zusammenfassung"}]}}]}' } } = {}) {
  let messageListener = null
  const fetchCalls = []
  vm.runInNewContext(backgroundCode, {
    AbortSignal,
    fetch: async (url, init) => {
      fetchCalls.push({ url, init })
      return {
        ok: fetchResponse.ok,
        status: fetchResponse.status,
        text: async () => fetchResponse.body,
      }
    },
    chrome: {
      action: { onClicked: { addListener() {} } },
      runtime: {
        onInstalled: { addListener() {} },
        onMessage: { addListener: fn => { messageListener = fn } },
        openOptionsPage() {},
      },
      storage: {
        sync: {
          get: async defaults => ({ ...defaults, geminiApiKey: apiKey }),
        },
      },
    },
  })
  return {
    fetchCalls,
    send: msg => new Promise(resolve => {
      const keepOpen = messageListener(msg, {}, resolve)
      if (!keepOpen) resolve(undefined)
    }),
  }
}

async function run() {
  const s = suite()

  {
    const env = loadFallback({ nativeEnabled: true, fallbackEnabled: true })
    await tick(10)
    env.emitNative(true)
    await tick(20)
    s.check('Bei vorhandener nativer Zusammenfassung startet kein Gemini-Fallback', env.sentMessages.length, 0)
    s.check('Bei nativer Zusammenfassung wird kein Fallback-Container erzeugt', env.container(), null)
  }

  {
    const env = loadFallback({ nativeEnabled: true, fallbackEnabled: true, duration: 900 })
    await tick(10)
    env.emitNative(false)
    await tick(20)
    s.check('Ohne native Zusammenfassung startet der Gemini-Fallback ab 10 Min.', env.sentMessages.length, 1)
    s.check('Fallback-Container wird im DOM angezeigt', Boolean(env.container()), true)
    const content = findById(env.container(), 'yt-ai-summary-content')
    s.check('Markdown-Zusammenfassung wird gerendert', content?.children?.length > 0, true)
  }

  {
    const env = loadFallback({ nativeEnabled: true, fallbackEnabled: true, duration: 599 })
    await tick(10)
    env.emitNative(false)
    await tick(20)
    s.check('Unter 10 Minuten Videolänge startet der Fallback nicht', env.sentMessages.length, 0)
  }

  {
    const env = loadFallback({ nativeEnabled: true, fallbackEnabled: false, duration: 900 })
    await tick(10)
    env.emitNative(false)
    await tick(20)
    s.check('Deaktivierter Fallback startet trotz fehlender nativer Zusammenfassung nicht', env.sentMessages.length, 0)
  }

  {
    const env = loadFallback({ nativeEnabled: false, fallbackEnabled: true, duration: 900 })
    await tick(20)
    s.check('Bei deaktivierter nativer Option startet der Fallback direkt', env.sentMessages.length, 1)
    env.changeFallback(false)
    await tick(10)
    s.check('Ausschalten des Fallbacks entfernt den Container', env.container(), null)
  }

  {
    const bg = loadBackground({ apiKey: '' })
    const res = await bg.send({ type: 'VSC_GEMINI_SUMMARY', payload: { contents: [] } })
    s.check('Ohne API-Key meldet background.js einen Konfigurationsfehler', res.ok, false)
    s.check('Fehlermeldung verweist auf Einstellungen', res.error.includes('API-Key'), true)
  }

  {
    const bg = loadBackground({ apiKey: 'AIzaTestKey' })
    const res = await bg.send({ type: 'VSC_GEMINI_SUMMARY', payload: { contents: [] } })
    s.check('Mit API-Key liefert background.js die Gemini-Antwort', res.ok, true)
    s.check('Antworttext wird weitergegeben', res.text, 'Zusammenfassung')
    s.check('API-Key wird im Header x-goog-api-key gesendet', bg.fetchCalls[0]?.init?.headers?.['x-goog-api-key'], 'AIzaTestKey')
  }

  return s.report()
}

if (require.main === module) run().then(f => process.exit(f ? 1 : 0)).catch(e => { console.error(e); process.exit(1) })
module.exports = { run }

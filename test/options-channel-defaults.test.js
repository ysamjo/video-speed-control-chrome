const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { tick, suite } = require('./harness')
const { DEFAULT_CHANNEL_RULES } = require('../rules')

const rulesCode = fs.readFileSync(path.join(__dirname, '..', 'rules.js'), 'utf8')
const optionsCode = fs.readFileSync(path.join(__dirname, '..', 'options', 'options.js'), 'utf8')

function makeElement(id = '') {
  const listeners = new Map()
  const el = {
    id, value: '', checked: false, hidden: false, disabled: false, textContent: '', className: '',
    children: [], dataset: {}, parent: null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(fn)
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn({ preventDefault() {} })
    },
    setAttribute() {},
    focus() {},
    append(...nodes) {
      for (const node of nodes) {
        if (node && typeof node === 'object') node.parent = this
        this.children.push(node)
      }
    },
    replaceChildren(...nodes) {
      this.children = []
      this.append(...nodes)
    },
    remove() {
      if (!this.parent) return
      const index = this.parent.children.indexOf(this)
      if (index >= 0) this.parent.children.splice(index, 1)
      this.parent = null
    },
    querySelector(selector) {
      const cls = selector.startsWith('.') ? selector.slice(1) : null
      for (const child of this.children) {
        if (!child || typeof child !== 'object') continue
        if (cls && child.className === cls) return child
        const nested = child.querySelector?.(selector)
        if (nested) return nested
      }
      return null
    },
  }
  return el
}

function loadOptions(stored = {}) {
  const ids = ['error', 'status', 'settings-fields', 'decrease', 'increase', 'toggle', 'speed', 'kids', 'live-tv', 'non-video', 'cinema', 'watch-later', 'ai-summary', 'ai-summary-fallback', 'gemini-api-key', 'playlist-runtime', 'timestamp-button', 'channels', 'settings', 'add-channel', 'reset', 'diagnose', 'diagnose-result']
  const elements = Object.fromEntries(ids.map(id => [id, makeElement(id)]))
  const data = { ...stored }
  const saved = []
  const document = {
    getElementById: id => elements[id],
    createElement: () => makeElement(),
  }
  vm.runInNewContext(`${rulesCode}\n${optionsCode}`, {
    document, console, URL, AbortSignal,
    chrome: {
      storage: {
        sync: {
          get: (defaults, cb) => {
            const result = { ...defaults, ...data }
            if (cb) cb(result)
            else return Promise.resolve(result)
          },
          set: payload => { saved.push(payload); Object.assign(data, payload); return Promise.resolve() },
        },
        onChanged: { addListener: () => {} },
      },
      tabs: { query: async () => [] },
      runtime: { lastError: null },
    },
  })
  return { elements, saved }
}

async function run() {
  const s = suite()

  {
    const { elements, saved } = loadOptions({
      channelSpeeds: [{ type: 'channel', pattern: '@sportstudio', aliases: ['channel/UCE0RhriywrL8XhXbo87tMKQ'], speed: 1.25 }],
    })
    await tick()
    const patterns = () => elements.channels.children.map(row => row.querySelector('.rule-pattern')?.value)
    s.check('Altinstallation zeigt alle 56 Standardkanäle', elements.channels.children.length, DEFAULT_CHANNEL_RULES.length)
    s.check('Altinstallation ergänzt @sportstudiofussball', patterns().includes('@sportstudiofussball'), true)
    s.check('Altinstallation ergänzt @seriea', patterns().includes('@seriea'), true)

    const serieARow = elements.channels.children.find(row => row.querySelector('.rule-pattern')?.value === '@seriea')
    serieARow.remove()
    elements.settings.dispatch('submit')
    await tick()

    s.check('Speichern schreibt kompakte Abweichungen statt aller Standards', saved[0]?.channelSpeeds?.length, 1)
    s.check('Speichern bewahrt geändertes Tempo von @sportstudio', saved[0]?.channelSpeeds?.[0]?.speed, 1.25)
    s.check('Speichern merkt entfernten Standardkanal @seriea', JSON.stringify(saved[0]?.removedDefaultChannels), JSON.stringify(['@seriea']))

    elements.reset.dispatch('click')
    await tick()
    s.check('Zurücksetzen speichert leere Abweichungen', JSON.stringify(saved[1]?.channelSpeeds), JSON.stringify([]))
    s.check('Zurücksetzen leert entfernte Standardkanäle', JSON.stringify(saved[1]?.removedDefaultChannels), JSON.stringify([]))
    s.check('Zurücksetzen stellt alle 56 Kanäle wieder dar', elements.channels.children.length, DEFAULT_CHANNEL_RULES.length)
  }

  return s.report()
}

module.exports = { run }

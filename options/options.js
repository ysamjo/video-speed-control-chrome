// Einstellungsseite: explizit speichern, Änderungen gelten live in offenen Tabs.
const { DEFAULT_CHANNEL_RULES, channelKey, compactChannelRules, mergeDefaultRules, removedDefaultPatterns, validSpeed } = VSC_RULES
const DEFAULTS = {
  hotkeys: { decrease: 's', increase: 'd', toggle: 'r' },
  playbackSpeed: 1.8,
  channelSpeeds: DEFAULT_CHANNEL_RULES,
  removedDefaultChannels: null,
  youtubeKidsNormalSpeed: true,
  liveTvNormalSpeed: true,
  nonVideoSitesNormalSpeed: true,
  youtubeAiSummary: false,
  youtubeAiSummaryFallback: false,
  geminiApiKey: '',
  cinemaMode: true,
  watchLaterCleanup: true,
  playlistRuntime: true,
  timestampButton: true,
}
const FIELDS = ['decrease', 'increase', 'toggle']
const $ = id => document.getElementById(id)
let rowId = 0
let dirty = false // ungespeicherte Eingaben nicht durch Live-Änderungen aus anderen Tabs überschreiben

const clearError = () => { $('error').hidden = true }
const showError = (message, field) => {
  $('error').textContent = message
  $('error').hidden = false
  ;(field || $('error')).focus()
}
const showStatus = text => { $('status').textContent = text }

const addRule = (rule = { type: 'channel', pattern: '', speed: 1 }, focus = false) => {
  const id = ++rowId
  const row = document.createElement('fieldset')
  row.className = 'rule'
  row.dataset.type = rule.type
  row.savedPattern = rule.pattern
  row.aliases = rule.aliases || []
  const legend = document.createElement('legend')
  legend.textContent = rule.type === 'url' ? 'Bestehende URL-Regel' : 'YouTube-Kanal'
  row.append(legend)
  const fields = document.createElement('div')
  fields.className = 'rule-fields'
  const patternLabel = document.createElement('label')
  patternLabel.htmlFor = `pattern-${id}`
  patternLabel.textContent = rule.type === 'url' ? 'URL enthält' : 'Kanal'
  const pattern = document.createElement('input')
  Object.assign(pattern, { id: `pattern-${id}`, name: `pattern-${id}`, className: 'rule-pattern', value: rule.pattern, required: true, autocomplete: 'off', spellcheck: false })
  pattern.setAttribute('autocapitalize', 'off')
  pattern.setAttribute('autocorrect', 'off')
  pattern.setAttribute('aria-describedby', 'channels-help')
  pattern.placeholder = rule.type === 'url' ? 'example.com/videos' : '@sportstudio'
  patternLabel.append(pattern)
  const speedLabel = document.createElement('label')
  speedLabel.htmlFor = `rate-${id}`
  speedLabel.textContent = 'Tempo (×)'
  const rate = document.createElement('input')
  Object.assign(rate, { id: `rate-${id}`, name: `rate-${id}`, className: 'rule-speed', type: 'number', min: '0.25', max: '10', step: '0.01', value: rule.speed, required: true })
  rate.setAttribute('inputmode', 'decimal')
  speedLabel.append(rate)
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.textContent = 'Entfernen'
  remove.addEventListener('click', () => { row.remove(); $('add-channel').focus(); clearError(); showStatus('Änderungen noch nicht gespeichert.') })
  fields.append(patternLabel, speedLabel, remove)
  row.append(fields)
  $('channels').append(row)
  if (focus) pattern.focus()
}

const render = settings => {
  for (const id of FIELDS) $(id).value = settings.hotkeys?.[id] || DEFAULTS.hotkeys[id]
  $('speed').value = validSpeed(settings.playbackSpeed) ?? DEFAULTS.playbackSpeed
  $('kids').checked = settings.youtubeKidsNormalSpeed !== false
  $('live-tv').checked = settings.liveTvNormalSpeed !== false
  $('non-video').checked = settings.nonVideoSitesNormalSpeed !== false
  $('ai-summary').checked = settings.youtubeAiSummary === true
  $('ai-summary-fallback').checked = settings.youtubeAiSummaryFallback === true
  $('gemini-api-key').value = settings.geminiApiKey || ''
  $('cinema').checked = settings.cinemaMode !== false
  $('watch-later').checked = settings.watchLaterCleanup !== false
  $('playlist-runtime').checked = settings.playlistRuntime !== false
  $('timestamp-button').checked = settings.timestampButton !== false
  $('channels').replaceChildren()
  mergeDefaultRules(settings.channelSpeeds, settings.removedDefaultChannels).forEach(rule => addRule(rule))
}

const resolveAliases = async pattern => {
  if (!/^(?:@|channel\/|c\/|user\/)/.test(pattern)) return []
  const response = await fetch(`https://www.youtube.com/${pattern}`, { credentials: 'omit', signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error('Kanal nicht erreichbar')
  const html = await response.text()
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const canonical = channelKey(doc.querySelector('meta[property="og:url"]')?.content || '')
  const match = html.match(/"vanityChannelUrl":"([^"\\]*(?:\\.[^"\\]*)*)"/)
  const handle = match ? channelKey(JSON.parse(`"${match[1]}"`)) : ''
  if (!canonical.startsWith('channel/')) throw new Error('Kanal konnte nicht eindeutig erkannt werden')
  return [...new Set([canonical, handle].filter(Boolean))]
}

const save = async event => {
  event.preventDefault()
  clearError()
  showStatus('')
  const hotkeys = Object.fromEntries(FIELDS.map(id => [id, $(id).value]))
  for (const id of FIELDS) {
    if (hotkeys[id].trim().length !== 1) return showError('Bitte für jede Aktion genau ein Zeichen festlegen.', $(id))
    if (FIELDS.some(other => other !== id && hotkeys[id].toLowerCase() === hotkeys[other].toLowerCase())) {
      return showError('Jede Taste darf nur einmal vergeben sein.', $(id))
    }
  }
  const speed = validSpeed($('speed').value)
  if (speed === null) return showError('Bitte ein Standardtempo zwischen 0,25 und 10 eingeben.', $('speed'))
  const rules = []
  const seen = new Set()
  for (const row of $('channels').children) {
    const field = row.querySelector('.rule-pattern')
    const rate = row.querySelector('.rule-speed')
    const type = row.dataset.type
    const pattern = type === 'channel' ? channelKey(field.value) : field.value.trim().toLowerCase()
    if (!pattern) return showError('Bitte einen @Handle, Kanal-Link oder exakten Kanalnamen eingeben.', field)
    const value = validSpeed(rate.value)
    if (value === null) return showError('Bitte ein Kanaltempo zwischen 0,25 und 10 eingeben.', rate)
    const key = `${type}:${pattern}`
    if (seen.has(key)) return showError('Für diesen Kanal oder dieses URL-Muster gibt es bereits eine Regel.', field)
    seen.add(key)
    rules.push({ type, pattern, speed: value, aliases: row.savedPattern === pattern ? row.aliases : [] })
  }
  $('settings-fields').disabled = true
  try {
    for (const rule of rules) {
      if (rule.type === 'channel' && !rule.aliases.length) rule.aliases = await resolveAliases(rule.pattern)
    }
    await chrome.storage.sync.set({ hotkeys, playbackSpeed: speed, channelSpeeds: compactChannelRules(rules), removedDefaultChannels: removedDefaultPatterns(rules), youtubeKidsNormalSpeed: $('kids').checked, liveTvNormalSpeed: $('live-tv').checked, nonVideoSitesNormalSpeed: $('non-video').checked, youtubeAiSummary: $('ai-summary').checked, youtubeAiSummaryFallback: $('ai-summary-fallback').checked, geminiApiKey: $('gemini-api-key').value.trim(), cinemaMode: $('cinema').checked, watchLaterCleanup: $('watch-later').checked, playlistRuntime: $('playlist-runtime').checked, timestampButton: $('timestamp-button').checked })
    dirty = false
    // Nach erfolgreicher Auflösung Aliasse behalten, auch wenn die Seite offen bleibt.
    ;[...$('channels').children].forEach((row, index) => { row.savedPattern = rules[index].pattern; row.aliases = rules[index].aliases })
    showStatus('Gespeichert – gilt ab sofort in allen Tabs.')
  } catch (e) { showError(`Speichern fehlgeschlagen: ${e.message}. Bitte Verbindung und Kanal-Link prüfen.`) }
  finally { $('settings-fields').disabled = false }
}

$('settings').addEventListener('submit', save)
$('settings').addEventListener('input', () => { dirty = true; clearError(); showStatus('Änderungen noch nicht gespeichert.') })
$('add-channel').addEventListener('click', () => { addRule(undefined, true); showStatus('Änderungen noch nicht gespeichert.') })
$('reset').addEventListener('click', async () => {
  clearError()
  try {
    const defaults = { ...DEFAULTS, channelSpeeds: [], removedDefaultChannels: [] }
    await chrome.storage.sync.set(defaults)
    dirty = false
    render(defaults)
    showStatus('Standard wiederhergestellt: sportstudio, YouTube Kids und YouTube Music 1,0×, sonst 1,8×; Live-TV-Seiten (z. B. ARD/ZDF) und Nicht-Video-Websites 1,0×, KI-Zusammenfassung aus, Kino-Modus und Später-ansehen-Aufräumer an.')
  } catch (e) { showError(`Zurücksetzen fehlgeschlagen: ${e.message}`) }
})
const isYouTubeUrl = url => {
  try {
    const host = new URL(url).hostname
    return /(^|\.)youtube(-nocookie)?\.com$/.test(host) || /(^|\.)youtubekids\.com$/.test(host)
  } catch { return false }
}
const formatRate = value => value == null ? '–' : `${String(Math.round(value * 100) / 100).replace('.', ',')}×`
const ruleLabel = rule => {
  if (!rule) return 'unbekannt'
  if (rule.key === 'global') return `Standardtempo (${formatRate(rule.rate)})`
  if (rule.key === 'kids') return `YouTube Kids (${formatRate(rule.rate)})`
  if (rule.key === 'music') return `YouTube Music (${formatRate(rule.rate)})`
  if (rule.key === 'live-tv') return `Live-TV (${formatRate(rule.rate)})`
  if (rule.key === 'non-video') return `Nicht-Video-Website (${formatRate(rule.rate)})`
  if (rule.key.startsWith('channel:')) return `Kanalregel ${rule.key.slice(8)} (${formatRate(rule.rate)})`
  if (rule.key.startsWith('url:')) return `URL-Regel ${rule.key.slice(4)} (${formatRate(rule.rate)})`
  return `${rule.key} (${formatRate(rule.rate)})`
}
const channelLabel = data => {
  if (data.channelName) return data.channelName
  const key = (data.channels || []).find(value => !value.startsWith('channel/'))
  return key || (data.channels || [])[0] || 'nicht erkannt'
}
const addDiagnosisRow = (list, term, value) => {
  const dt = document.createElement('dt')
  dt.textContent = term
  const dd = document.createElement('dd')
  dd.textContent = value
  list.append(dt, dd)
}
const renderDiagnosis = results => {
  const box = $('diagnose-result')
  box.replaceChildren()
  if (!results.length) {
    const empty = document.createElement('p')
    empty.className = 'hint'
    empty.textContent = 'Keine offenen YouTube-Tabs gefunden. Öffne ein YouTube-Video und prüfe erneut.'
    box.append(empty)
    return
  }
  for (const { tab, data, error } of results) {
    const card = document.createElement('article')
    card.className = 'diagnose-card'
    const title = document.createElement('h3')
    title.textContent = data?.title || tab.title || tab.url || 'YouTube-Tab'
    card.append(title)
    if (error || !data) {
      const message = document.createElement('p')
      message.className = 'hint'
      message.textContent = error || 'Keine Antwort vom Tab.'
      card.append(message)
      box.append(card)
      continue
    }
    const list = document.createElement('dl')
    addDiagnosisRow(list, 'Kanal', channelLabel(data))
    addDiagnosisRow(list, 'Regel', ruleLabel(data.rule))
    addDiagnosisRow(list, 'Aktuelles Tempo', `${formatRate(data.currentRate)}${data.manual ? ' (manuell für dieses Video)' : ''}`)
    addDiagnosisRow(list, 'Standardtempo', formatRate(data.storedSpeed))
    addDiagnosisRow(list, 'YouTube Kids', data.kids ? 'ja' : 'nein')
    addDiagnosisRow(list, 'YouTube Music', data.music ? 'ja' : 'nein')
    addDiagnosisRow(list, 'Live-TV-Seite', data.liveTv ? 'ja' : 'nein')
    addDiagnosisRow(list, 'Video-Website', data.videoSite ? 'ja' : 'nein')
    card.append(list)
    box.append(card)
  }
}
const diagnoseTabs = async () => {
  const box = $('diagnose-result')
  const status = document.createElement('p')
  status.className = 'hint'
  status.textContent = 'Prüfe offene YouTube-Tabs …'
  box.replaceChildren(status)
  let tabs
  try {
    tabs = (await chrome.tabs.query({})).filter(tab => tab.id != null && isYouTubeUrl(tab.url))
  } catch (e) {
    renderDiagnosis([{ tab: {}, data: null, error: `Tabs konnten nicht gelesen werden: ${e.message}` }])
    return
  }
  const results = await Promise.all(tabs.map(async tab => {
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { type: 'VSC_DIAGNOSE' }, { frameId: 0 })
      return { tab, data: response?.ok ? response.data : null, error: response?.error || null }
    } catch {
      return { tab, data: null, error: 'Erweiterung auf diesem Tab nicht aktiv – Seite neu laden.' }
    }
  }))
  renderDiagnosis(results)
}

$('diagnose').addEventListener('click', diagnoseTabs)

// S/D im Video schreibt direkt in chrome.storage.sync. Eine bereits offene
// Einstellungsseite muss das übernehmen, sonst würde ihr alter Wert beim nächsten
// Speichern das neue Standardtempo überschreiben.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || dirty || changes.playbackSpeed?.newValue == null) return
  const value = validSpeed(changes.playbackSpeed.newValue)
  if (value === null || validSpeed($('speed').value) === value) return
  $('speed').value = value
  showStatus(`Standardtempo aus einem anderen Tab übernommen: ${formatRate(value)}.`)
})

const load = async () => {
  try {
    render(await chrome.storage.sync.get(DEFAULTS))
    dirty = false
    $('settings-fields').disabled = false
  } catch (e) { showError(`Einstellungen konnten nicht geladen werden: ${e.message}`) }
  diagnoseTabs()
}
load()

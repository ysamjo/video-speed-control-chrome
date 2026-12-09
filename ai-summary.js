// Gemini-KI-Zusammenfassung als Fallback, wenn YouTube keine native Zusammenfassung anbietet.
(() => {
  const NATIVE_KEY = 'youtubeAiSummary'
  const FALLBACK_KEY = 'youtubeAiSummaryFallback'
  const MODEL = 'gemini-3.6-flash'
  const MIN_DURATION_SECONDS = 10 * 60
  const MAX_TRANSCRIPT_CHARS = 150000
  const CONTAINER_ID = 'yt-ai-summary-container'
  const STYLE_ID = 'yt-ai-summary-styles'

  let nativeEnabled = false
  let fallbackEnabled = false
  let isProcessing = false
  let activeHref = ''
  let lastNativeUnavailableHref = ''

  const isYouTube = () => /(^|\.)youtube(-nocookie)?\.com$/i.test(location.hostname)
  const isWatch = () => isYouTube() && location.pathname === '/watch'
  const getVideoId = () => new URLSearchParams(location.search).get('v')
  const hasNativeTrigger = () => Boolean(document.querySelector('#video-summary ytd-expandable-metadata-renderer #collapsed-title'))

  const removeContainer = () => {
    document.getElementById?.(CONTAINER_ID)?.remove()
  }

  const ensureStyles = () => {
    if (document.getElementById?.(STYLE_ID)) return
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = `
      @keyframes vscAiSlideIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes vscAiSpin { to { transform: rotate(360deg); } }
      #${CONTAINER_ID} { margin: 16px 0; padding: 16px; background: #1f1f1f; border-radius: 12px; border: 1px solid #333; font-family: 'Roboto', 'Arial', sans-serif; color: #fff; animation: vscAiSlideIn 0.3s ease; }
      #${CONTAINER_ID} h3 { margin: 0 0 12px 0; font-size: 16px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
      #${CONTAINER_ID} .sparkle { color: #f9ab00; }
      #yt-ai-summary-content { line-height: 1.6; font-size: 14px; }
      #yt-ai-summary-content p { margin: 6px 0; }
      #yt-ai-summary-content strong { color: #f9ab00; }
      #yt-ai-summary-content ul { margin: 8px 0; padding-left: 20px; }
      #yt-ai-summary-content li { margin: 4px 0; }
      #yt-ai-summary-content .yt-ai-md-heading { margin: 12px 0 6px; color: #f9ab00; font-weight: 600; }
      .yt-ai-summary-loading { display: flex; align-items: center; gap: 12px; color: #aaa; }
      .yt-ai-summary-spinner { width: 20px; height: 20px; border: 2px solid #333; border-top-color: #f9ab00; border-radius: 50%; animation: vscAiSpin 1s linear infinite; }
      .yt-ai-summary-error { color: #ff6b6b; background: rgba(255,107,107,0.1); padding: 12px; border-radius: 8px; }
      .yt-ai-summary-actions { margin-top: 12px; display: flex; gap: 8px; }
      .yt-ai-summary-btn { padding: 6px 12px; border: none; border-radius: 6px; font-size: 13px; cursor: pointer; transition: background 0.2s; }
      .yt-ai-summary-btn.primary { background: #f9ab00; color: #000; }
      .yt-ai-summary-btn.primary:hover { background: #e69c00; }
      .yt-ai-summary-btn.secondary { background: #333; color: #fff; }
      .yt-ai-summary-btn.secondary:hover { background: #444; }
    `
    ;(document.head || document.documentElement)?.append(style)
  }

  // Trusted-Types-sicherer DOM-Aufbau ohne innerHTML.
  const el = (tag, className, text) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
  }

  const makeHeader = (emoji, text) => {
    const h3 = el('h3')
    h3.append(el('span', 'sparkle', emoji), document.createTextNode(' ' + text))
    return h3
  }

  const makeButton = (id, variant, label, onClick) => {
    const btn = el('button', `yt-ai-summary-btn ${variant}`, label)
    btn.id = id
    btn.type = 'button'
    btn.addEventListener('click', onClick)
    return btn
  }

  const parseInline = (text, parent) => {
    text.split(/\*\*(.+?)\*\*/g).forEach((part, i) => {
      if (i % 2 === 1) {
        parent.append(el('strong', null, part))
        return
      }
      part.split(/\*(.+?)\*/g).forEach((p, j) => {
        if (j % 2 === 1) parent.append(el('em', null, p))
        else if (p) parent.append(document.createTextNode(p))
      })
    })
  }

  const renderMarkdown = (text, container) => {
    let list = null
    for (const raw of text.split('\n')) {
      const line = raw.trim()
      if (!line) { list = null; continue }
      const heading = line.match(/^(#{1,3})\s+(.*)$/)
      if (heading) {
        list = null
        const node = el(['h2', 'h3', 'h4'][heading[1].length - 1], 'yt-ai-md-heading')
        parseInline(heading[2], node)
        container.append(node)
        continue
      }
      const item = line.match(/^[-*]\s+(.*)$/) || line.match(/^\d+[.)]\s+(.*)$/)
      if (item) {
        if (!list) {
          list = el('ul')
          container.append(list)
        }
        const li = el('li')
        parseInline(item[1], li)
        list.append(li)
        continue
      }
      list = null
      const p = el('p')
      parseInline(line, p)
      container.append(p)
    }
  }

  const parseISODuration = iso => {
    const match = String(iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
    if (!match) return null
    return (Number(match[1]) || 0) * 3600 + (Number(match[2]) || 0) * 60 + (Number(match[3]) || 0)
  }

  const getVideoDuration = () => {
    const video = document.querySelector('video')
    if (Number.isFinite(video?.duration) && video.duration > 0) return Math.floor(video.duration)
    const metaDuration = document.querySelector('meta[itemprop="duration"]')?.getAttribute?.('content')
    if (metaDuration) {
      const parsed = parseISODuration(metaDuration)
      if (parsed !== null) return parsed
    }
    const player = document.querySelector('#movie_player, .html5-video-player')
    if (typeof player?.getDuration === 'function') {
      const d = Math.floor(player.getDuration())
      if (Number.isFinite(d) && d > 0) return d
    }
    return null
  }

  const waitForDuration = () => new Promise(resolve => {
    const immediate = getVideoDuration()
    if (immediate !== null) return resolve(immediate)
    const startHref = location.href
    const interval = setInterval(() => {
      if (location.href !== startHref) {
        clearInterval(interval)
        clearTimeout(timeout)
        return resolve(null)
      }
      const d = getVideoDuration()
      if (d !== null) {
        clearInterval(interval)
        clearTimeout(timeout)
        resolve(d)
      }
    }, 500)
    const timeout = setTimeout(() => {
      clearInterval(interval)
      resolve(null)
    }, 10000)
  })

  const getVideoTitle = () => {
    const heading = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, #title h1 yt-formatted-string')?.textContent?.trim()
    if (heading) return heading
    const metaTitle = document.querySelector('meta[property="og:title"]')?.getAttribute?.('content')
    if (metaTitle) return metaTitle
    return (document.title || '').replace(/ - YouTube$/, '')
  }

  const b64ProtobufVideoId = videoId => {
    const bytes = [0x0a, videoId.length, ...[...videoId].map(c => c.charCodeAt(0))]
    return btoa(String.fromCharCode(...bytes))
  }

  const parseGetTranscriptResponse = data => {
    const segments = data?.actions?.[0]?.updateEngagementPanelAction?.content
      ?.transcriptRenderer?.content?.transcriptSearchPanelRenderer
      ?.body?.transcriptSegmentListRenderer?.initialSegments
    if (segments?.length) {
      const events = []
      for (const seg of segments) {
        const r = seg?.transcriptSegmentRenderer
        if (!r) continue
        const text = r.cue?.simpleText ?? (r.cue?.runs?.map(x => x.text).join('') ?? '')
        if (text) events.push({ segs: [{ utf8: text }] })
      }
      if (events.length) return { events }
    }
    const cueGroups = data?.actions?.[0]?.updateEngagementPanelAction?.content
      ?.transcriptRenderer?.body?.transcriptBodyRenderer?.cueGroups
    if (cueGroups?.length) {
      const events = []
      for (const group of cueGroups) {
        for (const cue of group?.transcriptCueGroupRenderer?.cues || []) {
          const text = cue?.transcriptCueRenderer?.cue?.simpleText
          if (text) events.push({ segs: [{ utf8: text }] })
        }
      }
      if (events.length) return { events }
    }
    return null
  }

  const fetchTranscriptViaInnertube = async videoId => {
    try {
      const response = await fetch('https://www.youtube.com/youtubei/v1/get_transcript', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: { client: { clientName: 'WEB', clientVersion: '2.20240801.00.00', hl: 'de' } },
          params: b64ProtobufVideoId(videoId),
        }),
      })
      if (!response.ok) return null
      return parseGetTranscriptResponse(await response.json())
    } catch {
      return null
    }
  }

  const extractTranscriptText = transcriptData => {
    if (!transcriptData?.events) return ''
    return transcriptData.events
      .filter(e => e.segs)
      .map(e => e.segs.map(s => s.utf8).join(''))
      .join(' ')
      .replace(/\n/g, ' ')
      .trim()
  }

  const insertSummaryContainer = container => {
    const selectors = ['#info-container', '#meta', '.ytd-video-primary-info-renderer', '#above-the-fold', '#movie_player', '.html5-video-player']
    let target = null
    for (const sel of selectors) {
      target = document.querySelector(sel)
      if (target) break
    }
    if (target?.parentNode) target.parentNode.insertBefore(container, target.nextSibling)
  }

  const getOrCreateContainer = () => {
    let container = document.getElementById?.(CONTAINER_ID)
    if (container) return container
    ensureStyles()
    container = el('div')
    container.id = CONTAINER_ID
    return container
  }

  const showToast = message => {
    ensureStyles()
    const toast = el('div', null, message)
    toast.setAttribute?.('style', 'position:fixed;bottom:24px;right:24px;background:#333;color:#fff;padding:12px 20px;border-radius:8px;z-index:9999;')
    document.body?.append(toast)
    setTimeout(() => toast.remove?.(), 2000)
  }

  const showLoading = () => {
    const container = getOrCreateContainer()
    const loading = el('div', 'yt-ai-summary-loading')
    loading.append(el('div', 'yt-ai-summary-spinner'), el('span', null, `${MODEL} analysiert das Video...`))
    container.replaceChildren(makeHeader('✨', 'KI-Zusammenfassung wird erstellt...'), loading)
    insertSummaryContainer(container)
  }

  const showSummary = summary => {
    const container = getOrCreateContainer()
    const content = el('div')
    content.id = 'yt-ai-summary-content'
    renderMarkdown(summary, content)
    const actions = el('div', 'yt-ai-summary-actions')
    actions.append(
      makeButton('yt-ai-summary-copy', 'secondary', 'Kopieren', () => {
        navigator.clipboard?.writeText(summary).then(
          () => showToast('Zusammenfassung kopiert!'),
          () => showToast('Kopieren fehlgeschlagen'),
        )
      }),
      makeButton('yt-ai-summary-refresh', 'secondary', 'Neu generieren', () => runFallback(true)),
    )
    container.replaceChildren(makeHeader('✨', `KI-Zusammenfassung (${MODEL})`), content, actions)
    insertSummaryContainer(container)
  }

  const showError = message => {
    const container = getOrCreateContainer()
    const actions = el('div', 'yt-ai-summary-actions')
    actions.append(
      makeButton('yt-ai-summary-retry', 'primary', 'Erneut versuchen', () => runFallback(true)),
      makeButton('yt-ai-summary-config', 'secondary', 'Einstellungen öffnen', () => {
        chrome.runtime.sendMessage({ type: 'VSC_OPEN_OPTIONS' })
      }),
    )
    container.replaceChildren(makeHeader('⚠️', 'Fehler bei der Zusammenfassung'), el('div', 'yt-ai-summary-error', message), actions)
    insertSummaryContainer(container)
  }

  const buildPayload = (transcript, title, duration, videoUrl) => {
    const hasTranscript = Boolean(transcript && transcript.trim())
    const truncated = hasTranscript && transcript.length > MAX_TRANSCRIPT_CHARS
    const prompt = hasTranscript
      ? `Fasse folgendes YouTube-Video anhand des Transkripts zusammen. Das Video ist ${Math.floor(duration / 60)} Minuten lang.\n\nTitel: "${title}"\n\nTranskript:\n${transcript.substring(0, MAX_TRANSCRIPT_CHARS)}\n\nErstelle eine strukturierte deutsche Zusammenfassung mit:\n1. **Kernaussage** (1-2 Sätze)\n2. **Wichtigste Punkte** (5-7 Bullet Points)\n3. **Fazit/Erkenntnis**${truncated ? '\n\n(Hinweis: Das Transkript wurde aus Platzgründen gekürzt.)' : ''}`
      : `Analysiere das verknüpfte YouTube-Video und fasse es auf Deutsch zusammen. Das Video ist ${Math.floor(duration / 60)} Minuten lang.\n\nTitel: "${title}"\n\nErstelle eine strukturierte Zusammenfassung mit:\n1. **Kernaussage** (1-2 Sätze)\n2. **Wichtigste Punkte** (5-7 Bullet Points)\n3. **Fazit/Erkenntnis**`
    const parts = hasTranscript
      ? [{ text: prompt }]
      : [{ fileData: { fileUri: videoUrl } }, { text: prompt }]
    return {
      contents: [{ parts }],
      generationConfig: {
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    }
  }

  const runFallback = async (force = false) => {
    if (!fallbackEnabled || !isWatch()) return
    if (isProcessing) return
    if (!force && document.getElementById?.(CONTAINER_ID)) return
    if (hasNativeTrigger()) return
    if (nativeEnabled && !force && lastNativeUnavailableHref !== location.href) return

    const targetHref = location.href
    const videoId = getVideoId()
    if (!videoId) return

    const duration = await waitForDuration()
    if (duration === null || duration < MIN_DURATION_SECONDS) return
    if (!fallbackEnabled || location.href !== targetHref || hasNativeTrigger()) return

    const title = getVideoTitle()
    isProcessing = true
    activeHref = targetHref
    showLoading()

    try {
      const transcriptData = await fetchTranscriptViaInnertube(videoId)
      let transcript = transcriptData ? extractTranscriptText(transcriptData) : ''
      if (transcript.length < 100) transcript = ''
      const videoUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
      const payload = buildPayload(transcript, title, duration, videoUrl)
      const response = await chrome.runtime.sendMessage({ type: 'VSC_GEMINI_SUMMARY', payload })
      if (location.href !== targetHref || !fallbackEnabled || hasNativeTrigger()) return
      if (response?.ok && response.text) showSummary(response.text)
      else showError(response?.error || 'Keine Antwort von Gemini erhalten.')
    } catch (error) {
      if (location.href === targetHref && fallbackEnabled && !hasNativeTrigger()) {
        showError(error?.message || String(error))
      }
    } finally {
      if (activeHref === targetHref) isProcessing = false
    }
  }

  const onNavigate = () => {
    removeContainer()
    isProcessing = false
    activeHref = ''
    lastNativeUnavailableHref = ''
    if (fallbackEnabled && !nativeEnabled) runFallback()
  }

  const init = () => {
    if (!isYouTube()) return
    try {
      chrome.storage.sync.get({ [NATIVE_KEY]: false, [FALLBACK_KEY]: false }, res => {
        if (chrome.runtime.lastError) return
        nativeEnabled = res[NATIVE_KEY] === true
        fallbackEnabled = res[FALLBACK_KEY] === true
        if (fallbackEnabled && !nativeEnabled) runFallback()
      })
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync') return
        if (changes[NATIVE_KEY] != null) nativeEnabled = changes[NATIVE_KEY].newValue === true
        if (changes[FALLBACK_KEY] != null) {
          fallbackEnabled = changes[FALLBACK_KEY].newValue === true
          if (!fallbackEnabled) removeContainer()
          else if (!nativeEnabled) runFallback()
          else if (lastNativeUnavailableHref === location.href) runFallback()
        }
      })
    } catch {}

    document.addEventListener('vsc-ai-summary-native', event => {
      const detail = event?.detail
      if (!detail || detail.href !== location.href) return
      if (detail.available) {
        lastNativeUnavailableHref = ''
        removeContainer()
      } else {
        lastNativeUnavailableHref = detail.href
        runFallback()
      }
    })
    document.addEventListener('yt-navigate-finish', onNavigate, true)
  }

  init()
})()

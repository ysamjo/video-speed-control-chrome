const { load, press, tick, suite } = require('./harness')
const { isYouTubeMusic, resolve, normalizeRules } = require('../rules')

const loc = (hostname, pathname = '/watch?v=one') => ({ hostname, pathname, href: `https://${hostname}${pathname}` })
const MUSIC = { hostname: 'music.youtube.com', pathname: '/watch?v=one', storedSpeed: 1.8, cinema: false }

async function run() {
  const s = suite()

  for (const hostname of ['music.youtube.com', 'www.music.youtube.com', 'MUSIC.YOUTUBE.COM']) {
    s.check(`${hostname} ist YouTube Music`, isYouTubeMusic(hostname), true)
  }
  for (const hostname of ['www.youtube.com', 'youtubekids.com', 'music.youtube.com.evil', 'evilmusic.youtube.com', 'example.com']) {
    s.check(`${hostname} ist kein YouTube Music`, isYouTubeMusic(hostname), false)
  }

  s.check('YouTube Music hat Vorrang vor Kanalregeln',
    resolve({ location: loc('music.youtube.com'), channels: ['@sportstudio'], rules: normalizeRules([{ type: 'channel', pattern: '@sportstudio', speed: 2 }]), speed: 1.8 }).key, 'music')
  s.check('YouTube Music hat Vorrang vor URL-Regeln',
    resolve({ location: loc('music.youtube.com'), rules: normalizeRules([{ type: 'url', pattern: 'music.youtube', speed: 2 }]), speed: 1.8 }).rate, 1)
  s.check('YouTube Music ist fest auf 1,0×',
    resolve({ location: loc('music.youtube.com'), speed: 2.5 }).rate, 1)

  {
    const env = load({
      ...MUSIC, channel: '@sportstudio',
      channelRules: [
        { type: 'channel', pattern: '@sportstudio', speed: 2 },
        { type: 'url', pattern: 'music.youtube', speed: 2.5 },
      ],
    })
    s.check('YouTube Music startet trotz Sportkanal mit 1,0×', env.video.playbackRate, 1)
    s.check('YouTube Music ändert das Standardtempo nicht', env.savedSpeed(), 1.8)
    const data = env.diagnose().data
    s.check('Diagnose erkennt YouTube Music', data.music, true)
    s.check('Diagnose nennt die YouTube-Music-Regel', data.rule.key, 'music')
    s.check('Diagnose nennt 1,0× als Regel-Tempo', data.rule.rate, 1)
    s.check('Diagnose nennt 1,0× als laufendes Tempo', data.currentRate, 1)

    env.advance(6000)
    press(env.winListeners, 'd'); await tick()
    s.check('Hotkey überschreibt YouTube Music temporär', env.video.playbackRate, 1.1)
    await tick(600)
    s.check('Manuelle Auswahl bleibt auf dem laufenden Titel', env.video.playbackRate, 1.1)

    env.navigate('/watch?v=two')
    s.check('Nächster Titel startet wieder mit 1,0×', env.video.playbackRate, 1)
    env.changeStoredSpeed(2.4)
    s.check('Geändertes Standardtempo lässt YouTube Music auf 1,0×', env.video.playbackRate, 1)
  }

  {
    const env = load({ ...MUSIC, channel: null })
    env.changeStoredSpeed(2.2)
    s.check('Live-Standardtempo ändert YouTube Music nicht', env.video.playbackRate, 1)
  }

  {
    const env = load({ hostname: 'www.youtube.com', pathname: '/watch?v=one', storedSpeed: 1.8, cinema: false, channelRules: [] })
    s.check('Normales YouTube nutzt weiter das Standardtempo', env.video.playbackRate, 1.8)
    s.check('Diagnose meldet auf YouTube kein YouTube Music', env.diagnose().data.music, false)
  }

  {
    const env = load({ hostname: 'music.youtube.com.evil', pathname: '/watch?v=one', storedSpeed: 2.1, cinema: false, nonVideo: false })
    s.check('Ähnliche Fremd-Domain nutzt das Standardtempo', env.video.playbackRate, 2.1)
  }
  {
    const env = load({ hostname: 'music.youtube.com.evil', pathname: '/watch?v=one', storedSpeed: 2.1, cinema: false })
    s.check('Ähnliche Fremd-Domain löst keine Music-Regel aus', env.diagnose().data.music, false)
    s.check('Ähnliche Fremd-Domain fällt auf Nicht-Video-Website', env.diagnose().data.rule.key, 'non-video')
    s.check('Ähnliche Fremd-Domain startet mit 1,0×', env.video.playbackRate, 1)
  }

  return s.report()
}

module.exports = { run }

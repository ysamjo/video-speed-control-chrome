const { load, press, tick, suite } = require('./harness')
const { isLiveTv, resolve, normalizeRules } = require('../rules')
const loc = (hostname, pathname) => ({ hostname, pathname, href: `https://${hostname}${pathname}` })
async function run() {
  const s = suite()
  for (const [hostname, pathname] of [
    ['www.ardmediathek.de', '/live'],
    ['www.ardmediathek.de', '/livestream/ur-am-statt_ard-1'],
    ['www.zdf.de', '/zdfmediathek/livestream'],
    ['www.zdf.de', '/zdfmediathek/livestream/zdf'],
    ['www.arte.tv', '/de/live'],
    ['www.3sat.de', '/livestream'],
    ['www.phoenix.de', '/live'],
    ['www.kika.de', '/live'],
    ['www.joyn.de', '/live'],
    ['www.joyn.de', '/livetv/prosieben-live'],
    ['www.rtlplus.de', '/live'],
    ['www.rtl.de', '/live-tv'],
    ['www.prosieben.de', '/live-tv'],
    ['www.n-tv.de', '/livestream'],
    ['www.servustv.com', '/live'],
    ['tvthek.orf.at', '/live'],
    ['www.wdr.de', '/livestream'],
    ['m.das-erste.de', '/live'],
    ['www.tagesschau24.de', '/livestream'],
  ]) s.check(`Live-TV ${hostname}${pathname}`, isLiveTv(loc(hostname, pathname)), true)

  for (const [hostname, pathname] of [
    ['www.ardmediathek.de', '/videos/123'],
    ['www.zdf.de', '/zdfmediathek/beitrag/video/123'],
    ['www.arte.tv', '/de/videos/RC-123'],
    ['www.joyn.de', '/serien/123-folge-1'],
    ['www.rtlplus.de', '/filme/123'],
    ['www.wdr.de', '/mediathek/podcasts/123'],
    ['www.youtube.com', '/live/abc'],
    ['www.youtube.com', '/watch?v=abc'],
    ['www.ardmediathek.de.evil', '/live'],
    ['ardmediathek.de.evil.com', '/live'],
    ['example.com', '/live'],
  ]) s.check(`Kein Live-TV ${hostname}${pathname}`, isLiveTv(loc(hostname, pathname)), false)

  s.check('Live-TV-Priorität vor URL-Regel und Standardtempo',
    resolve({ location: loc('www.ardmediathek.de', '/live'), rules: normalizeRules([{ type: 'url', pattern: 'ardmediathek', speed: 2 }]), speed: 1.8 }).key, 'live-tv')
  s.check('Live-TV-Toggle aus schaltet auf URL-Regel',
    resolve({ location: loc('www.ardmediathek.de', '/live'), rules: normalizeRules([{ type: 'url', pattern: 'ardmediathek', speed: 2 }]), speed: 1.8, liveTv: false }).rate, 2)
  s.check('Live-TV-Rate ist 1,0',
    resolve({ location: loc('www.zdf.de', '/zdfmediathek/livestream'), speed: 2.4 }).rate, 1)

  {
    const env = load({ hostname: 'www.ardmediathek.de', pathname: '/live', storedSpeed: 1.8 })
    s.check('ARD-Livestream startet mit 1,0×', env.video.playbackRate, 1)
    s.check('Live-TV schreibt Standardtempo nicht um', env.savedSpeed(), 1.8)
    env.advance(6000)
    env.video.playbackRate = 1.5
    await tick()
    s.check('Player-Auswahl im Live-TV für dieses Video erlaubt', env.video.playbackRate, 1.5)
    press(env.winListeners, 'd')
    s.check('Hotkey überschreibt Live-TV-Vorgabe temporär', env.video.playbackRate, 1.6)
    s.check('Anschließend gilt wieder die Live-TV-Regel', env.diagnose().data.rule.key, 'live-tv')
    env.changeLiveTv(false)
    s.check('Abschalten gibt Standardtempo frei', env.video.playbackRate, 1.8)
    s.check('Diagnose meldet Live-TV-Seite', env.diagnose().data.liveTv, true)
  }
  {
    const env = load({ hostname: 'www.zdf.de', pathname: '/zdfmediathek/livestream', storedSpeed: 2.2, liveTv: false })
    s.check('Live-TV-Vorgabe aus: ZDF-Livestream nutzt Standardtempo', env.video.playbackRate, 2.2)
    env.changeLiveTv(true)
    s.check('Live-TV-Vorgabe an: ZDF-Livestream gilt 1,0×', env.video.playbackRate, 1)
  }
  for (const [hostname, pathname] of [
    ['www.ardmediathek.de', '/videos/123'],
    ['www.zdf.de', '/zdfmediathek/beitrag/123'],
    ['www.arte.tv', '/de/videos/RC-123'],
    ['www.joyn.de', '/serien/123'],
  ]) {
    const env = load({ hostname, pathname, storedSpeed: 1.8 })
    s.check(`Mediathek-Video ${hostname}${pathname} bleibt beim Standardtempo`, env.video.playbackRate, 1.8)
  }
  {
    const env = load({ hostname: 'www.youtube.com', pathname: '/watch?v=one', channel: '@irrelevant' })
    s.check('YouTube-Live-Pfad ist kein Live-TV', isLiveTv(env.location), false)
  }
  return s.report()
}
module.exports = { run }

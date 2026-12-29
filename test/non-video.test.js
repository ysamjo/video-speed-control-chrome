const { load, press, tick, suite } = require('./harness')
const { isVideoSite, resolve, normalizeRules } = require('../rules')

const loc = (hostname, pathname = '/') => ({ hostname, pathname, href: `https://${hostname}${pathname}` })

async function run() {
  const s = suite()

  for (const hostname of [
    'www.youtube.com',
    'www.youtube-nocookie.com',
    'www.youtubekids.com',
    'www.ardmediathek.de',
    'www.zdf.de',
    'www.arte.tv',
    'www.joyn.de',
    'www.rtlplus.de',
    'www.srf.ch',
    'vimeo.com',
    'VIMEO.COM',
    'vimeo.com.',
    'player.vimeo.com',
    'www.twitch.tv',
    'www.netflix.com',
    'www.primevideo.com',
    'www.disneyplus.com',
    'tv.apple.com',
    'nebula.tv',
    'twitter.com',
    'x.com',
    'mobile.x.com',
    'bsky.app',
    'www.tiktok.com',
    'www.instagram.com',
    'www.facebook.com',
    'fb.watch',
    'www.reddit.com',
    'www.threads.net',
    'www.threads.com',
    'mastodon.social',
  ]) {
    s.check(`Video-Website ${hostname}`, isVideoSite(hostname), true)
  }

  for (const hostname of [
    'example.com',
    'www.spiegel.de',
    'github.com',
    'www.amazon.de',
    'www.apple.com',
    'x.com.evil',
    'evilx.com',
    'bsky.app.evil',
    'vimeo.com.evil',
  ]) {
    s.check(`Keine Video-Website ${hostname}`, isVideoSite(hostname), false)
  }

  s.check('Nicht-Video-Website startet mit non-video-Regel',
    resolve({ location: loc('www.spiegel.de', '/artikel/123'), speed: 1.8 }).key, 'non-video')
  s.check('Nicht-Video-Website hat Rate 1,0',
    resolve({ location: loc('www.spiegel.de', '/artikel/123'), speed: 1.8 }).rate, 1)
  s.check('Abgeschaltete Nicht-Video-Option nutzt Standardtempo',
    resolve({ location: loc('www.spiegel.de', '/artikel/123'), speed: 1.8, nonVideo: false }).key, 'global')
  s.check('Explizite URL-Regel hat Vorrang vor Nicht-Video-Vorgabe',
    resolve({ location: loc('www.spiegel.de', '/artikel/123'), rules: normalizeRules([{ type: 'url', pattern: 'spiegel.de', speed: 1.5 }]), speed: 1.8 }).rate, 1.5)
  for (const [hostname, pathname] of [
    ['x.com', '/user/status/123'],
    ['bsky.app', '/profile/user.bsky.social/post/123'],
    ['vimeo.com', '/123456'],
    ['www.ardmediathek.de', '/videos/123'],
  ]) {
    s.check(`Video-Website ${hostname} erhält global`,
      resolve({ location: loc(hostname, pathname), speed: 1.8 }).key, 'global')
  }
  s.check('Live-TV-Pfad behält live-tv-Regel',
    resolve({ location: loc('www.ardmediathek.de', '/live'), speed: 1.8 }).key, 'live-tv')
  s.check('YouTube Kids abgeschaltet gibt Standardtempo frei',
    resolve({ location: loc('www.youtubekids.com', '/watch?v=abc'), speed: 2.2, kids: false }).key, 'global')

  {
    const env = load({ hostname: 'www.spiegel.de', pathname: '/artikel/123', initial: 1, storedSpeed: 1.8 })
    s.check('Nicht-Video-Seite startet mit 1,0×', env.video.playbackRate, 1)
    s.check('Nicht-Video-Seite zeigt keinen Toast beim Start', env.toast(), null)
    s.check('Nicht-Video-Seite schreibt nichts in Storage', env.saved.length, 0)

    press(env.winListeners, 'd'); await tick()
    press(env.winListeners, 'd'); await tick()
    s.check('Mehrfaches D auf Nicht-Video-Seite erhöht ab 1,0×', env.video.playbackRate, 1.2)
    press(env.winListeners, 's'); await tick()
    s.check('S auf Nicht-Video-Seite senkt ab 1,2×', env.video.playbackRate, 1.1)
    press(env.winListeners, 'd'); await tick()
    s.check('D auf Nicht-Video-Seite hebt wieder auf 1,2×', env.video.playbackRate, 1.2)
    press(env.winListeners, 'r'); await tick()
    s.check('R schaltet auf Nicht-Video-Seite auf 1,0×', env.video.playbackRate, 1)
    press(env.winListeners, 'r'); await tick()
    s.check('Zweites R stellt 1,2× auf Nicht-Video-Seite wieder her', env.video.playbackRate, 1.2)
    await tick(600)
    s.check('S/D auf Nicht-Video-Seite überschreibt Standardtempo nicht', env.savedSpeed(), 1.8)
    s.check('Kein Schreibvorgang auf Nicht-Video-Seite', env.saved.length, 0)

    env.changeNonVideo(false)
    s.check('Abschalten der Nicht-Video-Option gibt 1,8× frei', env.video.playbackRate, 1.8)
    press(env.winListeners, 'd')
    await tick(600)
    s.check('Nach Abschalten speichert D das neue Standardtempo 1,9×', env.savedSpeed(), 1.9)
    env.changeNonVideo(true)
    s.check('Einschalten der Nicht-Video-Option setzt 1,0×', env.video.playbackRate, 1)
    env.changeStoredSpeed(2.4)
    s.check('Geändertes Standardtempo lässt Nicht-Video-Seite auf 1,0×', env.video.playbackRate, 1)
  }

  for (const hostname of ['x.com', 'bsky.app']) {
    const env = load({ hostname, pathname: '/post/1', storedSpeed: 1.8 })
    s.check(`${hostname} startet mit Standardtempo 1,8×`, env.video.playbackRate, 1.8)
    press(env.winListeners, 'd')
    await tick(600)
    s.check(`D auf ${hostname} speichert neues Standardtempo 1,9×`, env.savedSpeed(), 1.9)
  }

  return s.report()
}

module.exports = { run }

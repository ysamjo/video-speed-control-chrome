// Führt alle Testdateien aus. Aufruf: npm test  (oder: node test/run.js)
const files = ['rules', 'channel-catalog', 'channel-speed', 'youtube-music', 'manual-override', 'hotkey-guard', 'toggle', 'toggle-state', 'step-base', 'save-speed', 'seek', 'cinema', 'youtube-dark', 'youtube-ai-summary', 'ai-summary-fallback', 'options-ai-summary', 'options-channel-defaults', 'watchlater', 'playlist-tools', 'options-playlist-tools', 'diagnose', 'hint-toast', 'live-tv', 'non-video']

;(async () => {
  let failed = 0

  for (const file of files) {
    console.log(`\n── ${file} ──`)
    const { run } = require(`./${file}.test.js`)
    failed += await run()
  }

  console.log(`\n${failed === 0 ? 'Alles grün.' : `${failed} Test(s) fehlgeschlagen.`}`)
  process.exit(failed ? 1 : 0)
})()

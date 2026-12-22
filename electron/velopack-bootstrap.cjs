// Velopack hooks must run before Main acquires the instance lock or opens storage.
try {
  const { VelopackApp } = require('velopack')
  VelopackApp.build().setAutoApplyOnStartup(false).run()
  import('./main.js').catch(startupFailure)
} catch (error) {
  startupFailure(error)
}

function startupFailure(error) {
  console.error('[HromadaHR] Startup failed:', error)
  const { app, dialog } = require('electron')
  dialog.showErrorBox('HromadaHR', 'Не вдалося запустити застосунок. Перевірте встановлення HromadaHR.')
  app.exit(1)
}

# Прогон инжекта, которому нужно РЕАЛЬНОЕ время аудио-потока (офлайн-рендер
# звука), а не только виртуальные кадры: бюджет времени здесь больше, чем в
# chkrun.ps1, и добавлен --autoplay-policy.
# Использование: pwsh tools/ps1/audrun.ps1 [inject] [budgetMs] [realTimeoutMs] [html] [queryString]
param([string]$inject = 'audio_inject.js', [int]$budget = 120000, [int]$real = 150000,
      [string]$html = 'dist/debug.html', [string]$qs = '')
. (Join-Path $PSScriptRoot '_common.ps1')
node (Join-Path $TOOLS 'check.js') (Resolve-GameHtml $html) (Resolve-Inject $inject) `
  --budget=$budget --timeout=$real --autoplay --qs=$qs

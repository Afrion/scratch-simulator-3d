# Прогон страницы в headless Chrome с инжектом-проверкой: печатает <title>
# (инжект пишет результат в заголовок). Механизм — tools/check.js, чтобы тот
# же прогон шёл и в CI на Linux.
# Использование: pwsh tools/ps1/chkrun.ps1 [html] [inject] [budgetMs]
param([string]$html = 'dist/debug.html', [string]$inject = 'err_inject.js', [int]$budget = 20000)
. (Join-Path $PSScriptRoot '_common.ps1')
node (Join-Path $TOOLS 'check.js') (Resolve-GameHtml $html) (Resolve-Inject $inject) --budget=$budget

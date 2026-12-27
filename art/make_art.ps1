# 使い方:  .\art\make_art.ps1 interrogation            （prompts\interrogation.txt から art\out\interrogation.png を作る）
#          .\art\make_art.ps1 items -Ref out\interrogation.png   （見本の絵柄に合わせる）
param([Parameter(Mandatory=$true)][string]$Name, [string[]]$Ref = @())
Set-Location $PSScriptRoot
if (-not (Get-Command codex -ErrorAction SilentlyContinue)) {
  $dir = Get-ChildItem "$env:LOCALAPPDATA\OpenAI\Codex\bin" -Directory -ErrorAction SilentlyContinue |
    Where-Object { Test-Path (Join-Path $_.FullName 'codex.exe') } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $dir) { Write-Output 'ARTRESULT nocodex'; exit 1 }
  $env:Path += ";$($dir.FullName)"
}
New-Item -ItemType Directory -Force -Path out, logs | Out-Null
$out = "out/$Name.png"
if (Test-Path $out) { Move-Item $out ("out/$Name-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.png') }
$text = (Get-Content "prompts\$Name.txt" -Raw -Encoding UTF8) -replace '\s+', ' '
$msg = '$imagegen ' + $text.Trim() + " Save the final image as $out in the current folder. Do not create or change any other project file."
$opt = @('--no-daemon', 'exec')
foreach ($r in $Ref) { $opt += @('-i', $r) }
$opt += @('--skip-git-repo-check', '-s', 'workspace-write', '-')   # 指示文は標準入力で渡す（-- は codex.ps1 に食われる）
$msg | & codex @opt 2>&1 | Tee-Object -FilePath "logs\$Name.log" | Select-Object -Last 15
if (Test-Path $out) { Write-Output "ARTRESULT ok $((Get-Item $out).Length)" } else { Write-Output 'ARTRESULT missing' }

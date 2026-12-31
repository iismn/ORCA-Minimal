param([Parameter(Mandatory)][ValidatePattern('^1\.4\.[0-9]+$')][string]$Version,
 [Parameter(Mandatory)][ValidatePattern('^1\.4\.[0-9]+$')][string]$Current,
 [int]$WaitPid=0,[switch]$Relaunch,[switch]$DryRun)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$base=[IO.Path]::GetFullPath("$PSScriptRoot\..\..")
$live="$base\app"
$node="$base\tools\node\node.exe"
$log="$PSScriptRoot\update.log"
function Write-EventLine([string]$message) { Add-Content -LiteralPath $log -Value "$(Get-Date -Format s) $message" -Encoding UTF8 }
function Confirm-Layout([string]$target,[string]$parent){
  $item=Get-Item -LiteralPath $target
  if(!$item.PSIsContainer -or $item.FullName -ne $target -or $item.Parent.FullName -ne $parent){throw "Unexpected app location"}
  while($item){if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Unexpected junction'};$item=$item.Parent}
}
function Check-Busy {
  return @(Get-CimInstance Win32_Process -Filter "Name='Orca.exe'" | Where-Object {
    $_.ExecutablePath -eq "$live\Orca.exe" -and (!$sameShell -or $_.CommandLine -notmatch ' --type=crashpad-handler\b')
  }).Count -gt 0
}
function Confirm-Bundle {
  Confirm-Layout $live $base
  Confirm-Layout $stage "$source\.cache"
  $sig=Get-AuthenticodeSignature -LiteralPath "$stage\Orca.exe"
  if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -ne (Get-AuthenticodeSignature -LiteralPath "$live\Orca.exe").SignerCertificate.Subject){throw 'Publisher mismatch'}
  & $node "$PSScriptRoot\manifest.cjs" verify $Version $Current $source
  if ($LASTEXITCODE){throw 'Mismatched or stale manifest'}
}
try {
  $receipt=Get-Content -Raw -LiteralPath "$PSScriptRoot\ready-$Version.json" |ConvertFrom-Json
  $source=$receipt.source
  $stage="$source\.cache\app"
  $sameShell=(& $node "$PSScriptRoot\manifest.cjs" sameShell $Version $Current $source) -eq 'same'
  if($LASTEXITCODE){throw 'Unable to verify shell'}
  if($WaitPid){
    $deadline=[DateTime]::UtcNow.AddMinutes(3)
    while((Get-Process -Id $WaitPid -ErrorAction SilentlyContinue) -or (Check-Busy)){
      if([DateTime]::UtcNow -gt $deadline){throw 'Orca is still in use'}
      Start-Sleep -Seconds 1
    }
  }
  Confirm-Bundle
  if($DryRun){Write-Output "READY $Version";exit 0}
  if(Check-Busy){throw 'Orca is in use'}
  $backup="$base\app-before-minimal-$Current-$(Get-Date -Format yyyyMMdd-HHmmss)"
  if(Test-Path -LiteralPath $backup){throw 'Backup already exists'}
  if($sameShell){
    $target="$live\resources"
    $payload="$stage\resources"
    Confirm-Layout $payload $stage
    Confirm-Layout $target $live
    New-Item -Path $backup -ItemType Directory | Out-Null
    $saved="$backup\resources"
  }else{
    $target=$live
    $payload=$stage
    $saved=$backup
    if(Test-Path -LiteralPath "$live\Uninstall Orca.exe"){Copy-Item -LiteralPath "$live\Uninstall Orca.exe" -Destination $stage}
  }
  Write-EventLine "Verified $Current to $Version, rollback $backup"
  if(Check-Busy){throw 'App started during verification'}
  Move-Item -LiteralPath $target -Destination $saved
  try {
    Move-Item -LiteralPath $payload -Destination $target
    & $node "$PSScriptRoot\manifest.cjs" installed $Version $Current
    if($LASTEXITCODE -or (Get-FileHash "$live\resources\app.asar").Hash -ne $receipt.to){throw 'Installed app check failed'}
  }catch{
    if((Test-Path -LiteralPath $target) -and !(Test-Path -LiteralPath $payload)){Confirm-Layout $target (Split-Path -Parent $target);Move-Item -LiteralPath $target -Destination $payload}
    if(!(Test-Path -LiteralPath $target)){Confirm-Layout $saved (Split-Path -Parent $saved);Move-Item -LiteralPath $saved -Destination $target}
    throw
  }
  $key='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\2b325ec9-0ed1-575f-ad70-e08307aee879'
  if((Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue).UninstallString -like "*$live\Uninstall Orca.exe*"){
    Set-ItemProperty -LiteralPath $key -Name DisplayVersion -Value $Version
  }
  Write-EventLine "Installed ORCA-Minimal $Version"
  if($Relaunch){Start-Process -FilePath "$live\Orca.exe" -WorkingDirectory $live}
} catch {Write-EventLine "Apply aborted: $_";throw}

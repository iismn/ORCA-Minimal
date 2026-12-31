param([Parameter(Mandatory)][ValidatePattern('^1\.4\.[0-9]+$')][string]$Version,
 [Parameter(Mandatory)][ValidatePattern('^1\.4\.[0-9]+$')][string]$Current)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
Set-Location -LiteralPath $PSScriptRoot
$base=[IO.Path]::GetFullPath("$PSScriptRoot\..\..")
$reference=if($env:ORCA_MINIMAL_SOURCE){[IO.Path]::GetFullPath($env:ORCA_MINIMAL_SOURCE)}else{"$base\source"}
$node="$base\tools\node\node.exe"
$git="$base\tools\git\cmd\git.exe"
$pnpm="$PSScriptRoot\pnpm.exe"
$log="$PSScriptRoot\update.log"
$receipt="$PSScriptRoot\ready-$Version.json"
$env:PATH="$PSScriptRoot;$base\tools\node;$base\tools\git\cmd;$env:PATH"
$env:ORCA_BACKGROUND_LAUNCH='1'
$env:GIT_TERMINAL_PROMPT='0'
$env:GOMAXPROCS='2'
$env:RAYON_NUM_THREADS='2'
$env:CI='true'
$env:NODE_OPTIONS='--max-old-space-size=4096'
$env:GOMEMLIMIT='3000MiB'
$env:pnpm_config_verify_deps_before_run='false'
$env:npm_config_ignore_scripts='true'
$env:pnpm_config_ignore_scripts='true'
$code=1
function Write-EventLine([string]$message){Add-Content -LiteralPath $log -Value "$(Get-Date -Format s) $message" -Encoding UTF8}
function Invoke-Step([string]$program,[string[]]$arguments,[string]$step){
  Write-EventLine $step
  $ErrorActionPreference='Continue'
  & $program @arguments *> ".cache\$step.log"
  if($LASTEXITCODE -ne 0){throw "$step failed (see $pwd\.cache\$step.log)"}
}
function Assert-Space {
  if((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory -lt 12582912 -or (Get-Item -LiteralPath $reference).PSDrive.Free -lt 16GB){$script:code=31;throw 'Insufficient free RAM or disk'}
}
function Confirm-Signer([string]$file){
  $s=Get-AuthenticodeSignature -LiteralPath $file
  if($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -ne (Get-AuthenticodeSignature -LiteralPath "$base\app\Orca.exe").SignerCertificate.Subject){throw 'Unexpected or invalid signing identity'}
}
try{
  $lock=[IO.File]::Open("$PSScriptRoot\prepare.lock",'OpenOrCreate','ReadWrite','None')
  Write-EventLine "Checking Minimal $Current to $Version"
  if([version]$Version -le [version]$Current){$code=32;throw 'Not an upgrade'}
  if(!(Test-Path -LiteralPath $receipt)){
    Assert-Space
    $code=32
    $dir="$reference\.cache\next-$Version-$([guid]::NewGuid().ToString('N').Substring(0,8))"
    Write-EventLine "Isolated source $dir"
    $ErrorActionPreference='Continue'
    & $git -c core.autocrlf=false clone --quiet --depth=1 --single-branch --branch "v$Version" https://github.com/stablyai/orca.git $dir *> "$PSScriptRoot\clone.log"
    $ErrorActionPreference='Stop'
    if($LASTEXITCODE){throw 'Release tag unavailable'}
    Set-Location -LiteralPath $dir
    New-Item -ItemType Directory -Path '.cache' -Force|Out-Null
    $pkg=Get-Content -Encoding UTF8 -Raw package.json|ConvertFrom-Json
    if($pkg.version -ne $Version -or !$pkg.packageManager.StartsWith('pnpm@12.18.0+')){throw 'Toolchain or version mismatch'}
    Invoke-Step $git @('apply','--check','--index',"$PSScriptRoot\ui.patch") 'check-patch'
    Invoke-Step $git @('apply','--index',"$PSScriptRoot\ui.patch") 'apply-patch'
    $code=33
    $assetName='orca-windows-setup.exe'
    $uri="https://github.com/stablyai/orca/releases/download/v$Version/$assetName"
    $release=Invoke-RestMethod -Uri "https://api.github.com/repos/stablyai/orca/releases/tags/v$Version" -TimeoutSec 30
    $asset=@($release.assets|Where-Object {$_.name -eq $assetName})
    if($release.tag_name -ne "v$Version" -or $release.draft -or $release.prerelease -or $asset.Count -ne 1 -or $asset[0].browser_download_url -ne $uri -or $asset[0].digest -notmatch '^sha256:[a-f0-9]{64}$'){throw 'Missing release integrity data'}
    $digest=$asset[0].digest.Substring(7)
    $installer=$null
    foreach($candidate in @("$base\installers\orca-$Version-windows-setup.exe","$env:LOCALAPPDATA\orca-updater\pending\$assetName")){
      if((Test-Path -LiteralPath $candidate) -and ((Get-FileHash -LiteralPath $candidate).Hash -eq $digest)){$installer=$candidate;break}
    }
    if(!$installer){
      $installer="$dir\.cache\setup.exe"
      Invoke-Step "$env:SystemRoot\System32\curl.exe" @('--proto','=https','--proto-redir','=https','--silent','--show-error','--fail','--location','--max-time','360','-o',$installer,$uri) 'package-download'
    }
    if((Get-FileHash -LiteralPath $installer).Hash -ne $digest){throw 'Release digest mismatch'}
    Confirm-Signer $installer
    Invoke-Step "$PSScriptRoot\7za.exe" @('x',$installer,"-o$dir\.cache\app",'-mmt=1','-y') 'extract'
    Confirm-Signer "$dir\.cache\app\Orca.exe"
    $code=32
    Assert-Space
    $deps=@('install','--frozen-lockfile','--ignore-scripts','--prefer-offline','--network-concurrency=3','--child-concurrency=1')
    Invoke-Step $pnpm $deps 'dependencies'
    Invoke-Step $pnpm (@('-C','mobile')+$deps) 'mobile-dependencies'
    $bun='node_modules\.pnpm\@oven+bun-windows-x64@1.5.0\node_modules\@oven\bun-windows-x64\bin\bun.exe'
    if(!(Test-Path -LiteralPath $bun)){throw 'Unknown Bun version'}
    Copy-Item -LiteralPath $bun -Destination node_modules\bun\bin\bun.exe -Force
    Invoke-Step $node @('config/scripts/workspace-package-build/build-workspace-packages.mjs') 'packages'
    Assert-Space
    Invoke-Step $node @('config/scripts/typecheck/project-execution/run-typecheck-projects-in-parallel.mjs','--project=config/tsconfig.node.json') 'types-main'
    Assert-Space
    Invoke-Step $node @('config/scripts/typecheck/project-execution/run-typecheck-projects-in-parallel.mjs','--project=config/tsconfig.tc.web.json') 'types-ui'
    foreach($target in 'main','preload','renderer'){
      Assert-Space
      Invoke-Step $node @('config/scripts/development/launch/run-electron-vite-targets-in-parallel.mjs',"--targets=$target") "build-$target"
    }
    Invoke-Step $pnpm @('run','build:web-from-renderer') 'web'
    foreach($part in 'terminal-webview-engine','katex-page-style','terminal-document-script','compressed-locale-catalogs'){
      Push-Location mobile
      New-Item -ItemType Directory -Path '.cache' -Force | Out-Null
      Invoke-Step $node @("scripts/build-$part.mjs") "assets-$part"
      Pop-Location
    }
    Invoke-Step $pnpm @('run','build:mobile-web') 'mobile-web'
    foreach($name in 'smoke.cjs','pack.cjs'){Copy-Item -LiteralPath "$PSScriptRoot\$name" -Destination ".cache\$name"}
    Invoke-Step $node @('.cache/pack.cjs') 'pack'
    $env:TEST_VERSION=$Version
    $env:TEST_MATERIAL='off'
    foreach($theme in 'dark','light'){
      $env:ORCA_SMOKE_THEME=$theme
      Invoke-Step $node @('.cache/smoke.cjs',"$dir\.cache\app") "smoke-$theme"
      $text=Get-Content -Raw ".cache\smoke-$theme.log"
      [IO.File]::WriteAllText("$dir\.cache\smoke-$theme.log",$text)
    }
    Invoke-Step $node @("$PSScriptRoot\manifest.cjs",'seal',$Version,$Current,$dir) 'seal'
  }
  $code=33
  $manifest=Get-Content -LiteralPath $receipt -Raw|ConvertFrom-Json
  Confirm-Signer "$($manifest.source)\.cache\app\Orca.exe"
  & $node "$PSScriptRoot\manifest.cjs" verify $Version $Current $manifest.source
  if($LASTEXITCODE){throw 'Receipt or installation changed since the last successful check'}
  Write-EventLine "Checked $Version"
  Write-Output "MINIMAL_READY $Version"
}catch{Write-EventLine "Hold ($code): $_";exit $code}finally{if($lock){$lock.Dispose()}}

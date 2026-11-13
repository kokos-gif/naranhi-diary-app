$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
foreach ($name in @('JAVA_HOME', 'ANDROID_HOME', 'NARANHI_STORE_FILE', 'NARANHI_STORE_PASSWORD', 'NARANHI_KEY_ALIAS', 'NARANHI_KEY_PASSWORD')) {
    if (-not [Environment]::GetEnvironmentVariable($name)) { throw "Required environment variable: $name" }
}
& (Join-Path $PSScriptRoot 'gradlew.bat') -p $PSScriptRoot --no-daemon --console=plain :app:assembleRelease :app:lintRelease
if ($LASTEXITCODE -ne 0) { throw 'Android build or lint failed.' }
$builtApk = Join-Path $PSScriptRoot 'app\build\outputs\apk\release\app-release.apk'
& (Join-Path $env:ANDROID_HOME 'build-tools\35.0.0\apksigner.bat') verify --verbose $builtApk
if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
$apkDirectory = Join-Path $repoRoot 'apk'
New-Item -ItemType Directory -Path $apkDirectory -Force | Out-Null
$apkName = '나란히다이어리_demo_release.apk'
$apkPath = Join-Path $apkDirectory $apkName
Copy-Item -LiteralPath $builtApk -Destination $apkPath -Force
$hash = (Get-FileHash -LiteralPath $apkPath -Algorithm SHA256).Hash.ToLowerInvariant()
$sourceCommit = & git -C $repoRoot rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Cannot read source commit.' }
$sourceCommit = $sourceCommit.Trim()
$sourceChanges = @(git -C $repoRoot status --porcelain -- . ':!apk')
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect source worktree.' }
$sourceStatus = $sourceChanges.Count
$info = [ordered]@{
    file = $apkName
    package = 'app.naranhi.diary.demo'
    version = '1.0.0-demo'
    sourceCommit = $sourceCommit
    sourceDirty = ($sourceStatus -gt 0)
    sha256 = $hash
    bytes = (Get-Item -LiteralPath $apkPath).Length
    builtAtUtc = [DateTime]::UtcNow.ToString('o')
    demoOnly = $true
}
$utf8 = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $apkDirectory 'build-info.json'), ($info | ConvertTo-Json) + "`n", $utf8)
[IO.File]::WriteAllText((Join-Path $apkDirectory 'SHA256SUMS'), "$hash  $apkName`n", $utf8)
Write-Output "APK: $apkPath"
Write-Output "SHA-256: $hash"

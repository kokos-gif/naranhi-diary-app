$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
foreach ($name in @('JAVA_HOME', 'ANDROID_HOME', 'NARANHI_STORE_FILE', 'NARANHI_STORE_PASSWORD', 'NARANHI_KEY_ALIAS', 'NARANHI_KEY_PASSWORD')) {
    if (-not [Environment]::GetEnvironmentVariable($name)) { throw "Required environment variable: $name" }
}
# A published APK must refer to one committed source state, even during parallel development.
function Get-ReleaseSource {
    $head = & git -C $repoRoot rev-parse HEAD
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read source commit.' }
    $changes = @(& git -C $repoRoot status --porcelain -- . ':!apk')
    if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect source worktree.' }
    if ($changes.Count -gt 0) { throw 'Commit source changes before building the submission APK (apk/ outputs are excluded).' }
    return $head.Trim()
}
$sourceCommit = Get-ReleaseSource
& (Join-Path $PSScriptRoot 'gradlew.bat') -p $PSScriptRoot --no-daemon --console=plain :app:assembleRelease :app:lintRelease
if ($LASTEXITCODE -ne 0) { throw 'Android build or lint failed.' }
$builtApk = Join-Path $PSScriptRoot 'app\build\outputs\apk\release\app-release.apk'
& (Join-Path $env:ANDROID_HOME 'build-tools\35.0.0\apksigner.bat') verify --verbose $builtApk
if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
if ((Get-ReleaseSource) -ne $sourceCommit) { throw 'Source commit changed during the build. APK was not published; rebuild from the new commit.' }
# Compare the actual ZIP contents with the committed working tree before replacing the deliverable.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($builtApk)
$webFileCount = 0
try {
    foreach ($entry in $archive.Entries) {
        if (-not $entry.FullName.StartsWith('assets/web/') -or -not $entry.Name) { continue }
        $relative = $entry.FullName.Substring('assets/web/'.Length)
        $sourceFile = [IO.Path]::GetFullPath((Join-Path $repoRoot $relative))
        if (-not $sourceFile.StartsWith($repoRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($sourceFile)) {
            throw "Unexpected packaged web file: $relative"
        }
        $stream = $entry.Open()
        try { $packagedHash = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
        finally { $stream.Dispose() }
        if ($packagedHash -ne (Get-FileHash -LiteralPath $sourceFile -Algorithm SHA256).Hash) {
            throw "Packaged web file differs from source: $relative"
        }
        $webFileCount++
    }
    if ($webFileCount -eq 0) { throw 'No web assets found in the APK.' }
} finally { $archive.Dispose() }
if ((Get-ReleaseSource) -ne $sourceCommit) { throw 'Source changed during verification. APK was not published.' }
$apkDirectory = Join-Path $repoRoot 'apk'
New-Item -ItemType Directory -Path $apkDirectory -Force | Out-Null
$apkName = '나란히다이어리_demo_release.apk'
$apkPath = Join-Path $apkDirectory $apkName
Copy-Item -LiteralPath $builtApk -Destination $apkPath -Force
$hash = (Get-FileHash -LiteralPath $apkPath -Algorithm SHA256).Hash.ToLowerInvariant()
$info = [ordered]@{
    file = $apkName
    package = 'app.naranhi.diary.demo'
    version = '1.0.2-demo'
    sourceCommit = $sourceCommit
    sourceDirty = $false
    verifiedWebFiles = $webFileCount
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

# Opt-in, interactive Windows check for the unsigned preview. The installer
# registers a temporary per-user install. Never replace an existing copy.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$version = (Get-Content -Raw -LiteralPath "$root\package.json" | ConvertFrom-Json).version
$packages = @(Get-ChildItem -LiteralPath "$root\dist\v$version" -Filter '*-windows-x64-unsigned-setup.exe')
if ($packages.Count -ne 1) { throw 'Stage exactly one x64 installer first.' }
$installer = $packages[0]
$expected = (Get-FileHash -LiteralPath $installer.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
if ((Get-Content -LiteralPath "$root\dist\v$version\SHA256SUMS") -notcontains "$expected  $($installer.Name)") {
    throw 'Installer does not match the staged checksums.'
}
$registration = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\Naffidh'
$preference = 'HKCU:\Software\nexus-scholar\Naffidh'
foreach ($path in @("HKCU:\$registration","HKLM:\$registration",'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Naffidh',
    $preference,"$env:LOCALAPPDATA\Naffidh",
    (Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Naffidh.lnk'),
    (Join-Path ([Environment]::GetFolderPath('Programs')) 'Naffidh.lnk'))) {
    if (Test-Path -LiteralPath $path) { throw "Existing installation or preferences: $path" }
}
if (Get-Process -Name naffidh -ErrorAction SilentlyContinue) { throw 'Naffidh is already running.' }
$runtime = Get-ItemProperty 'HKLM:\Software\WOW6432Node\Microsoft\EdgeUpdate\Clients\*','HKCU:\Software\Microsoft\EdgeUpdate\Clients\*' -ErrorAction SilentlyContinue |
    Where-Object { $_.name -like '*WebView2*' -and $_.pv }
if (!$runtime) { throw 'This offline check requires WebView2.' }
$dest = Join-Path "$root\build" ("install-test-" + [guid]::NewGuid().ToString('N'))
$exe = "$dest\naffidh.exe"
$remove = "$dest\uninstall.exe"
Push-Location $root
try {
    $process = Start-Process -FilePath $installer.FullName -ArgumentList "/S /NS /D=$dest" -PassThru -Wait
    if ($process.ExitCode -ne 0 -or !(Test-Path -LiteralPath $remove)) { throw "Installation failed: $($process.ExitCode)" }
    $registered = Get-ItemProperty -LiteralPath "HKCU:\$registration"
    if ($registered.InstallLocation.Trim('"') -ne $dest) { throw 'Unexpected registered location.' }
    if ($registered.Publisher -ne 'nexus-scholar' -or $registered.DisplayVersion -ne $version) { throw 'Unexpected package identity.' }
    if ((Get-FileHash -LiteralPath "$dest\NOTICES.txt").Hash -ne (Get-FileHash -LiteralPath "$root\build\NOTICES.txt").Hash) {
        throw 'Installed licenses differ from the build.'
    }
    if ((Get-FileHash -LiteralPath "$dest\WebView2Loader.dll").Hash -ne (Get-FileHash -LiteralPath "$root\src-tauri\target\release\WebView2Loader.dll").Hash) {
        throw 'Installed WebView2 loader differs from the build.'
    }
    # Tauri tags the bundled binary as NSIS and restores the standalone
    # executable after packaging. Compare every byte against that expected image.
    @'
const fs = require('node:fs');
const assert = require('node:assert/strict');
const expected = fs.readFileSync('src-tauri/target/release/naffidh.exe');
const marker = '__TAURI_BUNDLE_TYPE_VAR_UNK';
const offset = expected.indexOf(marker);
assert(offset >= 0 && offset === expected.lastIndexOf(marker), 'Expected one Tauri bundle marker');
expected.write('__TAURI_BUNDLE_TYPE_VAR_NSS', offset, 'ascii');
assert(expected.equals(fs.readFileSync(process.argv[2])), 'Installed binary differs beyond NSIS marker');
'@ | node - $exe
    if ($LASTEXITCODE -ne 0) { throw 'Installed binary comparison failed.' }
    Write-Host 'Temporary NSIS installation and executable comparison passed.'
    node tests/windows.mts $exe --dialogs
    if ($LASTEXITCODE -ne 0) { throw 'Installed app smoke test failed.' }
} finally {
    Pop-Location
    if (Test-Path -LiteralPath $remove) {
        # Do not request app data deletion. The smoke test uses a disposable profile.
        $uninstall = Start-Process -FilePath $remove -ArgumentList '/S' -Wait -PassThru
        if ($uninstall.ExitCode -ne 0 -or (Test-Path -LiteralPath $exe) -or (Test-Path -LiteralPath "$dest\WebView2Loader.dll") -or (Test-Path -LiteralPath "HKCU:\$registration")) {
            throw "Check temporary installation: $dest"
        }
        # NSIS remembers the last install directory after uninstall. Remove
        # only this check's newly created values when they point to our path.
        if ((Test-Path -LiteralPath $preference) -and (Get-Item $preference).GetValue('') -eq $dest) {
            $key = Get-Item $preference
            if (!$key.SubKeyCount -and !($key.GetValueNames() | Where-Object { $_ -notin @('', 'Installer Language') })) {
                Remove-Item -LiteralPath $preference
            }
        }
        Write-Host 'Temporary NSIS removal passed.'
    }
}

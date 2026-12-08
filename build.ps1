param(
  [ValidateSet("Chrome", "Edge", "Firefox", "Safari", "All")]
  [string]$Browser = "All"
)

$ErrorActionPreference = "Stop"

$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$manifestPath = Join-Path $root "manifest.json"
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "manifest.json not found." }

$sourceManifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$version = [string]$sourceManifest.version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw "Expected a numeric major.minor.patch version in manifest.json." }

$targets = if ($Browser -eq "All") { @("Chrome", "Edge", "Firefox", "Safari") } else { @($Browser) }
$skip = @(
  ".git",
  ".build",
  ".gitignore",
  "build.ps1",
  "build-edge.ps1",
  "BUILDING.md",
  "CHANGELOG.md",
  "README.md",
  "STORE_LISTING.md",
  "releases",
  "UPSTREAM.md"
)
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

function Remove-ManifestProperty {
  param([object]$Manifest, [string]$Name)
  if ($Manifest.PSObject.Properties[$Name]) {
    $Manifest.PSObject.Properties.Remove($Name)
  }
}

function Write-Utf8File {
  param([string]$Path, [string[]]$Lines)
  [System.IO.File]::WriteAllText($Path, ($Lines -join [System.Environment]::NewLine), $utf8NoBom)
}

function Set-TargetManifest {
  param([object]$Manifest, [string]$Target)

  switch ($Target) {
    "Chrome" {
      # Use a new identity for the Chrome listing instead of the upstream key.
      Remove-ManifestProperty $Manifest "key"
      $Manifest.background = [ordered]@{
        service_worker = "background.js"
        type = "module"
      }
    }
    "Edge" {
      # Preserve the existing Edge identity so v1.8.0 users keep their data.
      $Manifest.background = [ordered]@{
        service_worker = "background.js"
        type = "module"
      }
    }
    "Firefox" {
      Remove-ManifestProperty $Manifest "key"
      Remove-ManifestProperty $Manifest "minimum_chrome_version"
      $Manifest.background = [ordered]@{
        scripts = @("background.js")
        type = "module"
        persistent = $false
      }
      $Manifest | Add-Member -NotePropertyName "browser_specific_settings" -NotePropertyValue ([ordered]@{
        gecko = [ordered]@{
          id = "flow-pass@soheilaghayani.github.io"
          strict_min_version = "140.0"
          data_collection_permissions = [ordered]@{
            required = @("none")
            optional = @("websiteContent")
          }
        }
        gecko_android = [ordered]@{
          strict_min_version = "142.0"
        }
      }) -Force
      $Manifest.host_permissions = @(
        $Manifest.host_permissions | Where-Object { $_ -notlike "https://raw.githubusercontent.com/*" }
      )
    }
    "Safari" {
      Remove-ManifestProperty $Manifest "key"
      Remove-ManifestProperty $Manifest "minimum_chrome_version"
      $Manifest.background = [ordered]@{
        scripts = @("background.js")
        type = "module"
        persistent = $false
      }
      $Manifest | Add-Member -NotePropertyName "browser_specific_settings" -NotePropertyValue ([ordered]@{
        safari = [ordered]@{
          strict_min_version = "17.0"
        }
      }) -Force
      $Manifest.host_permissions = @(
        $Manifest.host_permissions | Where-Object { $_ -notlike "https://raw.githubusercontent.com/*" }
      )
    }
  }
}

function Get-TargetReadme {
  param([string]$Target, [string]$Version)

  $lines = @(
    "# Flow-Pass for $Target",
    "",
    "Version: $Version",
    "",
    "## Install"
  )

  switch ($Target) {
    "Chrome" {
      $lines += @(
        "",
        "This package also works in desktop Chromium browsers that support unpacked extensions, including Brave, Opera, and Vivaldi.",
        "",
        "1. Extract this ZIP to a folder you will keep.",
        "2. Open chrome://extensions and enable Developer mode.",
        "3. Select Load unpacked and choose the extracted folder containing manifest.json.",
        "4. Open or refresh Google Flow.",
        "",
        "For a one-click install, submit this package to the Chrome Web Store and share the listing after it is approved."
      )
    }
    "Edge" {
      $lines += @(
        "",
        "1. Extract this ZIP to a folder you will keep.",
        "2. Open edge://extensions and enable Developer mode.",
        "3. Select Load unpacked and choose the extracted folder containing manifest.json.",
        "4. Open or refresh Google Flow.",
        "",
        "For a one-click install, submit this package to Microsoft Edge Add-ons and share the listing after it is approved."
      )
    }
    "Firefox" {
      $lines += @(
        "",
        "For a temporary local install:",
        "",
        "1. Extract this ZIP.",
        "2. Open about:debugging#/runtime/this-firefox.",
        "3. Select Load Temporary Add-on and choose manifest.json.",
        "4. Open or refresh Google Flow. Temporary add-ons are removed when Firefox closes.",
        "",
        "For normal installation and automatic updates, submit this ZIP to addons.mozilla.org (AMO), then share the signed listing after it is approved."
      )
    }
    "Safari" {
      $lines += @(
        "",
        "Safari 17 or newer is required.",
        "",
        "This is a Safari Web Extension source package; Safari cannot install this ZIP directly.",
        "",
        "Use Apple's Safari Web Extension Packager in App Store Connect, or the packager included with Xcode on a Mac, to create the containing macOS or iOS app. Distribute that signed app through the App Store so users can install and update the extension. After installing, enable Flow-Pass in Safari settings and allow access to flow.google.com."
      )
    }
  }

  $lines += @(
    "",
    "## Prompt library and backup",
    "",
    "Save, organize, search, favorite, edit, and insert prompts from the extension popup. Export a JSON backup or import one by merging it with the current library or replacing the full library. Browser storage is separate, so use the JSON backup to move prompts between browsers.",
    "",
    "## Translation privacy",
    "",
    "Review and edit a translation preview before applying it to Flow. On-device translation is preferred. If it is unavailable, the selected Persian prompt text is sent to Google Translate only after the user checks the consent box and presses Send and preview. Firefox also asks for its optional website-content permission once.",
    "",
    "## Notes",
    "",
    "The extension does not change your IP address. Google may still enforce region availability, and bypassing its region check may conflict with Google's terms.",
    "",
    "Project and downloads: https://github.com/Soheil-Aghayani/Flow-Pass"
  )

  return $lines
}

$releaseRoot = [System.IO.Path]::GetFullPath((Join-Path $root "releases"))
$releaseDir = [System.IO.Path]::GetFullPath((Join-Path $releaseRoot "v$version"))
if (-not $releaseDir.StartsWith($releaseRoot + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Release output resolves outside releases."
}
New-Item -ItemType Directory -Path $releaseDir -Force | Out-Null

$buildRoot = [System.IO.Path]::GetFullPath((Join-Path $root ".build"))
foreach ($target in $targets) {
  $stage = [System.IO.Path]::GetFullPath((Join-Path $buildRoot $target.ToLowerInvariant()))
  $expectedStage = [System.IO.Path]::GetFullPath((Join-Path $root (".build\" + $target.ToLowerInvariant())))
  if ($stage -ne $expectedStage) { throw "Unexpected staging path; refusing to build." }

  if (Test-Path -LiteralPath $stage) {
    $resolvedStage = [System.IO.Path]::GetFullPath((Resolve-Path -LiteralPath $stage).Path)
    if ($resolvedStage -ne $expectedStage) { throw "Staging path resolves outside .build." }
    Remove-Item -LiteralPath $stage -Recurse -Force
  }
  New-Item -ItemType Directory -Path $stage -Force | Out-Null

  Get-ChildItem -LiteralPath $root -Force |
    Where-Object { $_.Name -notin $skip } |
    ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $stage -Recurse -Force }

  $manifest = Get-Content -LiteralPath (Join-Path $stage "manifest.json") -Raw | ConvertFrom-Json
  Set-TargetManifest $manifest $target
  $manifestJson = $manifest | ConvertTo-Json -Depth 30
  [System.IO.File]::WriteAllText((Join-Path $stage "manifest.json"), $manifestJson, $utf8NoBom)

  $popupPath = Join-Path $stage "popup\popup.html"
  if (Test-Path -LiteralPath $popupPath -PathType Leaf) {
    $popupHtml = [System.IO.File]::ReadAllText($popupPath)
    if ($target -eq "Edge") {
      $popupHtml = $popupHtml.Replace("chrome://extensions", "edge://extensions")
    } elseif ($target -eq "Firefox") {
      $popupHtml = $popupHtml.Replace("chrome://extensions", "about:addons")
    }
    [System.IO.File]::WriteAllText($popupPath, $popupHtml, $utf8NoBom)
  }

  Write-Utf8File (Join-Path $stage "README.md") (Get-TargetReadme $target $version)

  $packageLabel = if ($target -eq "Safari") { "Safari-Packager" } else { $target }
  $zipPath = Join-Path $releaseDir "Flow-Pass-$packageLabel-v$version.zip"
  if (Test-Path -LiteralPath $zipPath -PathType Container) { throw "ZIP output path is a folder." }
  Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zipPath -Force
  Write-Output "$target package: $zipPath"
}

$changelogPath = Join-Path $root "CHANGELOG.md"
$changelogLines = [System.IO.File]::ReadAllLines($changelogPath)
$sectionStart = -1
for ($index = 0; $index -lt $changelogLines.Length; $index++) {
  if ($changelogLines[$index] -match '^## ') {
    $sectionStart = $index
    break
  }
}
if ($sectionStart -lt 0) { throw "CHANGELOG.md has no release section." }
$expectedHeading = '^## ' + [regex]::Escape($version) + '(?:\s|$)'
if ($changelogLines[$sectionStart] -notmatch $expectedHeading) {
  throw "The first CHANGELOG.md section must match manifest version $version."
}
$sectionLines = [System.Collections.Generic.List[string]]::new()
for ($index = $sectionStart; $index -lt $changelogLines.Length; $index++) {
  if ($index -gt $sectionStart -and $changelogLines[$index] -match '^## ') { break }
  $sectionLines.Add($changelogLines[$index])
}
$releaseNotes = @(
  "# Flow-Pass v$version",
  ""
) + $sectionLines.ToArray() + @(
  "",
  "See each package's README for installation and store-distribution steps."
)
Write-Utf8File (Join-Path $releaseDir "RELEASE_NOTES.md") $releaseNotes

$checksumLines = @(
  Get-ChildItem -LiteralPath $releaseDir -Filter "Flow-Pass-*-v$version.zip" -File |
    Sort-Object Name |
    ForEach-Object {
      $hash = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash
      "$hash  $($_.Name)"
    }
)
Write-Utf8File (Join-Path $releaseDir "SHA256SUMS.txt") $checksumLines

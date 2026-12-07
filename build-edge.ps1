$ErrorActionPreference = "Stop"

$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$manifestPath = Join-Path $root "manifest.json"
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "manifest.json not found." }

$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$version = [string]$manifest.version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw "Expected a numeric major.minor.patch version in manifest.json." }

$buildRoot = [System.IO.Path]::GetFullPath((Join-Path $root ".build"))
$stage = [System.IO.Path]::GetFullPath((Join-Path $buildRoot "edge"))
$expectedStage = [System.IO.Path]::GetFullPath((Join-Path $root ".build\edge"))
if ($stage -ne $expectedStage) { throw "Unexpected staging path; refusing to build." }
if (Test-Path -LiteralPath $stage) {
  $resolvedStage = [System.IO.Path]::GetFullPath((Resolve-Path -LiteralPath $stage).Path)
  if ($resolvedStage -ne $expectedStage) { throw "Staging path resolves outside .build." }
  Remove-Item -LiteralPath $stage -Recurse -Force
}
New-Item -ItemType Directory -Path $stage -Force | Out-Null

$skip = @(".git", ".build", ".gitignore", "build-edge.ps1", "BUILDING.md", "CHANGELOG.md", "README.md", "releases", "UPSTREAM.md")
Get-ChildItem -LiteralPath $root -Force |
  Where-Object { $_.Name -notin $skip } |
  ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $stage -Recurse -Force }

$popupPath = Join-Path $stage "popup\popup.html"
if (Test-Path -LiteralPath $popupPath -PathType Leaf) {
  $popupHtml = [System.IO.File]::ReadAllText($popupPath)
  $popupHtml = $popupHtml.Replace("chrome://extensions", "edge://extensions")
  [System.IO.File]::WriteAllText($popupPath, $popupHtml, [System.Text.UTF8Encoding]::new($false))
}

$edgeReadmeLines = @(
  "# Flow-Pass for Microsoft Edge",
  "",
  "Version: $version",
  "",
  "## Install",
  "",
  "1. Extract this ZIP to a folder you will keep.",
  "2. Open edge://extensions and enable Developer mode.",
  "3. Select Load unpacked and choose the extracted folder containing manifest.json.",
  "4. Open or refresh Google Flow.",
  "",
  "## Prompt library and backup",
  "",
  "Save, organize, search, favorite, edit, and insert prompts from the extension popup. Export a JSON backup or import one by merging it with the current library or replacing the full library.",
  "",
  "## Translation privacy",
  "",
  "Review and edit the translation preview before applying it to Flow. The extension uses on-device translation when available. If local translation is unavailable, text is sent to Google Translate only after you check the consent box and choose Send and preview.",
  "",
  "## Notes",
  "",
  "The extension does not change your IP address. Google may still enforce region availability, and bypassing its region check may conflict with Google's terms.",
  "",
  "Upstream credit: artech.cafe — https://github.com/artechcafe/artech-flow-bypasser"
)
$edgeReadme = $edgeReadmeLines -join [System.Environment]::NewLine
[System.IO.File]::WriteAllText((Join-Path $stage "README.md"), $edgeReadme, [System.Text.UTF8Encoding]::new($false))

$releaseRoot = [System.IO.Path]::GetFullPath((Join-Path $root "releases"))
$releaseDir = [System.IO.Path]::GetFullPath((Join-Path $releaseRoot "v$version"))
if (-not $releaseDir.StartsWith($releaseRoot + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Release output resolves outside releases."
}
New-Item -ItemType Directory -Path $releaseDir -Force | Out-Null
$zipPath = Join-Path $releaseDir "Flow-Pass-Edge-v$version.zip"
if (Test-Path -LiteralPath $zipPath -PathType Container) { throw "ZIP output path is a folder." }
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zipPath -Force

$hash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash
$checksum = "$hash  $(Split-Path -Leaf $zipPath)" + [System.Environment]::NewLine
[System.IO.File]::WriteAllText((Join-Path $releaseDir "SHA256SUMS.txt"), $checksum, [System.Text.UTF8Encoding]::new($false))
Write-Output "Edge v$version ZIP: $zipPath"
Write-Output "SHA-256: $hash"
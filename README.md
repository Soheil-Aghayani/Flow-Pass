# Flow-Pass

A customized Microsoft Edge build of [Artech Flow Bypasser](https://github.com/artechcafe/artech-flow-bypasser), with prompt tools for Google Flow.

## Current release

**Edge v1.8.0** — [Download the ZIP](releases/v1.8.0/Flow-Pass-Edge-v1.8.0.zip) · [Release notes](releases/v1.8.0/RELEASE_NOTES.md) · [SHA-256](releases/v1.8.0/SHA256SUMS.txt)

### Install in Edge

1. Download and extract the ZIP to a folder you will keep.
2. Open edge://extensions and enable **Developer mode**.
3. Select **Load unpacked** and choose the extracted folder containing manifest.json.
4. Open or refresh Google Flow.

## Included tools

- Prompt library to save, organize, search, favorite, edit, and insert prompts.
- JSON export and import for prompt backups, with merge or replace options.
- Translation preview before changing the Flow prompt. On-device translation is used when available; Google Translate is contacted only after explicit consent.
- Existing Flow helpers such as reference swapping and preview, Persian right-to-left prompts, negative prompts, generation notifications, and optional retry.

## Build from source

On Windows, run .\build-edge.ps1 in PowerShell. It creates a versioned ZIP under releases/v<version>/. The version comes from manifest.json.

This repository currently publishes the Edge package only. Chrome and Firefox builds can be added when requested.

## Attribution and notes

The original project is by [artech.cafe](https://artech.cafe); upstream source: [artech-flow-bypasser](https://github.com/artechcafe/artech-flow-bypasser). The extension does not change your IP address. Google may still enforce region availability, and bypassing its region check may conflict with Google’s terms.
# Changelog

## 1.10.0 — Prompt templates

- Added reusable prompt templates with `{{variable}}` placeholders, live rendered preview, and per-insertion value fields.
- Added a one-click helper for inserting a sample `{{subject}}` variable while editing a prompt.
- Kept template data inside the existing prompt text field, so current prompt backups and browser storage stay compatible.

## 1.9.0 — Cross-browser packages

- Rebranded the extension as Flow-Pass, added a consistent browser icon, and updated project metadata and descriptions.
- Added Chrome, Edge, Firefox, and Safari Web Extension Packager outputs from one Windows PowerShell build script.
- Added Firefox-specific Manifest V3 settings and browser-managed optional consent before online translation.
- Added browser-specific installation notes, release notes, and checksums.
- Updated the in-extension update check to use the Flow-Pass repository.
- Kept import support for prompt backups exported by earlier versions.

## 1.8.0 — Edge

Initial version published in this repository.

- Added a prompt library with save, search, favorites, editing, and insertion.
- Added JSON prompt backup and restore, with merge and replace modes.
- Added translation preview and explicit consent before sending text to Google Translate when on-device translation is unavailable.
- Packaged an Edge-specific build with Edge install guidance.

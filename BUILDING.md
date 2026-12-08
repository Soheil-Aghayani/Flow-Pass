# Building browser packages

Requirements: Windows PowerShell with the built-in Compress-Archive command.

Build every browser package from the repository root:

    .\build.ps1 -Browser All

build-edge.ps1 remains as a compatibility wrapper for the Edge target. To build one target:

    .\build.ps1 -Browser Chrome
    .\build.ps1 -Browser Edge
    .\build.ps1 -Browser Firefox
    .\build.ps1 -Browser Safari

The version comes from manifest.json. Packages, release notes, and SHA-256 checksums are written under releases/v<version>/. Browser-specific manifests and install READMEs are generated in .build/; the root manifest remains the Chrome source manifest.

## Browser-specific packaging

- Chrome uses a Manifest V3 service worker. The Chrome package gets its own extension identity.
- Edge keeps the existing manifest key so users of the v1.8.0 Edge package retain their extension data.
- Firefox gets its Manifest V3 event-page configuration, a Gecko extension ID, and the optional website-content consent declaration for online translation. Firefox requires that consent in addition to the per-translation checkbox.
- Safari gets a Manifest V3 background-page configuration and a Safari 17.0 minimum, which supports the required MAIN-world script injection. Its ZIP is input to Apple's Safari Web Extension Packager; users install the app produced by Apple.

The packages are ready for local loading or store submission. Publishing requires separate Chrome Web Store, Microsoft Edge Add-ons, and AMO submissions. Safari distribution requires an Apple-packaged app and App Store review.

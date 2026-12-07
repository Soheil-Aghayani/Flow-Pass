# Building the Edge release

Requirements: Windows PowerShell with the built-in Compress-Archive command.

From the repository root, run:

    .\build-edge.ps1

The script reads the version from manifest.json, stages only extension files in .build/edge, rewrites the extension-management link for Edge, and writes:

    releases/v<version>/Flow-Pass-Edge-v<version>.zip
    releases/v<version>/SHA256SUMS.txt

The script builds the Edge target only. The source folder remains the single source of truth.
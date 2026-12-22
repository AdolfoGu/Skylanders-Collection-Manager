<p align="center"><img src="docs/screenshots/logo.svg" width="96" alt="ATLAS"></p>

<h1 align="center">Skylanders Collection Manager</h1>

<p align="center">Organize your collection. Discover your next figure.</p>

<p align="center"><a href="https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/tag/v1.0.0"><img alt="v1.0.0" src="https://img.shields.io/badge/release-v1.0.0-6551b9"></a> <img alt="Rust" src="https://img.shields.io/badge/Rust-000000?logo=rust"> <img alt="Windows" src="https://img.shields.io/badge/Windows-Docker-2496ED"> <img alt="Android" src="https://img.shields.io/badge/Android-26%2B-3DDC84"> <img alt="Local first" src="https://img.shields.io/badge/local--first-offline-6551b9"> <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/code-MIT-blue"></a></p>

<p align="center"><a href="README.md">Español</a> · <a href="README.en.md">English</a> · <a href="https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases">Releases</a></p>

An independent app for Skylanders collectors. Browse figures, track acquisitions and manage your inventory on Windows and Android without an account or cloud sync. Your progress stays on your device.

## Download

| Platform | Package | Requirements |
|---|---|---|
| Windows | [Download ZIP v1.0.0](https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/download/v1.0.0/Skylanders-Collection-Manager-v1.0.0-Windows.zip) | Docker Desktop, Linux containers |
| Android | [Download APK v1.0.0](https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/download/v1.0.0/Skylanders.apk) | Android 8.0 (API 26)+, ARM64 or x86-64 |

[Release notes and downloads](https://github.com/AdolfoGu/Skylanders-Collection-Manager/releases/tag/v1.0.0). The Windows package contains source, the initial catalog and available referenced images; it is not an EXE installer. Android includes its own Rust core and catalog. GitHub's automatic source archives do not contain the local catalog. See [third-party rights notices](NOTICE.md) before redistributing assets. The app interface is currently in Spanish.

## Features

- **Catalog and inventory:** figures, variants, accessories, portals, search, game and element filters, compatibility, quantities, missing items, wishlists, duplicates and movement history.
- **Statistics:** collection progress by game and element, unique collectibles and extra pieces.
- **NFC:** identify compatible figures on Android and confirm acquisitions; never writes to tags. Windows can use a separate USB reader with compatible JSON output.
- **ATLAS:** responsive UI, light/dark themes, editable name and profile photo.
- **Local data:** SQLite, CSV exports, manual cross-platform SAV exchange, integrity checks and up to five previous recovery copies.
- **No cloud:** no account or Google Drive required. Normal use is offline; initial Windows build needs dependency downloads.

## Screenshots

<p align="center"><img src="docs/screenshots/windows.jpg" alt="ATLAS desktop catalog" width="900"></p>
<p align="center"><img src="docs/screenshots/android.jpg" alt="ATLAS mobile interface" width="290"></p>

See [screenshot provenance](docs/screenshots/README.md). Displayed quantities illustrate the interface, not the starting catalog.

## Quick start

### Windows

Download the Windows ZIP, extract to a new folder, start Docker Desktop in Linux container mode, then open PowerShell in the folder containing `compose.yaml`:

```powershell
docker compose up -d --build
```

Open [http://localhost:8080](http://localhost:8080). SQLite is created at `data/collection.db`. Keep `data/` when updating. The server has no authentication; keep it bound to localhost and never expose it to the network.

### Android

Download and install `Skylanders.apk` from the release. Allow installation from that source only if you trust the package. No computer or Docker is required at runtime. NFC requires compatible hardware and figures; manual inventory remains available. The current APK uses the project's existing test signing key; preserve the installed app when updating and never share private signing keys.

## Backups and upgrades

Open **Mi perfil → Datos y respaldo** (My profile → Data and backup) to export a SAV file before upgrading. Transfer the file manually to another device and review the import preview. Importing **replaces** the inventory and movement history, rather than merging collections.

SAV files do not contain image binaries or the personal profile. Name, photo and theme are local preferences. Do not clear browser or app data if you want to preserve them. For a complete Windows backup, stop the application and copy `data/`.

[Installation guide](docs/instalacion-v1.md) · [SAV and recovery](docs/guardado.md) · [NFC limitations](docs/nfc.md). Detailed guides are currently in Spanish.

## Development

Rust + Axum, SQLite, HTML/CSS/JavaScript, Java/WebView/JNI and Docker. Build from a clone using an authorized base catalog in `data/seed.json` and `data/images/`. Never use a personal database as a catalog.

```powershell
git clone https://github.com/AdolfoGu/Skylanders-Collection-Manager.git
cd Skylanders-Collection-Manager
powershell -ExecutionPolicy Bypass -File .\scripts\validar.ps1
docker compose up -d --build
```

[Android build guide](docs/android.md) · [ATLAS design system](docs/design/ATLAS.md) · [Components](docs/design/COMPONENTS.md) · [Changelog](CHANGELOG.md).

## Community and license

v1.0.0 has been released. Maintenance, verified catalog corrections and user feedback are the next priorities. [Issues](https://github.com/AdolfoGu/Skylanders-Collection-Manager/issues/new/choose) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md).

Original code is available under the [MIT License](LICENSE). Third-party trademarks, photos, artwork and data are not covered; read [NOTICE.md](NOTICE.md) before redistribution.

Created by **Adolfo Gutiérrez**. Unofficial fan project, not affiliated with Activision, Toys for Bob or any Skylanders rights holder.

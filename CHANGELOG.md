# Changelog

## 0.1.0-beta.1 — 2026-12-05

### Added

- Auto-update support through GitHub Releases (`latest.json`, signed updater artifacts).
- Manual update check and install flow in Settings.
- Unit tests for money/ID formatting and external URL validation.
- Rust tests for public avatar parsing.
- CI workflow (typecheck, tests, clippy, cargo audit, npm audit).
- Cross-platform beta builds: macOS universal, Windows x64, Linux x64.
- Release workflow for macOS universal, Windows x64 and Linux x64 builds.
- Keyring support for macOS Keychain, Windows Credential Manager and Linux Secret Service.
- MIT license and a single open-source release history.
- Content Security Policy and a scoped allowlist for external URLs.
- Headless DMG assembly from a checked-in template (background, Applications alias, volume icon).

### Changed

- Bundle identifier changed to `market.izi.desktop`; API keys migrate from the legacy Keychain service automatically.
- Minimum macOS version aligned to 12.0.
- Release builds target `universal-apple-darwin` on macOS; Windows and Linux
  builds use the native x64 target.
- Error boundary no longer exposes stack traces in production; diagnostics can be copied explicitly.
- Production builds ignore `IZIMARKET_API_BASE`; the override is development-only.

### Fixed

- Product links outside `izi.market` are blocked before opening in the system browser.
- Keychain cleanup removes both current and legacy entries.

## 0.1.0 — 2026-12-05

- Initial desktop client: balance, analytics, products, stock, orders, chats, webhooks, settings.
- Real seller API, Keychain storage, rate-limit handling, real avatars, polished DMG.

# SSH Tunnel Tray App for GNOME

## Summary
Build a Linux GNOME desktop app as an Electron + TypeScript application with a tray icon, a small management window, and one-click bookmark launching. The app will manage saved bookmarks, start one SSH tunnel at a time using the system `ssh` client, automatically open the target in the default browser, and include a `Makefile` for per-user install, uninstall, and config cleanup.

V1 will support both:
- app-managed server definitions with explicit `host` / `port` / `username` / `identityFile`
- optional SSH alias entries that resolve through the user’s existing `~/.ssh/config`

Authentication will rely on normal OpenSSH behavior: keys, `ssh-agent`, passphrase prompts, host key checking, and config-based options.

## Key Changes
- Scaffold a desktop app with:
  - Electron main process for tray, window lifecycle, notifications, browser launch, and SSH child-process management
  - React + TypeScript renderer for the management window
  - Shared TypeScript types for config and tunnel state
- Add a tray-first UX:
  - Tray menu entries for `Open <bookmark>`, `Stop tunnel`, `Manage bookmarks`, `Quit`
  - Single active tunnel status in the tray/menu
  - Browser opens automatically after a successful tunnel start
- Store app config under XDG config at `~/.config/<app-name>/config.json`
- Model saved data as:
  - `servers[]` with `connectionMode: "alias" | "direct"`
  - alias mode: `alias`
  - direct mode: `host`, `port`, `username`, `identityFile?`
  - `bookmarks[]` with `serverId`, `name`, `remoteHost`, `remotePort`, `localPort`, `scheme`, `path`
  - top-level `schemaVersion`
- Implement tunnel lifecycle in the main process:
  - spawn system `ssh` with local forwarding
  - for alias servers, connect via the alias name so OpenSSH resolves `~/.ssh/config`
  - for direct servers, assemble the target and options from saved fields
  - one active tunnel at a time; starting a new bookmark stops the old one first
  - if the requested local port is busy, fail and notify
  - if the tunnel exits unexpectedly, notify and require manual reconnect
- Add a minimal renderer UI:
  - CRUD for servers and bookmarks
  - server form with a mode toggle: `SSH alias` or `Direct connection`
  - validation for required fields, integer ports, bookmark-to-server linkage, and local-port conflicts
  - “Open bookmark” action routed through the main process

## Public Interfaces / Types
- Shared types:
  - `ServerConfig`
  - `BookmarkConfig`
  - `TunnelStatus`
  - `AppConfig`
- `ServerConfig` must support:
  - `connectionMode: "alias" | "direct"`
  - `alias` for alias mode
  - `host`, `port`, `username`, `identityFile?` for direct mode
- Preload bridge API:
  - `listServers`, `saveServer`, `deleteServer`
  - `listBookmarks`, `saveBookmark`, `deleteBookmark`
  - `startBookmark(bookmarkId)`, `stopTunnel()`, `getTunnelStatus()`
  - status events for `starting`, `active`, `stopped`, `failed`

## Makefile / Install Flow
- Add a top-level `Makefile` with:
  - `make build` to produce the local production bundle
  - `make install` to install per-user into XDG-friendly locations such as `~/.local/share/applications`, `~/.local/share/icons`, and a user-local app directory
  - `make uninstall` to remove installed launcher, icons, and app bundle while keeping config
  - `make clear-config` to remove `~/.config/<app-name>` and any app-owned state/cache
  - `make reinstall` as uninstall + install
- Keep install/uninstall user-scoped so sudo is not required.

## Test Plan
- Unit tests for:
  - config validation and serialization
  - alias-mode vs direct-mode server validation
  - bookmark URL composition
  - duplicate/invalid port rejection
  - tunnel command assembly for both server modes
- Integration-style tests with mocked child processes for:
  - successful tunnel start
  - unexpected tunnel exit
  - stop/restart behavior when another bookmark is launched
  - browser open only after successful start
- Manual GNOME verification:
  - app appears in the launcher after `make install`
  - tray icon/menu work
  - AdGuard Home bookmark opens via local forwarded URL
  - alias-based connection works with `~/.ssh/config`
  - direct connection works without relying on aliases
  - `make uninstall` preserves config
  - `make clear-config` removes saved servers/bookmarks

## Assumptions and Defaults
- Target platform is Linux GNOME only for v1.
- Tunnel creation uses system OpenSSH, not an embedded SSH library.
- Authentication support in v1 is whatever normal `ssh` already supports on the machine: keys, `ssh-agent`, passphrase prompts, and `~/.ssh/config`.
- The app does not store passwords in v1.
- Servers are app-managed, but may reference an existing SSH alias.
- Each bookmark stores a full launch target.
- Default remote target host is `127.0.0.1` on the remote server.
- Install flow is local-user only in v1; distro packaging such as `.deb` or AppImage comes later.
- `clear-config` removes only app-owned config/state, not anything under `~/.ssh`.

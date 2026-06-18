# Architecture

## Overview

SSH Tunnel Tray is an Electron desktop app with a small React renderer and a Node/Electron main process.

- `src/main`
  Main-process app lifecycle, tray management, IPC, config storage, and SSH tunnel orchestration.
- `src/renderer`
  React UI for managing servers and bookmarks.
- `src/shared`
  Shared types and validation helpers used by both sides.
- `assets`
  Launcher/tray icons and desktop-entry template.

## Runtime Model

The app uses the system `ssh` binary rather than embedding an SSH implementation.

- Saved server definitions support:
  - SSH alias mode, which relies on the user’s existing `~/.ssh/config`
  - Direct connection mode with host, port, username, and optional identity file
- Saved bookmarks bind a server to:
  - remote host
  - remote port
  - local port
  - browser scheme and path

Only one tunnel is active at a time. Starting another bookmark stops the previous tunnel first.

## Data Storage

Configuration is stored in XDG config space:

- `~/.config/ssh-tunnel-tray/config.json`

The app does not store passwords. Authentication behavior is delegated to normal OpenSSH usage such as SSH keys, `ssh-agent`, host key prompts, and `~/.ssh/config`.

## Tray and Theme Behavior

- The launcher icon is static.
- The tray icon is theme-aware and switches between light and dark variants using Electron's `nativeTheme`.

## Build Notes

- Renderer: Vite
- Main/preload: tsup
- Tests: Vitest

`make install` is a per-user install into `~/.local/...`, so no `sudo` is required.

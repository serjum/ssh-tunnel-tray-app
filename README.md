# SSH Tunnel Tray

SSH Tunnel Tray is a Linux GNOME desktop app for saving SSH servers and bookmarks, then opening local SSH tunnels and browser URLs with one click.

It is designed for small self-hosted workflows like:

- opening AdGuard Home on a home server
- opening Grafana, Router UI, or internal dashboards through a local tunnel
- keeping bookmarked tunnel targets in one lightweight desktop app

## Features

- GNOME-friendly Electron desktop app
- System tray menu for quick bookmark launching
- Saved servers using:
  - SSH alias mode via `~/.ssh/config`
  - direct host/user/port configuration
- Saved bookmarks with remote host, remote port, local port, scheme, and path
- One active tunnel at a time
- Automatic browser open after a successful tunnel start
- Per-user install, uninstall, and config cleanup through `make`
- Theme-aware tray icon support

## Requirements

- Linux desktop, primarily tested for GNOME
- `ssh`
- Node.js 20+
- npm

Optional but useful:

- `ffmpeg` for regenerating tray/launcher PNG assets from SVG icon sources during install

## Development Setup

```bash
npm install
npm test
./node_modules/.bin/tsc --noEmit
npm run build
```

The repository includes a GitHub Actions CI workflow that runs the same checks on pushes and pull requests.

Run the app locally:

```bash
npm start
```

## User Install

Install the app for the current user:

```bash
make install
```

Launch it:

```bash
~/.local/opt/ssh-tunnel-tray/bin/ssh-tunnel-tray
```

Remove the installed app but keep config:

```bash
make uninstall
```

Remove app config/state:

```bash
make clear-config
```

## Make Targets

- `make build` builds the renderer and Electron main process
- `make test` runs Vitest
- `make install` installs the app under `~/.local`
- `make uninstall` removes the installed app files
- `make clear-config` removes app-owned config and state
- `make reinstall` reinstalls the local user copy

## Project Layout

- `src/main` Electron main process, tray behavior, IPC, and tunnel orchestration
- `src/renderer` React UI
- `src/shared` shared types and validation
- `assets` icons and desktop-entry template
- `tests` config and tunnel-manager tests
- `docs` architecture and publishing notes

## Security Model

- The app uses the system `ssh` client rather than storing its own SSH implementation.
- Passwords are not stored by the app.
- SSH auth behavior is delegated to standard OpenSSH mechanisms such as keys, `ssh-agent`, and `~/.ssh/config`.
- The app stores only its own config under `~/.config/ssh-tunnel-tray/`.

## License

MIT. See [LICENSE](./LICENSE).

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Publishing](./docs/PUBLISHING.md)

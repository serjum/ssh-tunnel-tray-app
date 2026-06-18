APP_ID := ssh-tunnel-tray
APP_NAME := SSH Tunnel Tray
HOME_DIR := $(HOME)
BUILD_DIR := dist
INSTALL_ROOT := $(HOME_DIR)/.local/opt/$(APP_ID)
DESKTOP_DIR := $(HOME_DIR)/.local/share/applications
ICON_DIR := $(HOME_DIR)/.local/share/icons/hicolor/scalable/apps
ICON_256_DIR := $(HOME_DIR)/.local/share/icons/hicolor/256x256/apps
DESKTOP_FILE := $(DESKTOP_DIR)/$(APP_ID).desktop
CONFIG_DIR := $(HOME_DIR)/.config/$(APP_ID)
CACHE_DIR := $(HOME_DIR)/.cache/$(APP_ID)
STATE_DIR := $(HOME_DIR)/.local/state/$(APP_ID)
BIN_DIR := $(INSTALL_ROOT)/bin
LAUNCHER_ICON_TARGET := $(ICON_256_DIR)/$(APP_ID)-launcher.png

.PHONY: build install uninstall clear-config reinstall test

icon-sync:
	if command -v ffmpeg >/dev/null 2>&1; then ffmpeg -y -loglevel error -i assets/icon.svg -vf scale=256:256 assets/launcher-icon.png; fi
	if command -v ffmpeg >/dev/null 2>&1; then ffmpeg -y -loglevel error -i assets/tray-icon-light.svg -vf scale=256:256 assets/tray-icon-light.png; fi
	if command -v ffmpeg >/dev/null 2>&1; then ffmpeg -y -loglevel error -i assets/tray-icon-dark.svg -vf scale=256:256 assets/tray-icon-dark.png; fi

build:
	npm run build

test:
	npm test

install: icon-sync build
	mkdir -p "$(INSTALL_ROOT)" "$(DESKTOP_DIR)" "$(ICON_DIR)" "$(ICON_256_DIR)" "$(BIN_DIR)"
	rm -rf "$(INSTALL_ROOT)/dist" "$(INSTALL_ROOT)/assets" "$(INSTALL_ROOT)/scripts" "$(INSTALL_ROOT)/node_modules" "$(INSTALL_ROOT)/package.json"
	cp -R "$(BUILD_DIR)" "$(INSTALL_ROOT)/dist"
	cp -R assets "$(INSTALL_ROOT)/assets"
	cp -R scripts "$(INSTALL_ROOT)/scripts"
	cp -R node_modules "$(INSTALL_ROOT)/node_modules"
	cp package.json "$(INSTALL_ROOT)/package.json"
	install -m 755 scripts/run-installed-app.sh "$(BIN_DIR)/$(APP_ID)"
	sed -e 's|__APP_EXEC__|$(BIN_DIR)/$(APP_ID)|g' -e 's|__APP_ICON__|$(LAUNCHER_ICON_TARGET)|g' assets/ssh-tunnel-tray.desktop > "$(DESKTOP_FILE)"
	install -m 644 assets/icon.svg "$(ICON_DIR)/$(APP_ID).svg"
	install -m 644 assets/launcher-icon.png "$(LAUNCHER_ICON_TARGET)"
	if command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database "$(DESKTOP_DIR)"; fi
	if command -v gtk-update-icon-cache >/dev/null 2>&1; then gtk-update-icon-cache -f -t "$(HOME_DIR)/.local/share/icons/hicolor"; fi

uninstall:
	rm -rf "$(INSTALL_ROOT)"
	rm -f "$(DESKTOP_FILE)"
	rm -f "$(ICON_DIR)/$(APP_ID).svg"
	rm -f "$(LAUNCHER_ICON_TARGET)"

clear-config:
	rm -rf "$(CONFIG_DIR)" "$(CACHE_DIR)" "$(STATE_DIR)"

reinstall: uninstall install

import { BrowserWindow, Menu, Notification, Tray, app, ipcMain, nativeImage, nativeTheme, shell } from "electron";
import { join } from "node:path";
import { APP_DISPLAY_NAME, APP_ID } from "../shared/config";
import type {
  BookmarkConfig,
  ConnectionMode,
  ServerConfig,
  TunnelStatus
} from "../shared/types";
import { ConfigStore } from "./config-store";
import { TunnelManager } from "./tunnel-manager";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let configStore: ConfigStore;
let tunnelManager: TunnelManager;

app.setName(APP_ID);

function notify(title: string, body: string): void {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
  }
}

function getIconPath(): string {
  return join(__dirname, "..", "..", "assets", "icon.svg");
}

function getTrayIconPath(): string {
  const filename = nativeTheme.shouldUseDarkColors ? "tray-icon-light.png" : "tray-icon-dark.png";
  return join(__dirname, "..", "..", "assets", filename);
}

function syncTrayIcon(): void {
  if (!tray) {
    return;
  }

  tray.setImage(nativeImage.createFromPath(getTrayIconPath()));
}

function getRendererEntry(): string {
  return join(__dirname, "..", "renderer", "index.html");
}

async function readState(): Promise<{
  servers: ServerConfig[];
  bookmarks: BookmarkConfig[];
  status: TunnelStatus;
}> {
  const config = await configStore.load();
  return {
    servers: config.servers,
    bookmarks: config.bookmarks,
    status: tunnelManager.getStatus()
  };
}

async function broadcastStatus(status: TunnelStatus): Promise<void> {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send("tunnel:status", status);
  }
  await refreshTray();
}

async function refreshTray(): Promise<void> {
  if (!tray) {
    return;
  }

  const { bookmarks, status } = await readState();
  const bookmarkItems = bookmarks.map((bookmark) => ({
    label: `Open ${bookmark.name}`,
    click: () => {
      void startBookmark(bookmark.id);
    }
  }));

  const activeLabel =
    status.state === "active" && status.url
      ? `Active: ${bookmarks.find((bookmark) => bookmark.id === status.activeBookmarkId)?.name ?? "Tunnel"}`
      : "No active tunnel";

  const menu = Menu.buildFromTemplate([
    { label: APP_DISPLAY_NAME, enabled: false },
    { label: activeLabel, enabled: false },
    { type: "separator" },
    ...(bookmarkItems.length > 0
      ? bookmarkItems
      : [{ label: "No bookmarks yet", enabled: false }]),
    { type: "separator" },
    {
      label: "Stop tunnel",
      enabled: status.state === "active" || status.state === "starting",
      click: () => {
        void tunnelManager.stop();
      }
    },
    {
      label: "Manage bookmarks",
      click: () => {
        void openMainWindow();
      }
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(menu);
  tray.setToolTip(`${APP_DISPLAY_NAME} - ${activeLabel}`);
}

async function openMainWindow(): Promise<void> {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    title: APP_DISPLAY_NAME,
    autoHideMenuBar: true,
    icon: getIconPath(),
    webPreferences: {
      preload: join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  await mainWindow.loadFile(getRendererEntry());
}

async function startBookmark(bookmarkId: string): Promise<TunnelStatus> {
  const { bookmarks, servers } = await readState();
  const bookmark = bookmarks.find((item) => item.id === bookmarkId);
  if (!bookmark) {
    throw new Error("Bookmark not found.");
  }

  const server = servers.find((item) => item.id === bookmark.serverId);
  if (!server) {
    throw new Error("Server not found for bookmark.");
  }

  return tunnelManager.start({ server, bookmark });
}

function registerIpc(): void {
  ipcMain.handle("servers:list", async () => (await configStore.load()).servers);
  ipcMain.handle(
    "servers:save",
    async (_event, server: Partial<ServerConfig> & { connectionMode: ConnectionMode }) => {
      const saved = await configStore.saveServer(server);
      await refreshTray();
      return saved;
    }
  );
  ipcMain.handle("servers:delete", async (_event, serverId: string) => {
    await configStore.deleteServer(serverId);
    await refreshTray();
  });
  ipcMain.handle("bookmarks:list", async () => (await configStore.load()).bookmarks);
  ipcMain.handle("bookmarks:save", async (_event, bookmark: Partial<BookmarkConfig>) => {
    const saved = await configStore.saveBookmark(bookmark);
    await refreshTray();
    return saved;
  });
  ipcMain.handle("bookmarks:delete", async (_event, bookmarkId: string) => {
    await configStore.deleteBookmark(bookmarkId);
    await refreshTray();
  });
  ipcMain.handle("tunnel:start", async (_event, bookmarkId: string) => startBookmark(bookmarkId));
  ipcMain.handle("tunnel:stop", async () => tunnelManager.stop());
  ipcMain.handle("tunnel:status", async () => tunnelManager.getStatus());
  ipcMain.handle("config:path", async () => configStore.getPath());
}

app.whenReady().then(async () => {
  app.setName(APP_DISPLAY_NAME);
  app.setAppUserModelId(APP_ID);

  configStore = new ConfigStore(join(app.getPath("home"), ".config"));
  tunnelManager = new TunnelManager({
    openExternalFn: async (url) => {
      await shell.openExternal(url);
    },
    notifyFn: notify
  });

  tunnelManager.subscribe((status) => {
    void broadcastStatus(status);
  });

  registerIpc();

  tray = new Tray(nativeImage.createFromPath(getTrayIconPath()));
  nativeTheme.on("updated", () => {
    syncTrayIcon();
  });
  tray.on("double-click", () => {
    void openMainWindow();
  });

  await configStore.load();
  await refreshTray();
  await openMainWindow();
});

app.on("window-all-closed", () => {
  // The tray keeps the app alive even if the management window is closed.
});

app.on("activate", () => {
  void openMainWindow();
});

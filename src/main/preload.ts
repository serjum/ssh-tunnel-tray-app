import { contextBridge, ipcRenderer } from "electron";
import type { RendererApi, TunnelStatus } from "../shared/types";

const api: RendererApi = {
  listServers: () => ipcRenderer.invoke("servers:list"),
  saveServer: (server) => ipcRenderer.invoke("servers:save", server),
  deleteServer: (serverId) => ipcRenderer.invoke("servers:delete", serverId),
  listBookmarks: () => ipcRenderer.invoke("bookmarks:list"),
  saveBookmark: (bookmark) => ipcRenderer.invoke("bookmarks:save", bookmark),
  deleteBookmark: (bookmarkId) => ipcRenderer.invoke("bookmarks:delete", bookmarkId),
  startBookmark: (bookmarkId) => ipcRenderer.invoke("tunnel:start", bookmarkId),
  stopTunnel: () => ipcRenderer.invoke("tunnel:stop"),
  getTunnelStatus: () => ipcRenderer.invoke("tunnel:status"),
  getConfigPath: () => ipcRenderer.invoke("config:path"),
  onTunnelStatus: (listener: (status: TunnelStatus) => void) => {
    const subscription = (_event: Electron.IpcRendererEvent, status: TunnelStatus) => listener(status);
    ipcRenderer.on("tunnel:status", subscription);
    return () => {
      ipcRenderer.removeListener("tunnel:status", subscription);
    };
  }
};

contextBridge.exposeInMainWorld("sshTunnelApi", api);

export type ConnectionMode = "alias" | "direct";

export interface BaseEntity {
  id: string;
  name: string;
}

export interface AliasServerConfig extends BaseEntity {
  connectionMode: "alias";
  alias: string;
}

export interface DirectServerConfig extends BaseEntity {
  connectionMode: "direct";
  host: string;
  port: number;
  username: string;
  identityFile?: string;
}

export type ServerConfig = AliasServerConfig | DirectServerConfig;

export interface BookmarkConfig extends BaseEntity {
  serverId: string;
  remoteHost: string;
  remotePort: number;
  localPort: number;
  scheme: "http" | "https";
  path: string;
}

export interface AppConfig {
  schemaVersion: 1;
  servers: ServerConfig[];
  bookmarks: BookmarkConfig[];
}

export type TunnelState = "idle" | "starting" | "active" | "stopped" | "failed";

export interface TunnelStatus {
  state: TunnelState;
  activeBookmarkId: string | null;
  message: string | null;
  url: string | null;
  pid: number | null;
}

export interface RendererApi {
  listServers: () => Promise<ServerConfig[]>;
  saveServer: (server: Partial<ServerConfig> & { connectionMode: ConnectionMode }) => Promise<ServerConfig>;
  deleteServer: (serverId: string) => Promise<void>;
  listBookmarks: () => Promise<BookmarkConfig[]>;
  saveBookmark: (bookmark: Partial<BookmarkConfig>) => Promise<BookmarkConfig>;
  deleteBookmark: (bookmarkId: string) => Promise<void>;
  startBookmark: (bookmarkId: string) => Promise<TunnelStatus>;
  stopTunnel: () => Promise<TunnelStatus>;
  getTunnelStatus: () => Promise<TunnelStatus>;
  getConfigPath: () => Promise<string>;
  onTunnelStatus: (listener: (status: TunnelStatus) => void) => () => void;
}

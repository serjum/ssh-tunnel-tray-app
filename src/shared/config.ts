import type { AppConfig, BookmarkConfig, ConnectionMode, ServerConfig } from "./types";

export const APP_ID = "ssh-tunnel-tray";
export const APP_DISPLAY_NAME = "SSH Tunnel Tray";
export const SCHEMA_VERSION = 1 as const;
export const DEFAULT_REMOTE_HOST = "127.0.0.1";

export const DEFAULT_CONFIG: AppConfig = {
  schemaVersion: SCHEMA_VERSION,
  servers: [],
  bookmarks: []
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPort(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 65535;
}

function normalizeName(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizePath(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "/";
  if (raw.length === 0) {
    return "/";
  }

  return raw.startsWith("/") ? raw : `/${raw}`;
}

export function createId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function buildBookmarkUrl(bookmark: Pick<BookmarkConfig, "scheme" | "localPort" | "path">): string {
  return `${bookmark.scheme}://127.0.0.1:${bookmark.localPort}${normalizePath(bookmark.path)}`;
}

export function validateServer(server: Partial<ServerConfig> & { connectionMode: ConnectionMode }): string[] {
  const errors: string[] = [];
  const name = normalizeName(server.name);

  if (!name) {
    errors.push("Server name is required.");
  }

  if (server.connectionMode === "alias") {
    const alias = normalizeName((server as Partial<ServerConfig> & { alias?: string }).alias);
    if (!alias) {
      errors.push("SSH alias is required.");
    }
  } else {
    const direct = server as Partial<ServerConfig> & {
      host?: string;
      port?: number;
      username?: string;
      identityFile?: string;
    };

    if (!normalizeName(direct.host)) {
      errors.push("Host is required.");
    }

    if (!normalizeName(direct.username)) {
      errors.push("Username is required.");
    }

    if (!isPort(direct.port)) {
      errors.push("Port must be between 1 and 65535.");
    }

    if (typeof direct.identityFile === "string" && direct.identityFile.trim().length === 0) {
      errors.push("Identity file must not be empty.");
    }
  }

  return errors;
}

export function toServerConfig(server: Partial<ServerConfig> & { connectionMode: ConnectionMode }): ServerConfig {
  const errors = validateServer(server);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }

  const id = typeof server.id === "string" && server.id.trim().length > 0 ? server.id : createId();
  const name = normalizeName(server.name);

  if (server.connectionMode === "alias") {
    return {
      id,
      name,
      connectionMode: "alias",
      alias: normalizeName((server as Partial<ServerConfig> & { alias?: string }).alias)
    };
  }

  const direct = server as Partial<ServerConfig> & {
    host?: string;
    port?: number;
    username?: string;
    identityFile?: string;
  };

  return {
    id,
    name,
    connectionMode: "direct",
    host: normalizeName(direct.host),
    port: direct.port as number,
    username: normalizeName(direct.username),
    identityFile: direct.identityFile?.trim() || undefined
  };
}

export function validateBookmark(
  bookmark: Partial<BookmarkConfig>,
  serverIds: Set<string>,
  _bookmarks: BookmarkConfig[]
): string[] {
  const errors: string[] = [];
  const name = normalizeName(bookmark.name);

  if (!name) {
    errors.push("Bookmark name is required.");
  }

  if (typeof bookmark.serverId !== "string" || !serverIds.has(bookmark.serverId)) {
    errors.push("Bookmark must reference an existing server.");
  }

  if (!isPort(bookmark.remotePort)) {
    errors.push("Remote port must be between 1 and 65535.");
  }

  if (!isPort(bookmark.localPort)) {
    errors.push("Local port must be between 1 and 65535.");
  }

  if (bookmark.scheme !== "http" && bookmark.scheme !== "https") {
    errors.push("Scheme must be http or https.");
  }

  const remoteHost = normalizeName(bookmark.remoteHost ?? DEFAULT_REMOTE_HOST);
  if (!remoteHost) {
    errors.push("Remote host is required.");
  }

  return errors;
}

export function toBookmarkConfig(
  bookmark: Partial<BookmarkConfig>,
  serverIds: Set<string>,
  bookmarks: BookmarkConfig[]
): BookmarkConfig {
  const errors = validateBookmark(bookmark, serverIds, bookmarks);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }

  return {
    id: typeof bookmark.id === "string" && bookmark.id.trim().length > 0 ? bookmark.id : createId(),
    name: normalizeName(bookmark.name),
    serverId: bookmark.serverId as string,
    remoteHost: normalizeName(bookmark.remoteHost ?? DEFAULT_REMOTE_HOST),
    remotePort: bookmark.remotePort as number,
    localPort: bookmark.localPort as number,
    scheme: bookmark.scheme as "http" | "https",
    path: normalizePath(bookmark.path)
  };
}

export function validateConfig(config: AppConfig): string[] {
  const errors: string[] = [];
  if (config.schemaVersion !== SCHEMA_VERSION) {
    errors.push(`Unsupported schema version: ${config.schemaVersion}.`);
  }

  const serverIds = new Set<string>();
  for (const server of config.servers) {
    const serverErrors = validateServer(server);
    if (serverErrors.length > 0) {
      errors.push(...serverErrors.map((item) => `${server.name || server.id}: ${item}`));
    }

    if (serverIds.has(server.id)) {
      errors.push(`Duplicate server id: ${server.id}.`);
    }
    serverIds.add(server.id);
  }

  const bookmarkIds = new Set<string>();
  for (const bookmark of config.bookmarks) {
    const bookmarkErrors = validateBookmark(bookmark, serverIds, config.bookmarks);
    if (bookmarkErrors.length > 0) {
      errors.push(...bookmarkErrors.map((item) => `${bookmark.name || bookmark.id}: ${item}`));
    }

    if (bookmarkIds.has(bookmark.id)) {
      errors.push(`Duplicate bookmark id: ${bookmark.id}.`);
    }
    bookmarkIds.add(bookmark.id);
  }

  return errors;
}

export function sanitizeLoadedConfig(value: unknown): AppConfig {
  if (!isObject(value)) {
    return DEFAULT_CONFIG;
  }

  const schemaVersion = value.schemaVersion === SCHEMA_VERSION ? SCHEMA_VERSION : SCHEMA_VERSION;
  const servers = Array.isArray(value.servers)
    ? value.servers
        .filter(isObject)
        .map((server) =>
          toServerConfig({
            id: typeof server.id === "string" ? server.id : undefined,
            name: typeof server.name === "string" ? server.name : undefined,
            connectionMode: server.connectionMode === "alias" ? "alias" : "direct",
            alias: typeof server.alias === "string" ? server.alias : undefined,
            host: typeof server.host === "string" ? server.host : undefined,
            port: typeof server.port === "number" ? server.port : undefined,
            username: typeof server.username === "string" ? server.username : undefined,
            identityFile: typeof server.identityFile === "string" ? server.identityFile : undefined
          })
        )
    : [];

  const serverIds = new Set(servers.map((server) => server.id));
  const bookmarks = Array.isArray(value.bookmarks)
    ? value.bookmarks
        .filter(isObject)
        .map((bookmark) =>
          toBookmarkConfig(
            {
              id: typeof bookmark.id === "string" ? bookmark.id : undefined,
              name: typeof bookmark.name === "string" ? bookmark.name : undefined,
              serverId: typeof bookmark.serverId === "string" ? bookmark.serverId : undefined,
              remoteHost: typeof bookmark.remoteHost === "string" ? bookmark.remoteHost : DEFAULT_REMOTE_HOST,
              remotePort: typeof bookmark.remotePort === "number" ? bookmark.remotePort : undefined,
              localPort: typeof bookmark.localPort === "number" ? bookmark.localPort : undefined,
              scheme: bookmark.scheme === "https" ? "https" : "http",
              path: typeof bookmark.path === "string" ? bookmark.path : "/"
            },
            serverIds,
            []
          )
        )
    : [];

  const config: AppConfig = {
    schemaVersion,
    servers,
    bookmarks
  };

  const errors = validateConfig(config);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }

  return config;
}

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  APP_ID,
  DEFAULT_CONFIG,
  sanitizeLoadedConfig,
  toBookmarkConfig,
  toServerConfig
} from "../shared/config";
import type { AppConfig, BookmarkConfig, ConnectionMode, ServerConfig } from "../shared/types";

export class ConfigStore {
  private readonly configPath: string;

  constructor(baseDir: string) {
    this.configPath = join(baseDir, APP_ID, "config.json");
  }

  getPath(): string {
    return this.configPath;
  }

  async load(): Promise<AppConfig> {
    try {
      const content = await readFile(this.configPath, "utf8");
      return sanitizeLoadedConfig(JSON.parse(content) as unknown);
    } catch (error) {
      const maybeNodeError = error as NodeJS.ErrnoException;
      if (maybeNodeError.code === "ENOENT") {
        await this.write(DEFAULT_CONFIG);
        return DEFAULT_CONFIG;
      }

      throw error;
    }
  }

  async saveServer(server: Partial<ServerConfig> & { connectionMode: ConnectionMode }): Promise<ServerConfig> {
    const config = await this.load();
    const nextServer = toServerConfig(server);
    const otherServers = config.servers.filter((item) => item.id !== nextServer.id);
    const nextConfig: AppConfig = {
      ...config,
      servers: [...otherServers, nextServer].sort((left, right) => left.name.localeCompare(right.name)),
      bookmarks: config.bookmarks
    };
    await this.write(nextConfig);
    return nextServer;
  }

  async deleteServer(serverId: string): Promise<void> {
    const config = await this.load();
    const dependentBookmark = config.bookmarks.find((bookmark) => bookmark.serverId === serverId);
    if (dependentBookmark) {
      throw new Error(`Cannot delete server while bookmark "${dependentBookmark.name}" still uses it.`);
    }

    const nextConfig: AppConfig = {
      ...config,
      servers: config.servers.filter((server) => server.id !== serverId)
    };
    await this.write(nextConfig);
  }

  async saveBookmark(bookmark: Partial<BookmarkConfig>): Promise<BookmarkConfig> {
    const config = await this.load();
    const serverIds = new Set(config.servers.map((server) => server.id));
    const otherBookmarks = config.bookmarks.filter((item) => item.id !== bookmark.id);
    const nextBookmark = toBookmarkConfig(bookmark, serverIds, otherBookmarks);
    const nextConfig: AppConfig = {
      ...config,
      bookmarks: [...otherBookmarks, nextBookmark].sort((left, right) => left.name.localeCompare(right.name))
    };
    await this.write(nextConfig);
    return nextBookmark;
  }

  async deleteBookmark(bookmarkId: string): Promise<void> {
    const config = await this.load();
    const nextConfig: AppConfig = {
      ...config,
      bookmarks: config.bookmarks.filter((bookmark) => bookmark.id !== bookmarkId)
    };
    await this.write(nextConfig);
  }

  private async write(config: AppConfig): Promise<void> {
    await mkdir(dirname(this.configPath), { recursive: true });
    await writeFile(this.configPath, JSON.stringify(config, null, 2), "utf8");
  }
}

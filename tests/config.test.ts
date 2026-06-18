import { describe, expect, it } from "vitest";
import {
  buildBookmarkUrl,
  toBookmarkConfig,
  toServerConfig,
  validateBookmark,
  validateServer
} from "../src/shared/config";
import type { BookmarkConfig } from "../src/shared/types";

describe("config helpers", () => {
  it("validates alias servers", () => {
    expect(
      validateServer({
        name: "Home",
        connectionMode: "alias",
        alias: "homeserver"
      })
    ).toEqual([]);
  });

  it("validates direct servers", () => {
    expect(
      validateServer({
        name: "Direct",
        connectionMode: "direct",
        host: "example.com",
        port: 22,
        username: "alice"
      })
    ).toEqual([]);
  });

  it("builds bookmark urls", () => {
    const url = buildBookmarkUrl({
      scheme: "http",
      localPort: 3000,
      path: "admin"
    });
    expect(url).toBe("http://127.0.0.1:3000/admin");
  });

  it("allows duplicate local ports across saved bookmarks", () => {
    const existing: BookmarkConfig[] = [
      {
        id: "bookmark-1",
        name: "AdGuard",
        serverId: "server-1",
        remoteHost: "127.0.0.1",
        remotePort: 3000,
        localPort: 3000,
        scheme: "http",
        path: "/"
      }
    ];

    const errors = validateBookmark(
      {
        name: "Grafana",
        serverId: "server-1",
        remoteHost: "127.0.0.1",
        remotePort: 8080,
        localPort: 3000,
        scheme: "http",
        path: "/"
      },
      new Set(["server-1"]),
      existing
    );

    expect(errors).toEqual([]);
  });

  it("creates normalized bookmark configs", () => {
    const bookmark = toBookmarkConfig(
      {
        name: "AdGuard",
        serverId: "server-1",
        remoteHost: "127.0.0.1",
        remotePort: 3000,
        localPort: 3000,
        scheme: "http",
        path: "admin"
      },
      new Set(["server-1"]),
      []
    );

    expect(bookmark.path).toBe("/admin");
  });

  it("creates direct server configs", () => {
    const server = toServerConfig({
      name: "Home",
      connectionMode: "direct",
      host: "192.168.1.10",
      port: 22,
      username: "alice"
    });

    expect(server.connectionMode).toBe("direct");
  });
});

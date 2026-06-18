import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import type { ChildProcess, SpawnOptions } from "node:child_process";
import type { BookmarkConfig, ServerConfig } from "../src/shared/types";
import { TunnelManager, buildSshArgs } from "../src/main/tunnel-manager";

class FakeProcess extends EventEmitter {
  pid = 4321;
  stderr = new EventEmitter();
  stdout = new EventEmitter();
  stdin = new EventEmitter();
  stdio: [] = [];
  killed = false;

  kill(_signal?: NodeJS.Signals): boolean {
    this.killed = true;
    queueMicrotask(() => {
      this.emit("exit", 0, null);
    });
    return true;
  }
}

const aliasServer: ServerConfig = {
  id: "server-1",
  name: "Home",
  connectionMode: "alias",
  alias: "homeserver"
};

const bookmark: BookmarkConfig = {
  id: "bookmark-1",
  name: "AdGuard",
  serverId: "server-1",
  remoteHost: "127.0.0.1",
  remotePort: 3000,
  localPort: 3000,
  scheme: "http",
  path: "/"
};

describe("buildSshArgs", () => {
  it("builds alias mode args", () => {
    expect(buildSshArgs(aliasServer, bookmark)).toEqual([
      "-N",
      "-L",
      "127.0.0.1:3000:127.0.0.1:3000",
      "-o",
      "ExitOnForwardFailure=yes",
      "-o",
      "ServerAliveInterval=30",
      "-o",
      "ServerAliveCountMax=3",
      "homeserver"
    ]);
  });

  it("builds direct mode args", () => {
    const directServer: ServerConfig = {
      id: "server-2",
      name: "Direct",
      connectionMode: "direct",
      host: "example.com",
      port: 2222,
      username: "alice",
      identityFile: "~/.ssh/id_ed25519"
    };

    expect(buildSshArgs(directServer, bookmark)).toContain("alice@example.com");
  });
});

describe("TunnelManager", () => {
  it("starts and opens the browser after readiness", async () => {
    const fakeProcess = new FakeProcess();
    const openExternalFn = vi.fn(async () => undefined);
    const manager = new TunnelManager({
      spawnFn: (() => fakeProcess) as unknown as (
        command: string,
        args: string[],
        options: SpawnOptions
      ) => ChildProcess,
      checkPortAvailableFn: async () => true,
      waitForPortOpenFn: async () => true,
      openExternalFn
    });

    const status = await manager.start({ server: aliasServer, bookmark });
    expect(status.state).toBe("active");
    expect(openExternalFn).toHaveBeenCalledWith("http://127.0.0.1:3000/");
  });

  it("emits failed status when the tunnel process exits unexpectedly", async () => {
    const fakeProcess = new FakeProcess();
    const updates: string[] = [];
    const manager = new TunnelManager({
      spawnFn: (() => fakeProcess) as unknown as (
        command: string,
        args: string[],
        options: SpawnOptions
      ) => ChildProcess,
      checkPortAvailableFn: async () => true,
      waitForPortOpenFn: async () => true
    });

    manager.subscribe((status) => updates.push(status.state));
    await manager.start({ server: aliasServer, bookmark });
    fakeProcess.emit("exit", 255, null);

    expect(updates).toContain("failed");
  });

  it("stops the previous tunnel before starting the next one", async () => {
    const firstProcess = new FakeProcess();
    const secondProcess = new FakeProcess();
    const spawnFn = vi
      .fn()
      .mockReturnValueOnce(firstProcess as unknown as ChildProcess)
      .mockReturnValueOnce(secondProcess as unknown as ChildProcess);

    const manager = new TunnelManager({
      spawnFn,
      checkPortAvailableFn: async () => true,
      waitForPortOpenFn: async () => true
    });

    await manager.start({ server: aliasServer, bookmark });
    await manager.start({
      server: aliasServer,
      bookmark: { ...bookmark, id: "bookmark-2", name: "Grafana", localPort: 3001 }
    });

    expect(firstProcess.killed).toBe(true);
    expect(spawnFn).toHaveBeenCalledTimes(2);
  });
});

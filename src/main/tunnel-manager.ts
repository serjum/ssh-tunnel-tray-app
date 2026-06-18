import { EventEmitter } from "node:events";
import { spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import { buildBookmarkUrl } from "../shared/config";
import type { BookmarkConfig, ServerConfig, TunnelStatus } from "../shared/types";
import { checkPortAvailable, waitForPortOpen } from "./port-utils";

type SpawnFn = (
  command: string,
  args: string[],
  options: SpawnOptions
) => ChildProcess;

interface TunnelDependencies {
  spawnFn?: SpawnFn;
  checkPortAvailableFn?: (port: number, host?: string) => Promise<boolean>;
  waitForPortOpenFn?: (port: number, timeoutMs: number, host?: string) => Promise<boolean>;
  openExternalFn?: (url: string) => Promise<void>;
  notifyFn?: (title: string, body: string) => void;
}

interface TunnelTarget {
  server: ServerConfig;
  bookmark: BookmarkConfig;
}

export function buildSshArgs(server: ServerConfig, bookmark: BookmarkConfig): string[] {
  const args = [
    "-N",
    "-L",
    `127.0.0.1:${bookmark.localPort}:${bookmark.remoteHost}:${bookmark.remotePort}`,
    "-o",
    "ExitOnForwardFailure=yes",
    "-o",
    "ServerAliveInterval=30",
    "-o",
    "ServerAliveCountMax=3"
  ];

  if (server.connectionMode === "alias") {
    args.push(server.alias);
    return args;
  }

  if (server.identityFile) {
    args.push("-i", server.identityFile);
  }

  args.push("-p", String(server.port));
  args.push(`${server.username}@${server.host}`);
  return args;
}

export class TunnelManager {
  private readonly emitter = new EventEmitter();
  private readonly spawnFn: SpawnFn;
  private readonly checkPortAvailableFn: (port: number, host?: string) => Promise<boolean>;
  private readonly waitForPortOpenFn: (port: number, timeoutMs: number, host?: string) => Promise<boolean>;
  private readonly openExternalFn: (url: string) => Promise<void>;
  private readonly notifyFn: (title: string, body: string) => void;
  private process: ChildProcess | null = null;
  private stopRequested = false;
  private lastError = "";
  private status: TunnelStatus = {
    state: "idle",
    activeBookmarkId: null,
    message: null,
    url: null,
    pid: null
  };

  constructor(dependencies: TunnelDependencies = {}) {
    this.spawnFn = dependencies.spawnFn ?? spawn;
    this.checkPortAvailableFn = dependencies.checkPortAvailableFn ?? checkPortAvailable;
    this.waitForPortOpenFn = dependencies.waitForPortOpenFn ?? waitForPortOpen;
    this.openExternalFn = dependencies.openExternalFn ?? (async () => undefined);
    this.notifyFn = dependencies.notifyFn ?? (() => undefined);
  }

  subscribe(listener: (status: TunnelStatus) => void): () => void {
    this.emitter.on("status", listener);
    return () => {
      this.emitter.off("status", listener);
    };
  }

  getStatus(): TunnelStatus {
    return this.status;
  }

  async start(target: TunnelTarget): Promise<TunnelStatus> {
    if (this.process) {
      await this.stop();
    }

    const portAvailable = await this.checkPortAvailableFn(target.bookmark.localPort);
    if (!portAvailable) {
      return this.updateStatus({
        state: "failed",
        activeBookmarkId: target.bookmark.id,
        message: `Local port ${target.bookmark.localPort} is already in use.`,
        url: null,
        pid: null
      });
    }

    this.stopRequested = false;
    this.lastError = "";
    this.updateStatus({
      state: "starting",
      activeBookmarkId: target.bookmark.id,
      message: `Starting tunnel for ${target.bookmark.name}...`,
      url: null,
      pid: null
    });

    const args = buildSshArgs(target.server, target.bookmark);
    const child = this.spawnFn("ssh", args, {
      stdio: ["ignore", "ignore", "pipe"]
    });
    this.process = child;

    child.stderr?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8").trim();
      if (text) {
        this.lastError = text;
      }
    });

    child.once("exit", (code, signal) => {
      this.process = null;
      if (this.stopRequested) {
        this.updateStatus({
          state: "stopped",
          activeBookmarkId: null,
          message: "Tunnel stopped.",
          url: null,
          pid: null
        });
        return;
      }

      const reason = this.lastError || `SSH exited with code ${code ?? "unknown"} and signal ${signal ?? "none"}.`;
      this.notifyFn("SSH tunnel stopped", reason);
      this.updateStatus({
        state: "failed",
        activeBookmarkId: target.bookmark.id,
        message: reason,
        url: null,
        pid: null
      });
    });

    const ready = await this.waitForPortOpenFn(target.bookmark.localPort, 8000);
    if (!ready) {
      await this.stop();
      return this.updateStatus({
        state: "failed",
        activeBookmarkId: target.bookmark.id,
        message: this.lastError || "Timed out waiting for the local tunnel port to become available.",
        url: null,
        pid: null
      });
    }

    const url = buildBookmarkUrl(target.bookmark);
    const status = this.updateStatus({
      state: "active",
      activeBookmarkId: target.bookmark.id,
      message: `Tunnel active for ${target.bookmark.name}.`,
      url,
      pid: child.pid ?? null
    });
    await this.openExternalFn(url);
    return status;
  }

  async stop(): Promise<TunnelStatus> {
    if (!this.process) {
      return this.updateStatus({
        state: "stopped",
        activeBookmarkId: null,
        message: "No active tunnel.",
        url: null,
        pid: null
      });
    }

    const child = this.process;
    this.stopRequested = true;

    const exited = new Promise<void>((resolve) => {
      child.once("exit", () => resolve());
    });

    child.kill("SIGTERM");

    const timeout = setTimeout(() => {
      if (this.process) {
        this.process.kill("SIGKILL");
      }
    }, 3000);

    await exited;
    clearTimeout(timeout);

    return this.status;
  }

  private updateStatus(status: TunnelStatus): TunnelStatus {
    this.status = status;
    this.emitter.emit("status", status);
    return status;
  }
}

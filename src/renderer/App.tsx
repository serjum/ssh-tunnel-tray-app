import { useEffect, useState } from "react";
import { DEFAULT_REMOTE_HOST } from "../shared/config";
import type { BookmarkConfig, ConnectionMode, ServerConfig, TunnelStatus } from "../shared/types";

type ServerDraft =
  | {
      id?: string;
      name: string;
      connectionMode: "alias";
      alias: string;
    }
  | {
      id?: string;
      name: string;
      connectionMode: "direct";
      host: string;
      port: string;
      username: string;
      identityFile: string;
    };

type BookmarkDraft = {
  id?: string;
  name: string;
  serverId: string;
  remoteHost: string;
  remotePort: string;
  localPort: string;
  scheme: "http" | "https";
  path: string;
};

const defaultServerDraft = (): ServerDraft => ({
  name: "",
  connectionMode: "alias",
  alias: ""
});

const defaultBookmarkDraft = (): BookmarkDraft => ({
  name: "",
  serverId: "",
  remoteHost: DEFAULT_REMOTE_HOST,
  remotePort: "",
  localPort: "",
  scheme: "http",
  path: "/"
});

function serverToDraft(server: ServerConfig): ServerDraft {
  if (server.connectionMode === "alias") {
    return {
      id: server.id,
      name: server.name,
      connectionMode: "alias",
      alias: server.alias
    };
  }

  return {
    id: server.id,
    name: server.name,
    connectionMode: "direct",
    host: server.host,
    port: String(server.port),
    username: server.username,
    identityFile: server.identityFile ?? ""
  };
}

function bookmarkToDraft(bookmark: BookmarkConfig): BookmarkDraft {
  return {
    id: bookmark.id,
    name: bookmark.name,
    serverId: bookmark.serverId,
    remoteHost: bookmark.remoteHost,
    remotePort: String(bookmark.remotePort),
    localPort: String(bookmark.localPort),
    scheme: bookmark.scheme,
    path: bookmark.path
  };
}

export default function App(): JSX.Element {
  const [servers, setServers] = useState<ServerConfig[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkConfig[]>([]);
  const [status, setStatus] = useState<TunnelStatus>({
    state: "idle",
    activeBookmarkId: null,
    message: null,
    url: null,
    pid: null
  });
  const [serverDraft, setServerDraft] = useState<ServerDraft>(defaultServerDraft);
  const [bookmarkDraft, setBookmarkDraft] = useState<BookmarkDraft>(defaultBookmarkDraft);
  const [serverFormOpen, setServerFormOpen] = useState<boolean>(false);
  const [bookmarkFormOpen, setBookmarkFormOpen] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [configPath, setConfigPath] = useState<string>("");

  async function loadAll(): Promise<void> {
    const [serverItems, bookmarkItems, tunnelStatus, path] = await Promise.all([
      window.sshTunnelApi.listServers(),
      window.sshTunnelApi.listBookmarks(),
      window.sshTunnelApi.getTunnelStatus(),
      window.sshTunnelApi.getConfigPath()
    ]);
    setServers(serverItems);
    setBookmarks(bookmarkItems);
    setStatus(tunnelStatus);
    setConfigPath(path);
  }

  useEffect(() => {
    void loadAll().catch((loadError: Error) => {
      setError(loadError.message);
    });

    const unsubscribe = window.sshTunnelApi.onTunnelStatus((nextStatus) => {
      setStatus(nextStatus);
    });

    return unsubscribe;
  }, []);

  function openNewServerForm(): void {
    setServerDraft(defaultServerDraft());
    setServerFormOpen(true);
  }

  function openEditServerForm(server: ServerConfig): void {
    setServerDraft(serverToDraft(server));
    setServerFormOpen(true);
  }

  function closeServerForm(): void {
    setServerDraft(defaultServerDraft());
    setServerFormOpen(false);
  }

  function openNewBookmarkForm(): void {
    setBookmarkDraft(defaultBookmarkDraft());
    setBookmarkFormOpen(true);
  }

  function openEditBookmarkForm(bookmark: BookmarkConfig): void {
    setBookmarkDraft(bookmarkToDraft(bookmark));
    setBookmarkFormOpen(true);
  }

  function closeBookmarkForm(): void {
    setBookmarkDraft(defaultBookmarkDraft());
    setBookmarkFormOpen(false);
  }

  async function handleSaveServer(): Promise<void> {
    setError("");

    try {
      if (serverDraft.connectionMode === "alias") {
        await window.sshTunnelApi.saveServer({
          id: serverDraft.id,
          name: serverDraft.name,
          connectionMode: "alias",
          alias: serverDraft.alias
        });
      } else {
        await window.sshTunnelApi.saveServer({
          id: serverDraft.id,
          name: serverDraft.name,
          connectionMode: "direct",
          host: serverDraft.host,
          port: Number(serverDraft.port),
          username: serverDraft.username,
          identityFile: serverDraft.identityFile || undefined
        });
      }

      closeServerForm();
      await loadAll();
    } catch (saveError) {
      setError((saveError as Error).message);
    }
  }

  async function handleDeleteServer(serverId: string): Promise<void> {
    setError("");
    try {
      await window.sshTunnelApi.deleteServer(serverId);
      if (serverDraft.id === serverId) {
        closeServerForm();
      }
      await loadAll();
    } catch (deleteError) {
      setError((deleteError as Error).message);
    }
  }

  async function handleSaveBookmark(): Promise<void> {
    setError("");
    try {
      await window.sshTunnelApi.saveBookmark({
        id: bookmarkDraft.id,
        name: bookmarkDraft.name,
        serverId: bookmarkDraft.serverId,
        remoteHost: bookmarkDraft.remoteHost,
        remotePort: Number(bookmarkDraft.remotePort),
        localPort: Number(bookmarkDraft.localPort),
        scheme: bookmarkDraft.scheme,
        path: bookmarkDraft.path
      });
      closeBookmarkForm();
      await loadAll();
    } catch (saveError) {
      setError((saveError as Error).message);
    }
  }

  async function handleDeleteBookmark(bookmarkId: string): Promise<void> {
    setError("");
    try {
      await window.sshTunnelApi.deleteBookmark(bookmarkId);
      if (bookmarkDraft.id === bookmarkId) {
        closeBookmarkForm();
      }
      await loadAll();
    } catch (deleteError) {
      setError((deleteError as Error).message);
    }
  }

  async function handleOpenBookmark(bookmarkId: string): Promise<void> {
    setError("");
    try {
      const nextStatus = await window.sshTunnelApi.startBookmark(bookmarkId);
      setStatus(nextStatus);
    } catch (openError) {
      setError((openError as Error).message);
    }
  }

  async function handleStopTunnel(): Promise<void> {
    setError("");
    try {
      const nextStatus = await window.sshTunnelApi.stopTunnel();
      setStatus(nextStatus);
    } catch (stopError) {
      setError((stopError as Error).message);
    }
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">Linux GNOME tray app</p>
          <h1>SSH Tunnel Tray</h1>
          <p className="hero-copy">
            Save servers, attach bookmarks like AdGuard Home, and open a local tunnel with one click.
          </p>
        </div>
        <div className="status-card">
          <span className={`status-pill status-${status.state}`}>{status.state}</span>
          <strong>{status.message ?? "No tunnel is active yet."}</strong>
          <span className="subtle">{status.url ?? "Waiting for a bookmark launch."}</span>
          <button className="secondary-button" onClick={() => void handleStopTunnel()}>
            Stop tunnel
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Saved Servers</h2>
              <p className="panel-copy">Keep connection details tucked away until you need to change them.</p>
            </div>
            <button className="ghost-button" onClick={openNewServerForm}>
              Add server
            </button>
          </div>

          <div className="panel-stage">
            <div className={`list-grid ${serverFormOpen ? "list-grid-dimmed" : ""}`}>
              {servers.map((server) => (
                <article key={server.id} className="list-card">
                  <div>
                    <h3>{server.name}</h3>
                    <p>
                      {server.connectionMode === "alias"
                        ? `Alias: ${server.alias}`
                        : `${server.username}@${server.host}:${server.port}`}
                    </p>
                  </div>
                  <div className="list-actions">
                    <button className="ghost-button" onClick={() => openEditServerForm(server)}>
                      Edit
                    </button>
                    <button className="danger-button" onClick={() => void handleDeleteServer(server.id)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
              {servers.length === 0 ? <p className="empty-state">No servers saved yet.</p> : null}
            </div>

            {serverFormOpen ? (
              <div className="panel-overlay">
                <div className="form-card form-card-overlay">
                  <div className="form-heading">
                    <h3>{serverDraft.id ? "Edit server" : "Add server"}</h3>
                    <button className="ghost-button" onClick={closeServerForm}>
                      Close
                    </button>
                  </div>
                  <label>
                    Name
                    <input
                      value={serverDraft.name}
                      onChange={(event) =>
                        setServerDraft({ ...serverDraft, name: event.target.value } as ServerDraft)
                      }
                      placeholder="Home server"
                    />
                  </label>

                  <label>
                    Connection mode
                    <select
                      value={serverDraft.connectionMode}
                      onChange={(event) => {
                        const nextMode = event.target.value as ConnectionMode;
                        setServerDraft(
                          nextMode === "alias"
                            ? {
                                id: serverDraft.id,
                                name: serverDraft.name,
                                connectionMode: "alias",
                                alias: ""
                              }
                            : {
                                id: serverDraft.id,
                                name: serverDraft.name,
                                connectionMode: "direct",
                                host: "",
                                port: "22",
                                username: "",
                                identityFile: ""
                              }
                        );
                      }}
                    >
                      <option value="alias">SSH alias</option>
                      <option value="direct">Direct connection</option>
                    </select>
                  </label>

                  {serverDraft.connectionMode === "alias" ? (
                    <label>
                      SSH alias
                      <input
                        value={serverDraft.alias}
                        onChange={(event) =>
                          setServerDraft({
                            ...serverDraft,
                            alias: event.target.value
                          })
                        }
                        placeholder="homeserver"
                      />
                    </label>
                  ) : (
                    <div className="inline-grid">
                      <label>
                        Host
                        <input
                          value={serverDraft.host}
                          onChange={(event) =>
                            setServerDraft({
                              ...serverDraft,
                              host: event.target.value
                            })
                          }
                          placeholder="192.168.1.20"
                        />
                      </label>
                      <label>
                        Port
                        <input
                          value={serverDraft.port}
                          onChange={(event) =>
                            setServerDraft({
                              ...serverDraft,
                              port: event.target.value
                            })
                          }
                          placeholder="22"
                        />
                      </label>
                      <label>
                        Username
                        <input
                          value={serverDraft.username}
                          onChange={(event) =>
                            setServerDraft({
                              ...serverDraft,
                              username: event.target.value
                            })
                          }
                          placeholder="sergiu"
                        />
                      </label>
                      <label>
                        Identity file
                        <input
                          value={serverDraft.identityFile}
                          onChange={(event) =>
                            setServerDraft({
                              ...serverDraft,
                              identityFile: event.target.value
                            })
                          }
                          placeholder="~/.ssh/id_ed25519"
                        />
                      </label>
                    </div>
                  )}

                  <div className="form-actions">
                    <button className="ghost-button" onClick={closeServerForm}>
                      Cancel
                    </button>
                    <button className="primary-button" onClick={() => void handleSaveServer()}>
                      Save server
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Bookmarks</h2>
              <p className="panel-copy">Open the things you care about and keep the setup details out of the way.</p>
            </div>
            <button className="ghost-button" onClick={openNewBookmarkForm}>
              Add bookmark
            </button>
          </div>

          <div className="panel-stage">
            <div className={`list-grid ${bookmarkFormOpen ? "list-grid-dimmed" : ""}`}>
              {bookmarks.map((bookmark) => (
                <article key={bookmark.id} className="list-card">
                  <div>
                    <h3>{bookmark.name}</h3>
                    <p>
                      {bookmark.scheme}://127.0.0.1:{bookmark.localPort}
                      {bookmark.path}
                    </p>
                    <p className="subtle">
                      Remote {bookmark.remoteHost}:{bookmark.remotePort}
                    </p>
                  </div>
                  <div className="list-actions">
                    <button className="primary-button" onClick={() => void handleOpenBookmark(bookmark.id)}>
                      Open
                    </button>
                    <button className="ghost-button" onClick={() => openEditBookmarkForm(bookmark)}>
                      Edit
                    </button>
                    <button className="danger-button" onClick={() => void handleDeleteBookmark(bookmark.id)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
              {bookmarks.length === 0 ? <p className="empty-state">No bookmarks saved yet.</p> : null}
            </div>

            {bookmarkFormOpen ? (
              <div className="panel-overlay">
                <div className="form-card form-card-overlay">
                  <div className="form-heading">
                    <h3>{bookmarkDraft.id ? "Edit bookmark" : "Add bookmark"}</h3>
                    <button className="ghost-button" onClick={closeBookmarkForm}>
                      Close
                    </button>
                  </div>
                  <label>
                    Name
                    <input
                      value={bookmarkDraft.name}
                      onChange={(event) =>
                        setBookmarkDraft({
                          ...bookmarkDraft,
                          name: event.target.value
                        })
                      }
                      placeholder="AdGuard Home"
                    />
                  </label>

                  <div className="inline-grid">
                    <label>
                      Server
                      <select
                        value={bookmarkDraft.serverId}
                        onChange={(event) =>
                          setBookmarkDraft({
                            ...bookmarkDraft,
                            serverId: event.target.value
                          })
                        }
                      >
                        <option value="">Select server</option>
                        {servers.map((server) => (
                          <option key={server.id} value={server.id}>
                            {server.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Remote host
                      <input
                        value={bookmarkDraft.remoteHost}
                        onChange={(event) =>
                          setBookmarkDraft({
                            ...bookmarkDraft,
                            remoteHost: event.target.value
                          })
                        }
                        placeholder="127.0.0.1"
                      />
                    </label>
                    <label>
                      Remote port
                      <input
                        value={bookmarkDraft.remotePort}
                        onChange={(event) =>
                          setBookmarkDraft({
                            ...bookmarkDraft,
                            remotePort: event.target.value
                          })
                        }
                        placeholder="3000"
                      />
                    </label>
                    <label>
                      Local port
                      <input
                        value={bookmarkDraft.localPort}
                        onChange={(event) =>
                          setBookmarkDraft({
                            ...bookmarkDraft,
                            localPort: event.target.value
                          })
                        }
                        placeholder="3000"
                      />
                    </label>
                  </div>

                  <div className="inline-grid">
                    <label>
                      Scheme
                      <select
                        value={bookmarkDraft.scheme}
                        onChange={(event) =>
                          setBookmarkDraft({
                            ...bookmarkDraft,
                            scheme: event.target.value as "http" | "https"
                          })
                        }
                      >
                        <option value="http">http</option>
                        <option value="https">https</option>
                      </select>
                    </label>
                    <label>
                      Path
                      <input
                        value={bookmarkDraft.path}
                        onChange={(event) =>
                          setBookmarkDraft({
                            ...bookmarkDraft,
                            path: event.target.value
                          })
                        }
                        placeholder="/"
                      />
                    </label>
                  </div>

                  <div className="form-actions">
                    <button className="ghost-button" onClick={closeBookmarkForm}>
                      Cancel
                    </button>
                    <button className="primary-button" onClick={() => void handleSaveBookmark()}>
                      Save bookmark
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>Config file: {configPath}</span>
        {error ? <span className="error-text">{error}</span> : null}
      </footer>
    </div>
  );
}

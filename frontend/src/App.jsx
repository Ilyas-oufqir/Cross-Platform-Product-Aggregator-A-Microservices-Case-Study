import React, { useMemo, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8080";

async function api(path, opts = {}) {
  const res = await fetch(`${API_BASE}${path}`, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function Badge({ children, tone = "neutral" }) {
  const styles = {
    neutral: { background: "#EEF2FF", color: "#1E3A8A", border: "1px solid #C7D2FE" },
    ok: { background: "#ECFDF5", color: "#065F46", border: "1px solid #A7F3D0" },
    warn: { background: "#FFFBEB", color: "#92400E", border: "1px solid #FDE68A" },
    err: { background: "#FEF2F2", color: "#991B1B", border: "1px solid #FECACA" },
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        ...styles[tone],
      }}
    >
      {children}
    </span>
  );
}

function Card({ title, subtitle, children, right }) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #E5E7EB",
        borderRadius: 16,
        padding: 16,
        boxShadow: "0 10px 25px rgba(0,0,0,0.05)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12, opacity: 0.7, marginTop: 2 }}>{subtitle}</div>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function Input({ value, onChange, placeholder, type = "text" }) {
  return (
    <input
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      type={type}
      style={{
        width: "100%",
        padding: "10px 12px",
        borderRadius: 12,
        border: "1px solid #E5E7EB",
        outline: "none",
        fontSize: 14,
        background: "#fff",
      }}
    />
  );
}

function Button({ children, onClick, variant = "primary", disabled }) {
  const styles = {
    primary: { background: "#111827", color: "#fff", border: "1px solid #111827" },
    soft: { background: "#F3F4F6", color: "#111827", border: "1px solid #E5E7EB" },
    danger: { background: "#FEF2F2", color: "#991B1B", border: "1px solid #FECACA" },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "10px 12px",
        borderRadius: 12,
        fontWeight: 700,
        fontSize: 13,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.6 : 1,
        ...styles[variant],
      }}
    >
      {children}
    </button>
  );
}

export default function App() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("demo@example.com");
  const [password, setPassword] = useState("password123");

  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(null);
  const [watchlist, setWatchlist] = useState([]);

  const [notice, setNotice] = useState({ text: "", tone: "neutral" });

  const authHeaders = useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);

  function setMsg(text, tone = "neutral") {
    setNotice({ text, tone });
    if (text) setTimeout(() => setNotice({ text: "", tone: "neutral" }), 3500);
  }

  async function register() {
    try {
      setLoading(true);
      await api("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      setMsg("Compte créé. Connecte-toi maintenant.", "ok");
    } catch (e) {
      setMsg(e.message, "err");
    } finally {
      setLoading(false);
    }
  }

  async function login() {
    try {
      setLoading(true);
      const data = await api("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      setToken(data.token);
      setMsg("Connecté ✅", "ok");
      await loadWatchlist(data.token);
    } catch (e) {
      setMsg(e.message, "err");
    } finally {
      setLoading(false);
    }
  }

  async function loadWatchlist(tok = token) {
    if (!tok) return;
    const data = await api("/api/watchlist", { headers: { Authorization: `Bearer ${tok}` } });
    setWatchlist(data.items || []);
  }

  async function search() {
    const query = q.trim();
    if (query.length < 2) return setMsg("Tape au moins 2 caractères.", "warn");
    try {
      setLoading(true);
      setResult(null);
      setHistory(null);
      const data = await api(`/api/search?q=${encodeURIComponent(query)}`);
      setResult(data);
      const h = await api(`/api/history?product=${encodeURIComponent(query)}`);
      setHistory(h);
      setMsg("Résultats mis à jour.", "ok");
    } catch (e) {
      setMsg(e.message, "err");
    } finally {
      setLoading(false);
    }
  }

  async function addFav(product) {
    if (!token) return setMsg("Connecte-toi pour sauvegarder.", "warn");
    try {
      await api("/api/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ product }),
      });
      setMsg("Ajouté aux favoris ★", "ok");
      await loadWatchlist();
    } catch (e) {
      setMsg(e.message, "err");
    }
  }

  async function removeFav(product) {
    try {
      await api(`/api/watchlist?product=${encodeURIComponent(product)}`, {
        method: "DELETE",
        headers: authHeaders,
      });
      setMsg("Supprimé.", "neutral");
      await loadWatchlist();
    } catch (e) {
      setMsg(e.message, "err");
    }
  }

  return (
    <div style={{ background: "#F9FAFB", minHeight: "100vh" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 30, letterSpacing: -0.5 }}>Price Aggregator</h1>
            <div style={{ marginTop: 6, opacity: 0.75 }}>
              Search products, compare prices, and save favorites.
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {token ? <Badge tone="ok">Session active</Badge> : <Badge>Non connecté</Badge>}
            {notice.text && <Badge tone={notice.tone}>{notice.text}</Badge>}
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            display: "grid",
            gridTemplateColumns: "repeat(12, 1fr)",
            gap: 14,
          }}
        >
          <div style={{ gridColumn: "span 12", display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
            <div style={{ gridColumn: "span 12", "@media": "none" }} />
            <div style={{ gridColumn: "span 12" }} />
          </div>

          <div style={{ gridColumn: "span 12", display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
            <div style={{ gridColumn: "span 12" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                <div style={{ gridColumn: "span 12" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                    <div style={{ gridColumn: "span 12", display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                      <div style={{ gridColumn: "span 12", display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                        <div style={{ gridColumn: "span 12", display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                          {/* Auth */}
                          <div style={{ gridColumn: "span 12", md: "span 6" }} />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Responsive columns (simple) */}
          <div style={{ gridColumn: "span 12" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
              <div style={{ gridColumn: "span 12", minWidth: 0 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                  <div style={{ gridColumn: "span 12", minWidth: 0 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                      <div style={{ gridColumn: "span 12", minWidth: 0 }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                          <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                            <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                              <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                  <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                    <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                      {/* Actual cards row */}
                                      <div style={{ gridColumn: "span 12", display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                        <div style={{ gridColumn: "span 12", minWidth: 0 }}>
                                          <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                            <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                              <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                                <div style={{ gridColumn: "span 12", minWidth: 0, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 14 }}>
                                                  {/* Auth card */}
                                                  <div style={{ gridColumn: "span 12", minWidth: 0 }}>
                                                    <Card
                                                      title="Auth"
                                                      subtitle="Register / Login (JWT)"
                                                      right={
                                                        token ? (
                                                          <Button variant="soft" onClick={() => { setToken(""); setWatchlist([]); setMsg("Déconnecté.", "neutral"); }}>
                                                            Logout
                                                          </Button>
                                                        ) : null
                                                      }
                                                    >
                                                      <div style={{ display: "grid", gap: 10 }}>
                                                        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email" />
                                                        <Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" type="password" />
                                                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                                          <Button onClick={register} disabled={loading}>Register</Button>
                                                          <Button onClick={login} variant="soft" disabled={loading}>Login</Button>
                                                        </div>
                                                      </div>
                                                    </Card>
                                                  </div>

                                                  {/* Search card */}
                                                  <div style={{ gridColumn: "span 12", minWidth: 0, marginTop: 14 }}>
                                                    <Card title="Search" subtitle="Node → Python internal API">
                                                      <div style={{ display: "flex", gap: 10 }}>
                                                        <div style={{ flex: 1 }}>
                                                          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. iPhone 15" />
                                                        </div>
                                                        <Button onClick={search} disabled={loading}>
                                                          {loading ? "..." : "Search"}
                                                        </Button>
                                                      </div>
                                                    </Card>
                                                  </div>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Comparison */}
                                      {result && (
                                        <div style={{ gridColumn: "span 12", marginTop: 14 }}>
                                          <Card
                                            title="Comparison"
                                            subtitle={`Résultats pour: ${result.query || q}`}
                                            right={<Badge>Currency: MAD</Badge>}
                                          >
                                            <div style={{ overflowX: "auto" }}>
                                              <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 0 }}>
                                                <thead>
                                                  <tr>
                                                    {["Source", "Product", "Price", ""].map((h) => (
                                                      <th
                                                        key={h}
                                                        style={{
                                                          textAlign: "left",
                                                          fontSize: 12,
                                                          letterSpacing: 0.3,
                                                          textTransform: "uppercase",
                                                          color: "#6B7280",
                                                          padding: "12px 10px",
                                                          borderBottom: "1px solid #E5E7EB",
                                                        }}
                                                      >
                                                        {h}
                                                      </th>
                                                    ))}
                                                  </tr>
                                                </thead>
                                                <tbody>
                                                  {(result.items || []).map((it, idx) => (
                                                    <tr key={idx} style={{ background: idx % 2 ? "#FAFAFB" : "#fff" }}>
                                                      <td style={{ padding: "12px 10px", borderBottom: "1px solid #F1F5F9", fontWeight: 700 }}>
                                                        {it.source}
                                                      </td>
                                                      <td style={{ padding: "12px 10px", borderBottom: "1px solid #F1F5F9" }}>
                                                        {it.product}
                                                      </td>
                                                      <td style={{ padding: "12px 10px", borderBottom: "1px solid #F1F5F9", fontWeight: 800 }}>
                                                        {it.price} <span style={{ fontSize: 12, opacity: 0.7 }}>MAD</span>
                                                      </td>
                                                      <td style={{ padding: "12px 10px", borderBottom: "1px solid #F1F5F9", textAlign: "right" }}>
                                                        <Button variant="soft" onClick={() => addFav(it.product)}>
                                                          ★ Save
                                                        </Button>
                                                      </td>
                                                    </tr>
                                                  ))}
                                                </tbody>
                                              </table>
                                            </div>
                                          </Card>
                                        </div>
                                      )}

                                      {/* History */}
                                      {history && (
                                        <div style={{ gridColumn: "span 12", marginTop: 14 }}>
                                          <Card
                                            title="Price History"
                                            subtitle={`Points: ${(history.points || []).length}`}
                                            right={<Badge tone="neutral">Redis</Badge>}
                                          >
                                            <pre
                                              style={{
                                                margin: 0,
                                                padding: 12,
                                                borderRadius: 12,
                                                background: "#0B1220",
                                                color: "#E5E7EB",
                                                overflowX: "auto",
                                                fontSize: 12,
                                                lineHeight: 1.35,
                                              }}
                                            >
{JSON.stringify(history, null, 2)}
                                            </pre>
                                          </Card>
                                        </div>
                                      )}

                                      {/* Favorites */}
                                      <div style={{ gridColumn: "span 12", marginTop: 14 }}>
                                        <Card
                                          title="Favorites"
                                          subtitle="Stored in MongoDB"
                                          right={
                                            token ? (
                                              <Button variant="soft" onClick={() => loadWatchlist()}>
                                                Refresh
                                              </Button>
                                            ) : (
                                              <Badge tone="warn">Login required</Badge>
                                            )
                                          }
                                        >
                                          {!token ? (
                                            <div style={{ opacity: 0.8 }}>Connecte-toi pour gérer ta liste.</div>
                                          ) : watchlist.length === 0 ? (
                                            <div style={{ opacity: 0.8 }}>Aucun favori pour le moment.</div>
                                          ) : (
                                            <div style={{ display: "grid", gap: 10 }}>
                                              {watchlist.map((w) => (
                                                <div
                                                  key={w._id}
                                                  style={{
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                    gap: 12,
                                                    padding: 12,
                                                    borderRadius: 14,
                                                    border: "1px solid #E5E7EB",
                                                    background: "#fff",
                                                  }}
                                                >
                                                  <div style={{ fontWeight: 700 }}>{w.product}</div>
                                                  <Button variant="danger" onClick={() => removeFav(w.product)}>
                                                    Remove
                                                  </Button>
                                                </div>
                                              ))}
                                            </div>
                                          )}
                                        </Card>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 18, opacity: 0.7, fontSize: 12 }}>
          API: {API_BASE}
        </div>
      </div>
    </div>
  );
}
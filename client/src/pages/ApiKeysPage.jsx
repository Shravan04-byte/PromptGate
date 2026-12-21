import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../api.js";

export default function ApiKeysPage({ token }) {
  const [keys, setKeys] = useState([]);
  const [name, setName] = useState("");
  const [newSecret, setNewSecret] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    const result = await apiRequest("/api-keys", { token });
    setKeys(result.apiKeys);
  }, [token]);

  useEffect(() => {
    refresh().catch((requestError) => setError(requestError.message));
  }, [refresh]);

  async function createKey(event) {
    event.preventDefault();
    setError("");
    setNewSecret("");
    try {
      const result = await apiRequest("/api-keys", {
        token,
        method: "POST",
        body: JSON.stringify({ name })
      });
      setNewSecret(result.apiKey.secret);
      setName("");
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function revokeKey(keyId) {
    setError("");
    try {
      await apiRequest(`/api-keys/${keyId}`, { token, method: "DELETE" });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(newSecret);
      setCopied(true);
    } catch {
      setError("Could not access the clipboard. Select and copy the key manually.");
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ACCESS</p>
          <h1>API keys</h1>
          <p className="muted">Create and revoke credentials used by your applications.</p>
        </div>
      </div>
      <div className="panel">
        <h2>Create a key</h2>
        <form className="inline-form" onSubmit={createKey}>
          <label className="grow">
            Key name
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength="80" placeholder="e.g. Support assistant" required />
          </label>
          <button className="button button-primary">Create API key</button>
        </form>
        {newSecret && (
          <div className="secret-notice">
            <strong>Copy this key now. It will not be shown again.</strong>
            <div className="secret-row">
              <code>{newSecret}</code>
              <button className="button button-secondary" onClick={copySecret}>{copied ? "Copied" : "Copy"}</button>
            </div>
          </div>
        )}
      </div>
      <div className="panel">
        <h2>Active keys</h2>
        {error && <p className="form-error" role="alert">{error}</p>}
        {keys.length === 0 ? (
          <p className="empty-state">No active API keys yet.</p>
        ) : (
          <div className="key-list">
            {keys.map((key) => (
              <div className="key-row" key={key._id}>
                <div>
                  <strong>{key.name}</strong>
                  <p className="key-meta"><code>{key.prefix}••••••••</code> · Created {new Date(key.createdAt).toLocaleDateString()}</p>
                </div>
                <button className="button button-danger" onClick={() => revokeKey(key._id)}>Revoke</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

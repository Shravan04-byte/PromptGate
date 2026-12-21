import { useEffect, useState } from "react";
import { apiRequest } from "../api.js";
import { DATA_TYPE_LABELS } from "../dataTypes.js";

const ACTION_HINTS = {
  allow: "Sent to the LLM unchanged",
  mask: "Replaced with a placeholder, restored in the reply",
  block: "The whole prompt is rejected"
};

export default function PolicyPage({ token }) {
  const [rules, setRules] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest("/policy", { token })
      .then((result) => setRules(result.rules))
      .catch((requestError) => setError(requestError.message));
  }, [token]);

  function changeRule(type, action) {
    setSaved(false);
    setRules((current) => ({ ...current, [type]: action }));
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      const result = await apiRequest("/policy", {
        token,
        method: "PUT",
        body: JSON.stringify({ rules })
      });
      setRules(result.rules);
      setSaved(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <p className="eyebrow">PRIVACY</p>
          <h1>Policy</h1>
          <p className="muted">Choose what happens to each type of personal data before a prompt reaches the LLM.</p>
        </div>
      </div>
      <form className="panel" onSubmit={save}>
        <h2>Actions by data type</h2>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!rules ? (
          !error && <p className="empty-state">Loading policy...</p>
        ) : (
          <div className="key-list">
            {Object.entries(DATA_TYPE_LABELS).map(([type, label]) => (
              <div className="key-row policy-row" key={type}>
                <div>
                  <strong>{label}</strong>
                  <p className="key-meta">{ACTION_HINTS[rules[type]]}</p>
                </div>
                <select
                  aria-label={`Action for ${label}`}
                  value={rules[type]}
                  onChange={(event) => changeRule(type, event.target.value)}
                >
                  <option value="allow">Allow</option>
                  <option value="mask">Mask</option>
                  <option value="block">Block</option>
                </select>
              </div>
            ))}
          </div>
        )}
        <div className="policy-actions">
          <button className="button button-primary" disabled={!rules || busy}>
            {busy ? "Saving..." : "Save policy"}
          </button>
          {saved && <span className="footnote" role="status">Policy saved.</span>}
        </div>
      </form>
    </section>
  );
}

import { useState } from "react";
import { apiRequest } from "../api.js";

export default function PlaygroundPage() {
  const [apiKey, setApiKey] = useState("");
  const [prompt, setPrompt] = useState("");
  const [response, setResponse] = useState("");
  const [provider, setProvider] = useState("");
  const [requestId, setRequestId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setResponse("");
    setBusy(true);
    try {
      const result = await apiRequest("/gateway/prompt", {
        token: apiKey,
        method: "POST",
        body: JSON.stringify({ prompt })
      });
      setResponse(result.response);
      setProvider(result.provider);
      setRequestId(result.requestId);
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
          <p className="eyebrow">TEST YOUR INTEGRATION</p>
          <h1>Playground</h1>
          <p className="muted">Send a prompt through the privacy gateway using an API key.</p>
        </div>
        <span className="status-pill"><span /> Gateway enabled</span>
      </div>
      <div className="playground-grid">
        <form className="panel form-stack" onSubmit={submit}>
          <label>
            Gateway API key
            <input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="pg_..." required />
          </label>
          <label>
            Prompt
            <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} maxLength="20000" rows="10" placeholder="Enter a prompt to send through PromptGate..." required />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary" disabled={busy}>
            {busy ? "Sending..." : "Run prompt"}
          </button>
          <p className="footnote">The playground keeps the API key only in this page's memory.</p>
        </form>
        <section className="panel response-panel" aria-live="polite">
          <div className="response-heading">
            <h2>Response</h2>
            {provider && <span className="provider-tag">{provider}</span>}
          </div>
          {response ? (
            <>
              <pre>{response}</pre>
              <p className="footnote">Request ID: <code>{requestId}</code></p>
            </>
          ) : (
            <p className="empty-state">Your gateway response will appear here.</p>
          )}
        </section>
      </div>
    </section>
  );
}

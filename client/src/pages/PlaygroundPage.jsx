import { useState } from "react";
import { apiRequest } from "../api.js";
import { DATA_TYPE_LABELS } from "../dataTypes.js";

const DECISION_LABELS = { allowed: "Allowed", masked: "Masked", blocked: "Blocked" };

export default function PlaygroundPage() {
  const [apiKey, setApiKey] = useState("");
  const [prompt, setPrompt] = useState("");
  // One result per run, cleared at the start of every submit so nothing stale survives an error.
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setResult(null);
    setBusy(true);
    try {
      setResult(
        await apiRequest("/gateway/prompt", {
          token: apiKey,
          method: "POST",
          body: JSON.stringify({ prompt, includeMaskedPrompt: true })
        })
      );
    } catch (requestError) {
      setError(requestError.message);
      // A policy block still reports what was detected, so show it.
      if (requestError.payload?.decision === "blocked") {
        setResult({
          decision: "blocked",
          detections: requestError.payload.detections ?? [],
          requestId: requestError.payload.requestId
        });
      }
    } finally {
      setBusy(false);
    }
  }

  const blocked = result?.decision === "blocked";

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
            <div className="tag-row">
              {result?.decision && (
                <span className={`decision-tag decision-${result.decision}`}>{DECISION_LABELS[result.decision] ?? result.decision}</span>
              )}
              {result?.provider && <span className="provider-tag">{result.provider}</span>}
            </div>
          </div>
          {result ? (
            <>
              <h3 className="result-label">Detected data</h3>
              {result.detections?.length ? (
                <ul className="detection-list">
                  {result.detections.map((detection) => (
                    <li key={detection.type}>
                      {DATA_TYPE_LABELS[detection.type] ?? detection.type} × {detection.count}
                      <span className={`detection-action action-${detection.action}`}>{detection.action}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty-state">No personal data detected.</p>
              )}
              {blocked ? (
                <p className="empty-state">Blocked by your policy. Nothing was sent to the LLM.</p>
              ) : (
                <>
                  {typeof result.maskedPrompt === "string" && (
                    <>
                      <h3 className="result-label">Prompt sent to the LLM</h3>
                      <pre className="masked-prompt">{result.maskedPrompt}</pre>
                    </>
                  )}
                  <h3 className="result-label">Response</h3>
                  <pre>{result.response === "" ? "(empty response)" : result.response}</pre>
                </>
              )}
              {result.requestId && <p className="footnote">Request ID: <code>{result.requestId}</code></p>}
            </>
          ) : (
            <p className="empty-state">Your gateway response will appear here.</p>
          )}
        </section>
      </div>
    </section>
  );
}

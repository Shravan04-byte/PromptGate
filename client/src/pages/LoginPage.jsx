import { useState } from "react";

export default function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onLogin(email, password);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-card">
        <a className="brand login-brand" href="#">
          <span className="brand-mark">P</span>
          <span>PromptGate</span>
        </a>
        <p className="eyebrow">PRIVACY GATEWAY</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to manage your gateway and API keys.</p>
        <form className="form-stack" onSubmit={submit}>
          <label>
            Email
            <input autoComplete="username" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>
          <label>
            Password
            <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-full" disabled={busy}>
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className="footnote">Accounts are provisioned by your PromptGate administrator.</p>
      </section>
    </main>
  );
}

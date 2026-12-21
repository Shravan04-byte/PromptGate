import { useState } from "react";
import { apiRequest } from "./api.js";
import LoginPage from "./pages/LoginPage.jsx";
import ApiKeysPage from "./pages/ApiKeysPage.jsx";
import PlaygroundPage from "./pages/PlaygroundPage.jsx";
import PolicyPage from "./pages/PolicyPage.jsx";

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem("promptgate.token") || "");
  const [page, setPage] = useState("playground");

  async function handleLogin(email, password) {
    const result = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    sessionStorage.setItem("promptgate.token", result.token);
    setToken(result.token);
  }

  function handleLogout() {
    sessionStorage.removeItem("promptgate.token");
    setToken("");
    setPage("playground");
  }

  if (!token) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => setPage("playground")}>
          <span className="brand-mark">P</span>
          <span>PromptGate</span>
        </a>
        <nav aria-label="Main navigation">
          <button className={page === "playground" ? "nav-link active" : "nav-link"} onClick={() => setPage("playground")}>
            Playground
          </button>
          <button className={page === "keys" ? "nav-link active" : "nav-link"} onClick={() => setPage("keys")}>
            API keys
          </button>
          <button className={page === "policy" ? "nav-link active" : "nav-link"} onClick={() => setPage("policy")}>
            Policy
          </button>
        </nav>
        <button className="button button-quiet" onClick={handleLogout}>Log out</button>
      </header>
      <main className="page-content">
        {page === "keys" && <ApiKeysPage token={token} />}
        {page === "policy" && <PolicyPage token={token} />}
        {page === "playground" && <PlaygroundPage />}
      </main>
    </div>
  );
}

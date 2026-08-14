import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./LoginDialog.css";

export default function LoginDialog({ open, onLogin, onClose }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const userRef = useRef(null);

  // Reset depends on `open` alone. Folding `onClose` in here would re-run it
  // on every parent render (the caller's arrow function is a new identity
  // each time), which would wipe whatever the user had typed.
  useEffect(() => {
    if (!open) return;
    setUsername("");
    setPassword("");
    setError(null);
    userRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const submit = (e) => {
    e.preventDefault();
    if (onLogin(username, password)) {
      onClose();
    } else {
      setError("Those credentials weren't recognised.");
      setPassword("");
    }
  };

  return createPortal(
    <div className="login-overlay" onClick={onClose}>
      <form
        className="login-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        aria-label="Admin sign in"
      >
        <div className="login-head">
          <div className="login-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M12 12.8a3.9 3.9 0 1 0 0-7.8 3.9 3.9 0 0 0 0 7.8Z" />
              <path d="M4.8 19.6a7.4 7.4 0 0 1 14.4 0" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <h3>Admin sign in</h3>
            <p>Unlocks setup, wiring, firmware and guide tabs.</p>
          </div>
        </div>

        <label className="login-field">
          <span>Username</span>
          <input
            ref={userRef}
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>

        <label className="login-field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && <div className="note warn login-error"><p>{error}</p></div>}

        <div className="login-actions">
          <button type="button" className="login-cancel" onClick={onClose}>Cancel</button>
          <button type="submit" className="login-ok">Sign in</button>
        </div>
      </form>
    </div>,
    document.body
  );
}

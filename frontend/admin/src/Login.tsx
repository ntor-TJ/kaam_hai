import { requestOtp, verifyOtp } from "@workspace/api-client-react";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import { API_BASE_URL, saveSession } from "./api";

export function Login({ onAuthed }: { onAuthed: () => void }) {
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const e164 = `+91${phone}`;

  const send = async () => {
    if (phone.length !== 10) return setError("Enter a 10-digit number");
    setBusy(true);
    setError(null);
    try {
      const res = await requestOtp({ phone: e164, role: "admin" });
      setDevCode((res as { devCode?: string }).devCode ?? null);
      setStep("code");
    } catch {
      setError("Couldn't send code");
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp({ phone: e164, role: "admin", code });
      saveSession(res.tokens.accessToken, res.tokens.refreshToken, e164);
      onAuthed();
    } catch {
      setError("Admin access denied or wrong code");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-brand">
          <ShieldCheck size={26} />
          <div>
            <div className="login-title">Kaam Hai</div>
            <div className="login-sub">Command Center</div>
          </div>
        </div>

        {step === "phone" ? (
          <>
            <label className="field-label">Admin mobile number</label>
            <div className="phone-input">
              <span>+91</span>
              <input
                autoFocus
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="98765 43210"
                onKeyDown={(e) => e.key === "Enter" && send()}
              />
            </div>
            <button className="btn primary" onClick={send} disabled={busy}>
              {busy ? "Sending…" : "Send code"}
            </button>
          </>
        ) : (
          <>
            <label className="field-label">Enter the code sent to +91 {phone}</label>
            <input
              className="code-input"
              autoFocus
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
              onKeyDown={(e) => e.key === "Enter" && verify()}
            />
            {devCode && <div className="dev-hint">dev code: <b>{devCode}</b></div>}
            <button className="btn primary" onClick={verify} disabled={busy}>
              {busy ? "Verifying…" : "Enter Command Center"}
            </button>
            <button className="btn ghost" onClick={() => setStep("phone")}>Back</button>
          </>
        )}

        {error && <div className="login-error">{error}</div>}
        <div className="login-foot">API: {API_BASE_URL || "same origin"}</div>
      </div>
    </div>
  );
}

import { useAdminListAudit } from "@workspace/api-client-react";

const ACTION_CLASS: Record<string, string> = {
  "admin.verification": "ok",
  "admin.suspend": "danger",
  "admin.unsuspend": "ok",
  "payment.payout": "info",
  "payment.advance": "warn",
  "verification.submit": "muted",
};

export function Audit() {
  const { data, isLoading } = useAdminListAudit();
  const rows = data ?? [];

  return (
    <div className="panel">
      <div className="panel-title">Audit log — last {rows.length} events</div>
      {isLoading ? (
        <div className="loading">Loading audit log…</div>
      ) : rows.length === 0 ? (
        <div className="empty">No audit events yet.</div>
      ) : (
        <table className="table">
          <thead><tr><th>When</th><th>Action</th><th>Entity</th><th>Actor</th><th>IP</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="muted-text">{new Date(a.createdAt).toLocaleString("en-IN")}</td>
                <td><span className={`chip ${ACTION_CLASS[a.action] ?? "muted"}`}>{a.action}</span></td>
                <td className="mono muted-text">{a.entityType ?? "—"}{a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ""}</td>
                <td className="mono muted-text">{a.actorId ? a.actorId.slice(0, 8) : "system"}</td>
                <td className="mono muted-text">{a.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

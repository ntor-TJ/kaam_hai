import { useAdminDuplicateDevices } from "@workspace/api-client-react";
import { ShieldAlert } from "lucide-react";

export function Fraud() {
  const { data, isLoading } = useAdminDuplicateDevices();

  if (isLoading) return <div className="loading">Scanning devices…</div>;
  const rows = data ?? [];

  return (
    <div className="panel">
      <div className="panel-title"><ShieldAlert size={16} /> Shared devices — {rows.length} flagged</div>
      {rows.length === 0 ? (
        <div className="empty">No device tokens shared across accounts. Clean. ✓</div>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Device token</th><th>Accounts</th><th>User ids</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.token}>
                <td className="mono">{r.token.slice(0, 24)}…</td>
                <td><span className="chip danger">{r.userIds.length}</span></td>
                <td className="mono muted-text">{r.userIds.map((u) => u.slice(0, 8)).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

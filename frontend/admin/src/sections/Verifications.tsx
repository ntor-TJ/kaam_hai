import { useQueryClient } from "@tanstack/react-query";
import {
  useAdminDecideVerification,
  useAdminListVerifications,
} from "@workspace/api-client-react";
import { Check, X } from "lucide-react";

export function Verifications() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAdminListVerifications();
  const decide = useAdminDecideVerification();

  const act = async (userId: string, decision: "approved" | "rejected") => {
    const reason = decision === "rejected" ? window.prompt("Reason for rejection (optional)") ?? undefined : undefined;
    await decide.mutateAsync({ userId, data: { decision, reason } });
    queryClient.invalidateQueries();
  };

  if (isLoading) return <div className="loading">Loading queue…</div>;
  const rows = data ?? [];

  return (
    <div className="panel">
      <div className="panel-title">Verification queue — {rows.length} pending</div>
      {rows.length === 0 ? (
        <div className="empty">Nothing pending. All caught up. ✓</div>
      ) : (
        <table className="table">
          <thead>
            <tr><th>User</th><th>Role</th><th>Type</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.userId}>
                <td className="mono">{r.name ?? r.userId.slice(0, 8)}</td>
                <td><span className="chip">{r.role}</span></td>
                <td>{r.kind}</td>
                <td><span className="chip warn">{r.status}</span></td>
                <td className="actions">
                  <button className="btn tiny ok" onClick={() => act(r.userId, "approved")} disabled={decide.isPending}>
                    <Check size={13} /> Approve
                  </button>
                  <button className="btn tiny danger" onClick={() => act(r.userId, "rejected")} disabled={decide.isPending}>
                    <X size={13} /> Reject
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

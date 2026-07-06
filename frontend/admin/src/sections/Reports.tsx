import { useQueryClient } from "@tanstack/react-query";
import {
  useAdminListReports,
  useAdminSuspendUser,
} from "@workspace/api-client-react";
import { Ban } from "lucide-react";

const STATUS_CLASS: Record<string, string> = {
  open: "warn",
  reviewing: "info",
  actioned: "ok",
  dismissed: "muted",
};

export function Reports() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAdminListReports();
  const suspend = useAdminSuspendUser();

  const doSuspend = async (userId: string) => {
    if (!window.confirm("Suspend this user? They will lose access.")) return;
    await suspend.mutateAsync({ id: userId });
    queryClient.invalidateQueries();
  };

  if (isLoading) return <div className="loading">Loading reports…</div>;
  const rows = data ?? [];

  return (
    <div className="panel">
      <div className="panel-title">Abuse reports — {rows.length}</div>
      {rows.length === 0 ? (
        <div className="empty">No reports filed.</div>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Reason</th><th>Target</th><th>Status</th><th>Filed</th><th>Action</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.reason}</td>
                <td className="mono">{r.targetType}{r.targetId ? ` · ${r.targetId.slice(0, 8)}` : ""}</td>
                <td><span className={`chip ${STATUS_CLASS[r.status] ?? "muted"}`}>{r.status}</span></td>
                <td className="muted-text">{new Date(r.createdAt).toLocaleString("en-IN")}</td>
                <td className="actions">
                  {r.targetType === "user" && r.targetId ? (
                    <button className="btn tiny danger" onClick={() => doSuspend(r.targetId!)} disabled={suspend.isPending}>
                      <Ban size={13} /> Suspend user
                    </button>
                  ) : (
                    <span className="muted-text">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

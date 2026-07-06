import { useAdminListJobs } from "@workspace/api-client-react";

const STATUS_CLASS: Record<string, string> = {
  open: "ok",
  filled: "info",
  in_progress: "info",
  completed: "muted",
  cancelled: "danger",
  draft: "muted",
};

const pretty = (code?: string | null) =>
  (code ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function Jobs() {
  const { data, isLoading } = useAdminListJobs();
  const rows = data ?? [];

  return (
    <div className="panel">
      <div className="panel-title">Recent jobs — {rows.length}</div>
      {isLoading ? (
        <div className="loading">Loading jobs…</div>
      ) : rows.length === 0 ? (
        <div className="empty">No jobs posted yet.</div>
      ) : (
        <table className="table">
          <thead><tr><th>Title</th><th>Trade</th><th>Contractor</th><th>Area</th><th>Rate</th><th>Need</th><th>Status</th><th>Posted</th></tr></thead>
          <tbody>
            {rows.map((j) => (
              <tr key={j.id}>
                <td>{j.title}{j.urgency === "urgent" ? <span className="chip danger" style={{ marginLeft: 6 }}>urgent</span> : null}</td>
                <td>{pretty(j.tradeCode)}</td>
                <td>{j.contractorName ?? <span className="muted-text">—</span>}</td>
                <td className="muted-text">{j.localityName ?? "—"}</td>
                <td>₹{j.rate.toLocaleString("en-IN")}<span className="muted-text">/{j.wageType === "monthly" ? "mo" : j.wageType === "piece" ? "unit" : "day"}</span></td>
                <td>{j.workersNeeded}</td>
                <td><span className={`chip ${STATUS_CLASS[j.status] ?? "muted"}`}>{j.status.replace("_", " ")}</span></td>
                <td className="muted-text">{new Date(j.createdAt).toLocaleDateString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

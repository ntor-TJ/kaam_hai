import { useAdminListPayouts } from "@workspace/api-client-react";

const STATUS_CLASS: Record<string, string> = {
  paid: "ok",
  processing: "warn",
  pending: "warn",
  failed: "danger",
};

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

export function Payments() {
  const { data, isLoading } = useAdminListPayouts();
  const rows = data ?? [];
  const totalPaid = rows.filter((r) => r.status === "paid").reduce((s, r) => s + r.amountPaise, 0);

  return (
    <div className="panel">
      <div className="panel-title">Payouts — {rows.length} · {inr(totalPaid)} settled</div>
      {isLoading ? (
        <div className="loading">Loading payouts…</div>
      ) : rows.length === 0 ? (
        <div className="empty">No payouts yet.</div>
      ) : (
        <table className="table">
          <thead><tr><th>Worker</th><th>Contractor</th><th>UPI</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>{p.workerName ?? <span className="muted-text">—</span>}</td>
                <td>{p.contractorName ?? <span className="muted-text">—</span>}</td>
                <td className="mono muted-text">{p.upiVpa ?? "—"}</td>
                <td><b>{inr(p.amountPaise)}</b></td>
                <td><span className={`chip ${STATUS_CLASS[p.status] ?? "muted"}`}>{p.status}</span></td>
                <td className="muted-text">{new Date(p.createdAt).toLocaleString("en-IN")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import {
  useAdminListUsers,
  useAdminSuspendUser,
  useAdminUnsuspendUser,
} from "@workspace/api-client-react";
import { Ban, RotateCcw, Search } from "lucide-react";
import { useState } from "react";

type Role = "worker" | "contractor" | "owner" | "admin";
type Status = "active" | "suspended" | "deleted";

const STATUS_CLASS: Record<string, string> = { active: "ok", suspended: "warn", deleted: "muted" };

export function Users() {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<Role | undefined>();
  const [status, setStatus] = useState<Status | undefined>();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useAdminListUsers({
    ...(role ? { role } : {}),
    ...(status ? { status } : {}),
    ...(q ? { q } : {}),
    page,
    pageSize: 25,
  });
  const suspend = useAdminSuspendUser();
  const unsuspend = useAdminUnsuspendUser();

  const refresh = () => queryClient.invalidateQueries();
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 25));

  const toggle = <T,>(cur: T | undefined, v: T): T | undefined => (cur === v ? undefined : v);

  return (
    <div className="panel">
      <div className="filters-bar">
        <div className="search">
          <Search size={15} />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search phone…" />
        </div>
        <div className="filter-group">
          {(["worker", "contractor", "owner", "admin"] as Role[]).map((r) => (
            <button key={r} className={`fchip ${role === r ? "on" : ""}`} onClick={() => { setRole(toggle(role, r)); setPage(1); }}>{r}</button>
          ))}
        </div>
        <div className="filter-group">
          {(["active", "suspended", "deleted"] as Status[]).map((s) => (
            <button key={s} className={`fchip ${status === s ? "on" : ""}`} onClick={() => { setStatus(toggle(status, s)); setPage(1); }}>{s}</button>
          ))}
        </div>
      </div>

      <div className="panel-title" style={{ marginTop: 4 }}>Users — {total}</div>
      {isLoading ? (
        <div className="loading">Loading users…</div>
      ) : (
        <>
          <table className="table">
            <thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Status</th><th>Joined</th><th>Action</th></tr></thead>
            <tbody>
              {items.map((u) => (
                <tr key={u.id}>
                  <td>{u.name ?? <span className="muted-text">—</span>}</td>
                  <td className="mono">{u.phone}</td>
                  <td><span className="chip">{u.role}</span></td>
                  <td><span className={`chip ${STATUS_CLASS[u.status] ?? "muted"}`}>{u.status}</span></td>
                  <td className="muted-text">{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
                  <td className="actions">
                    {u.status === "suspended" ? (
                      <button className="btn tiny ok" onClick={async () => { await unsuspend.mutateAsync({ id: u.id }); refresh(); }}>
                        <RotateCcw size={12} /> Reactivate
                      </button>
                    ) : u.status === "active" && u.role !== "admin" ? (
                      <button className="btn tiny danger" onClick={async () => { if (confirm("Suspend user?")) { await suspend.mutateAsync({ id: u.id }); refresh(); } }}>
                        <Ban size={12} /> Suspend
                      </button>
                    ) : <span className="muted-text">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pager">
            <button className="btn small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <span>Page {page} / {pages}</span>
            <button className="btn small" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </>
      )}
    </div>
  );
}

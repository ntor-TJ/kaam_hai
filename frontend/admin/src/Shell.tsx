import { useQueryClient } from "@tanstack/react-query";
import {
  useAdminListReports,
  useAdminListVerifications,
} from "@workspace/api-client-react";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Banknote,
  Briefcase,
  Flag,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  ScrollText,
  Users as UsersIcon,
} from "lucide-react";
import { Fragment, useEffect, useState, type ReactNode } from "react";

import { Audit } from "./sections/Audit";
import { Dashboard } from "./sections/Dashboard";
import { Fraud } from "./sections/Fraud";
import { Jobs } from "./sections/Jobs";
import { Payments } from "./sections/Payments";
import { Reports } from "./sections/Reports";
import { Users } from "./sections/Users";
import { Verifications } from "./sections/Verifications";
import { API_BASE_URL, getAdminPhone } from "./api";

type Section =
  | "overview"
  | "verifications"
  | "reports"
  | "fraud"
  | "users"
  | "jobs"
  | "payments"
  | "audit";

export function Shell({ onLogout }: { onLogout: () => void }) {
  const [active, setActive] = useState<Section>("overview");
  const [now, setNow] = useState(new Date());
  const queryClient = useQueryClient();

  const verifications = useAdminListVerifications();
  const reports = useAdminListReports();
  const openReports = (reports.data ?? []).filter((r) => r.status === "open").length;
  const pendingKyc = verifications.data?.length ?? 0;

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const nav: { key: Section; label: string; icon: ReactNode; badge?: number }[] = [
    { key: "overview", label: "Overview", icon: <LayoutDashboard size={18} /> },
    { key: "verifications", label: "Verifications", icon: <BadgeCheck size={18} />, badge: pendingKyc },
    { key: "reports", label: "Reports", icon: <Flag size={18} />, badge: openReports },
    { key: "fraud", label: "Fraud", icon: <AlertTriangle size={18} /> },
    { key: "users", label: "Users", icon: <UsersIcon size={18} /> },
    { key: "jobs", label: "Jobs", icon: <Briefcase size={18} /> },
    { key: "payments", label: "Payments", icon: <Banknote size={18} /> },
    { key: "audit", label: "Audit log", icon: <ScrollText size={18} /> },
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">
          <Activity size={20} />
          <span>Kaam Hai</span>
        </div>
        <div className="logo-sub">COMMAND CENTER</div>
        <nav>
          {nav.map((n) => (
            <Fragment key={n.key}>
              {n.key === "users" && <div className="nav-divider" />}
              <button
                className={`nav-item ${active === n.key ? "active" : ""}`}
                onClick={() => setActive(n.key)}
              >
                {n.icon}
                <span>{n.label}</span>
                {n.badge ? <span className="nav-badge">{n.badge}</span> : null}
              </button>
            </Fragment>
          ))}
        </nav>
        <button className="logout" onClick={onLogout}>
          <LogOut size={16} /> Sign out
        </button>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>{nav.find((n) => n.key === active)?.label}</h1>
            <div className="crumbs">Kaam Hai · Hyderabad ops</div>
          </div>
          <div className="topbar-right">
            <span className="env-pill">{API_BASE_URL || "same origin"}</span>
            <span className="clock">{now.toLocaleTimeString("en-IN")}</span>
            <span className="admin-id">{getAdminPhone()}</span>
            <button className="btn small" onClick={() => queryClient.invalidateQueries()}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </header>

        <div className="content">
          {active === "overview" && <Dashboard />}
          {active === "verifications" && <Verifications />}
          {active === "reports" && <Reports />}
          {active === "fraud" && <Fraud />}
          {active === "users" && <Users />}
          {active === "jobs" && <Jobs />}
          {active === "payments" && <Payments />}
          {active === "audit" && <Audit />}
        </div>
      </main>
    </div>
  );
}

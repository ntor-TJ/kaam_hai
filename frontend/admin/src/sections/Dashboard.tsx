import { useAdminStats } from "@workspace/api-client-react";
import {
  Banknote,
  Briefcase,
  FileText,
  HardHat,
  Home,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

const inr = (paise: number) => {
  const r = Math.round(paise / 100);
  if (r >= 100000) return `₹${(r / 100000).toFixed(1)}L`;
  return `₹${r.toLocaleString("en-IN")}`;
};

function Tile({ icon, label, value, accent }: { icon: ReactNode; label: string; value: ReactNode; accent?: string }) {
  return (
    <div className="tile">
      <div className="tile-icon" style={accent ? { color: accent, background: `${accent}1a` } : undefined}>{icon}</div>
      <div>
        <div className="tile-value">{value}</div>
        <div className="tile-label">{label}</div>
      </div>
    </div>
  );
}

function Bar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="bar-row">
      <div className="bar-head"><span>{label}</span><span>{value}</span></div>
      <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}

export function Dashboard() {
  const { data, isLoading, isError } = useAdminStats();

  if (isLoading) return <div className="loading">Loading operations…</div>;
  if (isError || !data) return <div className="loading error">Couldn't load stats. Check the API / your admin session.</div>;

  const fillPct = Math.round((data.fillRate ?? 0) * 100);

  return (
    <>
      <div className="grid tiles">
        <Tile icon={<Users size={20} />} label="Total users" value={data.totalUsers} accent="#6366f1" />
        <Tile icon={<HardHat size={20} />} label="Workers" value={data.workers} accent="#f97316" />
        <Tile icon={<Briefcase size={20} />} label="Contractors" value={data.contractors} accent="#3b82f6" />
        <Tile icon={<Home size={20} />} label="Owners" value={data.owners} accent="#16a34a" />
        <Tile icon={<FileText size={20} />} label="Jobs posted" value={data.jobs} accent="#eab308" />
        <Tile icon={<FileText size={20} />} label="Open jobs" value={data.openJobs} accent="#eab308" />
        <Tile icon={<UserCheck size={20} />} label="Applications" value={data.applications} accent="#22d3ee" />
        <Tile icon={<UserCheck size={20} />} label="Hires" value={data.hires} accent="#22c55e" />
        <Tile icon={<Home size={20} />} label="Owner projects" value={data.projects} accent="#a855f7" />
        <Tile icon={<Banknote size={20} />} label="Paid out" value={inr(data.payoutsPaise)} accent="#22c55e" />
      </div>

      <div className="grid panels">
        <div className="panel">
          <div className="panel-title"><TrendingUp size={16} /> Marketplace fill-rate</div>
          <div className="ring-wrap">
            <div
              className="ring"
              style={{ background: `conic-gradient(var(--accent) ${fillPct * 3.6}deg, var(--track) 0)` }}
            >
              <div className="ring-center">
                <div className="ring-value">{fillPct}%</div>
                <div className="ring-label">jobs filled</div>
              </div>
            </div>
          </div>
          <div className="panel-foot">{data.hires} hires across {data.jobs} posted jobs.</div>
        </div>

        <div className="panel">
          <div className="panel-title"><Users size={16} /> Role distribution</div>
          <div className="bars">
            <Bar label="Workers" value={data.workers} total={data.totalUsers} color="#f97316" />
            <Bar label="Contractors" value={data.contractors} total={data.totalUsers} color="#3b82f6" />
            <Bar label="Owners" value={data.owners} total={data.totalUsers} color="#16a34a" />
          </div>
        </div>

        <div className="panel">
          <div className="panel-title">Signals</div>
          <div className="signals">
            <div className="signal"><span>Applications / job</span><b>{data.jobs > 0 ? (data.applications / data.jobs).toFixed(1) : "—"}</b></div>
            <div className="signal"><span>Open reports</span><b className={data.openReports > 0 ? "warn" : ""}>{data.openReports}</b></div>
            <div className="signal"><span>Supply : Demand</span><b>{data.workers}:{data.contractors}</b></div>
          </div>
        </div>
      </div>
    </>
  );
}

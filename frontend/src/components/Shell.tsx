"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChartNoAxesCombined,
  ChevronDown,
  FileUp,
  History,
  LayoutDashboard,
  Network,
  PanelTop,
  SunMoon,
  UsersRound,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAnalysis } from "@/store/analysis";
import UserMenu from "@/components/auth/UserMenu";
import Brand from "@/components/Brand";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
const nav = [
  ["Overview", "/", LayoutDashboard],
  ["Accounts", "/accounts", UsersRound],
  ["Network", "/network", Network],
  ["Clusters", "/clusters", PanelTop],
  ["Evaluation", "/evaluation", ChartNoAxesCombined],
  ["History", "/history", History],
] as const;
export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    router = useRouter(),
    qc = useQueryClient(),
    { theme, setTheme } = useTheme(),
    record = useAnalysis((s) => s.record),
    clear = useAnalysis((s) => s.clear);
  const newAnalysis = () => {
    if (window.confirm("Start a new analysis? Current results will be cleared.")) {
      clear();
      qc.clear();
      router.push("/upload");
    }
  };
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <div className="workspace">
          <div className="workspace-icon">NB</div>
          <span>
            Northstar Bank<small>Risk operations</small>
          </span>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav aria-label="Primary navigation">
          {nav.map(([label, href, Icon]) => (
            <Link
              key={href}
              href={href}
              className={`nav-link ${path === href ? "active" : ""}`}
              aria-current={path === href ? "page" : undefined}
            >
              <Icon size={18} />
              {label}
              {label === "Network" && <span className="nav-count">8</span>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="health">
            <span className="status-dot" />
            <span>
              Detection engine<small>All systems operational</small>
            </span>
          </div>
          <div className="profile">
            <div className="avatar">AM</div>
            <span>
              Fraud analytics<small>Secure workspace</small>
            </span>
          </div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="crumb">
            <span>Workspace</span>
            <span>/</span>
            <b>
              {nav.find((n) => n[1] === path)?.[0] ??
                (path === "/settings" ? "Settings" : path === "/upload" ? "Upload" : "Overview")}
            </b>
          </div>
          <div className="top-actions">
            {record && (
              <>
                <span className="current-file" title={record.currentFileName}>
                  <FileUp size={13} />
                  {record.currentFileName}
                </span>
                <button className="button secondary new-analysis" onClick={newAnalysis}>
                  New analysis
                </button>
              </>
            )}
            <button
              className="icon-button"
              aria-label="Toggle color theme"
              onClick={() => setTheme(theme === "dark" ? "light" : theme === "light" ? "dark" : "light")}
            >
              <SunMoon size={17} />
            </button>
            <UserMenu />
          </div>
        </header>
        <div className="page-content">{children}</div>
        <footer>
          {APP_NAME}
          <span>
            {APP_TAGLINE} | Demo environment ·{" "}
            {record ? `Analyzing ${record.currentFileName}` : "Ready for transaction upload"}
          </span>
        </footer>
      </main>
    </div>
  );
}

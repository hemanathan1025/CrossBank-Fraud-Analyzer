"use client";
import { AlertCircle, RefreshCw, ShieldAlert } from "lucide-react";
import type { RiskLevel } from "@/types";
import { riskClasses } from "@/lib/utils/colors";
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <span className={`risk-badge ${riskClasses[level]}`}>
      <i />
      {level}
    </span>
  );
}
export function State({ error, onRetry }: { error?: string; onRetry?: () => void }) {
  return (
    <div className="state-box">
      <AlertCircle size={22} />
      <b>{error ? "Unable to load this view" : "No results found"}</b>
      <span>{error ?? "Try adjusting the filters to see more accounts."}</span>
      {error && (
        <button className="button secondary" onClick={onRetry}>
          <RefreshCw size={15} /> Retry
        </button>
      )}
    </div>
  );
}
export function LoadingCards() {
  return (
    <div className="loading-cards">
      {[1, 2, 3, 4].map((x) => (
        <div className="skeleton" key={x} />
      ))}
    </div>
  );
}
export function ReasonChips({ codes, lookup }: { codes: string[]; lookup?: Record<string, string> }) {
  return (
    <div className="chips">
      {codes.map((code) => (
        <span className="reason-chip" title={lookup?.[code] ?? code} key={code}>
          <ShieldAlert size={12} />
          {code}
        </span>
      ))}
    </div>
  );
}

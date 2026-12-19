"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, Settings } from "lucide-react";
import { useAuth } from "@/store/auth";
import { useProfile } from "@/store/profile";
import { useAnalysis } from "@/store/analysis";
import { useQueryClient } from "@tanstack/react-query";
import { APP_NAME } from "@/lib/config";
export default function UserMenu() {
  const [open, O] = useState(false),
    router = useRouter(),
    clearAuth = useAuth((s) => s.clearSession),
    profile = useProfile((s) => s.profile),
    clearAnalysis = useAnalysis((s) => s.clear),
    qc = useQueryClient();
  const initials = profile.name
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const logout = () => {
    if (!window.confirm(`Log out of ${APP_NAME}?`)) return;
    clearAuth();
    clearAnalysis();
    qc.clear();
    O(false);
    router.replace("/login");
  };
  return (
    <div className="user-menu">
      <button className="user-trigger" aria-expanded={open} aria-label="Open user menu" onClick={() => O(!open)}>
        <span className="top-avatar">{initials || "A"}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="user-dropdown">
          <div className="user-dropdown-title">
            {profile.name}
            <small>
              {profile.role} · {profile.organization}
            </small>
          </div>
          <Link href="/settings" onClick={() => O(false)}>
            <Settings size={15} /> Settings
          </Link>
          <button onClick={logout}>
            <LogOut size={15} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

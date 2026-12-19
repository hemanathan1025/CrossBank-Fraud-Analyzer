"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useToast } from "@/store/toast";

export default function Toaster() {
  const message = useToast((s) => s.message),
    clear = useToast((s) => s.clear),
    pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname === "/verify";
  useEffect(() => {
    if (!message) return;
    if (isAuthPage) {
      clear();
      return;
    }
    const timer = setTimeout(clear, 3500);
    return () => clearTimeout(timer);
  }, [message, clear, isAuthPage]);
  if (!message || isAuthPage) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <CheckCircle2 size={17} />
      {message}
    </div>
  );
}

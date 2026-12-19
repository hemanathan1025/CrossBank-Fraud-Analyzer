"use client";
import Link from "next/link";
import { FileUp, ShieldAlert } from "lucide-react";
export default function EmptyState() {
  return (
    <section className="empty-state">
      <span className="empty-icon">
        <ShieldAlert size={22} />
      </span>
      <h2>No data yet</h2>
      <p>Upload a transaction file to start analysis.</p>
      <Link href="/upload" className="button primary">
        <FileUp size={15} /> Upload transactions
      </Link>
    </section>
  );
}

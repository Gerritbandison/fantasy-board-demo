import Link from "next/link";
import { cn } from "@/lib/utils";

/** Keep both sides of the directory switch available on every screen. */
export function TeamsTabs({ active }: { active: "teams" | "standings" }) {
  const tabs = [
    { key: "teams", href: "/teams", label: "Directory" },
    { key: "standings", href: "/standings", label: "Standings" },
  ] as const;
  return (
    <nav aria-label="Teams views" className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={active === t.key ? "page" : undefined}
          className={cn(
            "flex h-10 items-center rounded-lg px-4 font-display text-base font-bold tracking-wide uppercase transition-colors",
            active === t.key ? "bg-navy text-white" : "text-slate-600 hover:bg-surface-muted hover:text-navy",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

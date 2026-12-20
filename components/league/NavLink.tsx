"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { cx } from "@/lib/cx";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function active(pathname: string, href: string, also: string[]) {
  return [href, ...also].some((item) => isActive(pathname, item));
}

/** Desktop item in the navy bar. Icons stay in the server tree and are passed as children. */
export function TopNavLink({ href, also = [], children }: { href: string; also?: string[]; children: ReactNode }) {
  const pathname = usePathname();
  const on = active(pathname, href, also);
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cx(
        "flex h-10 items-center rounded-md px-2 font-display text-base font-bold tracking-wide uppercase transition-colors xl:px-3",
        on ? "bg-white text-navy shadow-xs" : "text-white/80 hover:bg-white/10 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}

/** Phone tab. The icon is server-rendered; the active state highlights with a crisp capsule. */
export function BottomNavLink({ href, also = [], label, icon }: { href: string; also?: string[]; label: string; icon: ReactNode }) {
  const pathname = usePathname();
  const on = active(pathname, href, also);
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cx(
        "relative flex h-15 w-full min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-bold tracking-wide transition-colors",
        on ? "text-turf-dark [&_svg]:stroke-[2.25]" : "text-slate-600 hover:text-navy active:text-navy",
      )}
    >
      <span className={cx("flex h-7 w-12 max-w-full items-center justify-center rounded-full transition-colors", on ? "bg-turf-light text-turf-dark" : "text-slate-600")}>
        {icon}
      </span>
      <span className="max-w-full px-0.5 max-[360px]:text-[10px] max-[360px]:tracking-normal">{label}</span>
    </Link>
  );
}

export function MoreMenu({ items, icon }: { items: { href: string; label: string }[]; icon: ReactNode }) {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const selected = items.find((item) => isActive(pathname, item.href));
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="More league pages"
        onClick={() => sheet.current?.showModal()}
        className={cx("flex h-15 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-bold", selected ? "text-turf-dark" : "text-slate-600")}
      >
        <span className={cx("grid h-7 w-12 place-items-center rounded-full", selected && "bg-turf-light")}>{icon}</span>
        {selected?.label ?? "More"}
      </button>
      <dialog ref={sheet} aria-label="More league pages" className="fixed inset-x-0 top-auto bottom-0 mx-auto w-full max-w-lg rounded-t-2xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-navy backdrop:bg-navy/60">
        <div className="mb-3 flex items-center justify-between">
          <strong className="font-display text-xl uppercase">Around the league</strong>
          <button type="button" onClick={() => sheet.current?.close()} className="h-10 px-3 text-sm font-semibold">Close ×</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {items.map(({ label, href }) => (
            <Link key={href} href={href} onClick={() => sheet.current?.close()}
              aria-current={selected?.href === href ? "page" : undefined}
              className="rounded-lg bg-surface-muted p-3 font-semibold aria-[current=page]:bg-navy aria-[current=page]:text-white">
              {label}
            </Link>
          ))}
        </div>
      </dialog>
    </>
  );
}

import Link from "next/link";
import { Swords, Trophy, Users, ListOrdered, Ellipsis } from "lucide-react";
import { BottomNavLink, MoreMenu, TopNavLink } from "./NavLink";

const PRIMARY = [
  { href: "/matchups", label: "Scores", icon: Swords, also: ["/share"] },
  { href: "/playoffs", label: "Playoffs", icon: Trophy, also: ["/scenarios"] },
  { href: "/standings", label: "Standings", icon: ListOrdered },
  { href: "/teams", label: "Teams", icon: Users },
];

const MORE = ["Squads", "Waivers", "Insights", "Luck", "Trades", "History"].map(
  (label) => ({ href: `/${label.toLowerCase()}`, label, also: [] }),
);

function FootballCrest({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <ellipse cx="16" cy="16" rx="12.5" ry="8" transform="rotate(-35 16 16)" fill="#b45309" stroke="#f59e0b" strokeWidth="1.2" />
      <path d="M11.6 20.4 20.4 11.6" stroke="white" strokeWidth="1.7" strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${12.7 + i * 2.05} ${17.1 + i * -2.05} l2.2 2.2`} stroke="white" strokeWidth="1.35" strokeLinecap="round" />
      ))}
    </svg>
  );
}

export function TopBar({ week, season, live = false }: { week: number; season: number; live?: boolean }) {
  return (
    <header className="app-chrome sticky top-0 z-30 border-b border-white/10 bg-navy yard-lines pt-[env(safe-area-inset-top)] text-white shadow-[0_1px_8px_rgba(12,25,44,0.22)]">
      <div className="mx-auto flex h-15 w-full max-w-6xl items-center justify-between gap-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
        <Link href="/matchups" className="group flex min-w-0 items-center gap-2.5 rounded-lg py-1">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy-2 ring-1 ring-white/15 transition-colors group-hover:ring-gold/50">
            <FootballCrest className="size-6" />
          </span>
          <span className="min-w-0 leading-none">
            <span className="block wrap-anywhere font-display text-[1.3rem] font-extrabold tracking-[0.03em] uppercase">Chicken League</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-white/75">
              {live && <span className="hidden text-emerald-300 lg:inline">LIVE · </span>}
              <span>
                Week {week} · {season}
              </span>
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden lg:block"
        >
          <div className="ml-auto flex w-max items-center gap-0.5 lg:gap-1">
            {[...PRIMARY, ...MORE].map((item) => (
              <TopNavLink key={item.href} href={item.href} also={item.also}>
                {item.label}
              </TopNavLink>
            ))}
          </div>
        </nav>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-navy-2 px-2.5 py-1 font-display text-xs font-bold tracking-wider text-white uppercase ring-1 ring-white/15 lg:hidden">
          {live && <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />}
          {live ? "Live" : `Wk ${week}`}
        </span>
      </div>
    </header>
  );
}

export function BottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="app-chrome fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(12,25,44,0.06)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-[env(safe-area-inset-left)]">
        {PRIMARY.map(({ href, label, icon: Icon, also }) => (
          <li key={href}>
            <BottomNavLink href={href} also={also} label={label} icon={<Icon className="size-5" aria-hidden />} />
          </li>
        ))}
        <li><MoreMenu items={MORE} icon={<Ellipsis className="size-5" aria-hidden />} /></li>
      </ul>
    </nav>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Logo } from "./logo";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  Moon02Icon,
  RobotIcon,
  RocketIcon,
  SmartPhone01Icon,
  UserMultiple02Icon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";
import { useAuthStore } from "@/lib/auth-store";
import type { SiteLinks } from "@/lib/channels";
import { pageLinks } from "@/lib/site";
import ChannelIcon from "./channel-icon";
import ExtLink from "./ui/ext-link";
import { useMe } from "@/lib/use-me";
import UserMenu from "./user-menu";

function CommunityMenu({ links }: { links: SiteLinks }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-surface";

  return (
    <div ref={ref} className="sm:relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-0.5 whitespace-nowrap text-sm font-medium hover:text-muted sm:gap-1"
      >
        Community
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={16}
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-x-4 top-full z-50 mt-2 rounded-2xl sm:inset-x-auto sm:left-0 sm:mt-3 sm:w-72 rounded-2xl border border-border bg-background p-2 shadow-xl"
          >
            {links.channels.map((c) => (
              <ExtLink key={c.id} href={c.href} className={item}>
                <ChannelIcon type={c.type} className="mt-0.5 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{c.label}</span>
                  {c.note && <span className="block text-xs text-muted">{c.note}</span>}
                </span>
              </ExtLink>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AuthButton() {
  const openModal = useAuthStore((s) => s.openModal);
  const { data: me, isPending } = useMe();

  if (isPending) return <div className="h-10 w-20" aria-hidden />;
  if (me) return <UserMenu me={me} />;

  return (
    <button
      type="button"
      onClick={() => openModal()}
      className="shrink-0 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-sm font-semibold text-ink-foreground sm:px-5 sm:py-2.5"
    >
      Sign in
    </button>
  );
}

const serviceLinks = [
  { href: "/accounts", label: "Social media accounts", icon: UserMultiple02Icon },
  { href: "/boosting", label: "Social media boosting", icon: RocketIcon },
  { href: "/numbers", label: "Foreign Numbers", icon: SmartPhone01Icon },
];

function MobileMenu({ links }: { links: SiteLinks }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium hover:bg-surface";

  return (
    <div ref={ref} className="sm:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex size-9 flex-col items-center justify-center gap-[5px] rounded-full hover:bg-surface"
      >
        <span
          className={`h-0.5 w-5 rounded bg-foreground transition-transform duration-200 ${
            open ? "translate-y-[3.5px] rotate-45" : ""
          }`}
        />
        <span
          className={`h-0.5 w-5 rounded bg-foreground transition-transform duration-200 ${
            open ? "-translate-y-[3.5px] -rotate-45" : ""
          }`}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-x-4 top-full z-50 mt-2 max-h-[calc(100vh-90px)] overflow-y-auto rounded-2xl border border-border bg-background p-2 shadow-xl"
          >
            <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted">
              Explore
            </p>
            <div className="grid grid-cols-2">
              {pageLinks.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-surface">
                  {l.label}
                </Link>
              ))}
              <Link href="/docs" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-surface">
                API docs
              </Link>
            </div>
            <div className="my-1 border-t border-border" />
            <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted">
              Services
            </p>
            {serviceLinks.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className={item}>
                <HugeiconsIcon icon={l.icon} size={20} />
                {l.label}
              </Link>
            ))}
            {links.channels.length > 0 && (
              <>
                <div className="my-1 border-t border-border" />
                <p className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-muted">
                  Community
                </p>
                {links.channels.map((c) => (
                  <ExtLink key={c.id} href={c.href} className={item}>
                    <ChannelIcon type={c.type} />
                    {c.label}
                  </ExtLink>
                ))}
              </>
            )}
            {(links.bots.telegram || links.bots.whatsapp) && <div className="my-1 border-t border-border" />}
            {links.bots.telegram && (
              <ExtLink href={links.bots.telegram} className={item}>
                <HugeiconsIcon icon={RobotIcon} size={20} />
                Telegram Bot
              </ExtLink>
            )}
            {links.bots.whatsapp && (
              <ExtLink href={links.bots.whatsapp} className={item}>
                <HugeiconsIcon icon={RobotIcon} size={20} className="text-green-500" />
                WhatsApp Bot
              </ExtLink>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** `themeToggle={false}` hides the light/dark button (the marketing pages are always light). */
export default function Header({ themeToggle = true, links }: { themeToggle?: boolean; links: SiteLinks }) {
  const [dark, setDark] = useState(false);
  const bot = links.bots.telegram ?? links.bots.whatsapp;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-[70px] max-w-[1240px] items-center justify-between px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4 sm:gap-10">
          <Link href="/" aria-label="FlexiHost" className="flex shrink-0 items-center">
            <Logo height={16} priority />
          </Link>
          <nav className="hidden items-center gap-6 sm:flex">
            {pageLinks
              .filter((l) => l.label !== "How it works")
              .map((l) => (
                <Link key={l.href} href={l.href} className="hidden whitespace-nowrap text-sm font-medium hover:text-muted lg:block">
                  {l.label}
                </Link>
              ))}
            <Link href="/docs" className="hidden whitespace-nowrap text-sm font-medium hover:text-muted lg:block">
              API
            </Link>
            {links.channels.length > 0 && <CommunityMenu links={links} />}
            {bot && (
              <ExtLink href={bot} className="whitespace-nowrap text-sm font-medium hover:text-muted">
                Bot
              </ExtLink>
            )}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          {themeToggle && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex size-9 items-center justify-center rounded-full hover:bg-surface"
            >
              <HugeiconsIcon icon={dark ? Sun03Icon : Moon02Icon} size={20} />
            </button>
          )}
          <AuthButton />
          <MobileMenu links={links} />
        </div>
      </div>
    </header>
  );
}

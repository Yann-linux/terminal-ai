"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import type { User } from "@supabase/supabase-js";

const navLinks = [
  { label: "Rechercher", href: "/" },
  { label: "Mon parcours", href: "/history" },
  { label: "Découvertes", href: "/commands" },
  { label: "Favoris", href: "/favorites" },
];

export default function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const active = pathname === "/search" ? "/" : pathname;
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);
    };

    loadUser();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    router.push("/");
    window.location.reload();
  };

  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-neutral-200 bg-[#f9f6f2] backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 gap-4">
        <Link href="/" className="inline-flex items-center gap-3 text-lg font-semibold text-slate-950">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#e8632a]/15 text-[#e8632a] shadow-sm">
            <BookOpen className="h-5 w-5" />
          </span>
          <span>LinuxApprenti</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-2">
          {navLinks.map((link) => {
            const isActive = link.href === active;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? "bg-[#e8632a] text-white shadow-sm"
                    : "text-slate-700 hover:bg-white hover:text-slate-950"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 shadow-sm">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">
                {user.email?.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[10rem] truncate">{user.email}</span>
              <button
                onClick={handleSignOut}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition"
              >
                Déconnexion
              </button>
            </div>
          ) : (
            <>
              <Link
                href="/signup"
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                S&apos;inscrire
              </Link>
              <Link
                href="/login"
                className="rounded-full bg-[#e8632a] px-4 py-2 text-sm font-semibold text-white transition hover:brightness-95"
              >
                Se connecter
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

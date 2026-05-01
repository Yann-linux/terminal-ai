"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, SearchX, ArrowUpDown, Trash2 } from "lucide-react";
import CommandResultCard from "../components/CommandResultCard";
import { supabase } from "../../lib/supabase";

type DiscoveredCommand = {
  id: string;
  command: string;
  explanation: string;
  query?: string;
  useCount: number;
  lastUsedAt: string;
};

export default function DiscoveriesPage() {
  const [commands, setCommands] = useState<DiscoveredCommand[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortOrder, setSortOrder] = useState<"useCount" | "recent">("useCount");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const load = async () => {
      const saved = localStorage.getItem("terminal-favorites");
      if (saved) {
        const favorites = JSON.parse(saved);
        // Convert favorites to discovered commands with stats
        const discovered: DiscoveredCommand[] = favorites.map((fav: any, idx: number) => ({
          id: fav.id || `fav-${idx}`,
          command: fav.command || "",
          explanation: fav.explanation || "",
          query: fav.query || "",
          useCount: fav.useCount || 1,
          lastUsedAt: fav.createdAt || new Date().toISOString(),
        }));
        setCommands(discovered);
      }
      setLoading(false);
    };

    load();
  }, []);

  const copyCommand = async (command: string) => {
    await navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const removeFavorite = (id: string) => {
    const next = commands.filter((cmd) => cmd.id !== id);
    setCommands(next);
    
    // Update localStorage
    const favorites = commands
      .filter((cmd) => cmd.id !== id)
      .map((cmd) => ({
        id: cmd.id,
        command: cmd.command,
        explanation: cmd.explanation,
        query: cmd.query,
        useCount: cmd.useCount,
        createdAt: cmd.lastUsedAt,
      }));
    localStorage.setItem("terminal-favorites", JSON.stringify(favorites));
  };

  const clearAllFavorites = () => {
    if (confirm("Voulez-vous vraiment supprimer tous vos favoris ?")) {
      setCommands([]);
      localStorage.removeItem("terminal-favorites");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f9f6f2] text-slate-950">
        <div className="mx-auto max-w-4xl px-6 py-14">
          <div className="flex flex-col gap-8 animate-pulse">
            <div className="h-10 w-48 rounded-lg bg-slate-200"></div>
            <div className="space-y-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-64 w-full rounded-2xl bg-slate-200"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (commands.length === 0) {
    return (
      <div className="min-h-screen bg-[#f9f6f2] text-slate-950">
        <div className="mx-auto max-w-4xl px-6 py-14">
          <div className="flex flex-col items-center justify-center gap-6 rounded-2xl border border-slate-200 bg-white py-20 px-6 text-center shadow-sm">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#e8632a]/10">
              <SearchX className="h-10 w-10 text-[#e8632a]/40" />
            </div>
            <div className="space-y-3 max-w-md">
              <h2 className="text-2xl font-bold tracking-tight text-slate-950">Aucune découverte</h2>
              <p className="text-lg font-light text-slate-600">
                Vous n'avez pas encore ajouté de favoris. Les commandes que vous aimez apparaîtront ici.
              </p>
            </div>
            <Link href="/" className="mt-4 inline-flex rounded-full bg-[#e8632a] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 transition">
              Commencer à explorer
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sortedCommands = [...commands].sort((a, b) => {
    if (sortOrder === "useCount") {
      return b.useCount - a.useCount;
    } else {
      return new Date(b.lastUsedAt).getTime() - new Date(a.lastUsedAt).getTime();
    }
  });

  return (
    <div className="min-h-screen bg-[#f9f6f2] text-slate-950">
      <div className="mx-auto max-w-4xl px-6 py-14">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8632a]/15 text-[#e8632a] shadow-sm">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">Découvertes</h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setSortOrder(prev => prev === "useCount" ? "recent" : "useCount")}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition"
            >
              <ArrowUpDown className="h-4 w-4" />
              <span className="hidden sm:inline">
                Trier par {sortOrder === "useCount" ? "récence" : "pertinence"}
              </span>
            </button>
            {commands.length > 0 && (
              <button
                type="button"
                onClick={clearAllFavorites}
                className="inline-flex items-center gap-2 rounded-full bg-[#e8632a] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 transition"
              >
                <Trash2 className="h-4 w-4" />
                <span className="hidden sm:inline">Effacer les favoris</span>
              </button>
            )}
          </div>
        </div>

        {/* Commands Grid */}
        <div className="mt-12 space-y-8 animate-in fade-in">
          {sortedCommands.map((cmd, idx) => (
            <div key={cmd.id} className="relative group">
              {/* Usage Badge */}
              <div className="absolute -left-5 -top-6 z-10 flex items-center justify-center bg-[#e8632a] text-white w-12 h-12 rounded-full shadow-md transform -rotate-12 group-hover:rotate-0 transition-transform duration-300">
                <span className="text-xs font-bold text-center">
                  {cmd.useCount}x
                </span>
              </div>

              {/* Command Card */}
              <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm hover:-translate-y-1 hover:shadow-lg transition-all duration-200" style={{ paddingLeft: "1.5rem" }}>
                <div className="space-y-4">
                  {cmd.query && (
                    <div>
                      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Question</p>
                      <p className="mt-2 text-slate-900 font-medium">{cmd.query}</p>
                    </div>
                  )}

                  <CommandResultCard
                    command={cmd.command}
                    copied={copied}
                    shared={false}
                    isFavorited={true}
                    onCopy={() => copyCommand(cmd.command)}
                    onToggleFavorite={() => removeFavorite(cmd.id)}
                    onShare={() => {}}
                  />

                  {cmd.explanation && (
                    <div className="rounded-[1.5rem] bg-blue-50 p-4 border border-blue-100">
                      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-900 mb-2">Explication</p>
                      <p className="text-sm text-blue-900 leading-relaxed">{cmd.explanation}</p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => removeFavorite(cmd.id)}
                    className="w-full sm:w-auto mt-4 inline-flex items-center justify-center rounded-full border border-slate-200 bg-[#f9f6f2] px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-white transition"
                  >
                    Supprimer du favori
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-16 rounded-[2rem] border border-slate-200 bg-white px-5 py-6 text-center text-sm text-slate-500 shadow-sm">
          <p>Terminal AI — Apprenez les commandes Linux en confiance.</p>
          <p className="mt-2 text-xs">{commands.length} commande{commands.length > 1 ? "s" : ""} dans vos favoris</p>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import Link from "next/link";
import { BookOpen, SearchX, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { supabase } from "../../lib/supabase";
import CommandResultCard from "../components/CommandResultCard";
import type { User } from "@supabase/supabase-js";

type HistoryEntry = {
  id: string;
  query?: string;
  command: string;
  explanation: string;
  createdAt: string;
};

export default function HistoryPage() {
  const [user, setUser] = useState<User | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [favoriteItems, setFavoriteItems] = useState<HistoryEntry[]>(() => {
    if (typeof window === "undefined") {
      return [];
    }

    try {
      const savedFavorites = localStorage.getItem('terminal-favorites');
      return savedFavorites ? (JSON.parse(savedFavorites) as HistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  const favoriteKeys = favoriteItems.map((item) => keyFor(item));

  const keyFor = (item: { command: string; query?: string }) => `${item.command}:${item.query || ''}`;

  const formatDate = (dateString: string | undefined): string => {
    if (!dateString) return "Date inconnue";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return "Date inconnue";
      return format(date, "d MMMM yyyy 'à' HH:mm", { locale: fr });
    } catch {
      return "Date inconnue";
    }
  };

  useEffect(() => {
    localStorage.setItem('terminal-favorites', JSON.stringify(favoriteItems));
  }, [favoriteItems]);

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);

      if (!user) {
        const savedHistory = localStorage.getItem("terminal-history");
        setHistory(savedHistory ? JSON.parse(savedHistory) : []);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("command_history")
        .select("id,query,command,response,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) {
        const fallback = await supabase
          .from("command_history")
          .select("id,command,response,created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(100);
        if (!fallback.error && fallback.data) {
          setHistory(
            fallback.data.map((row: { id: string; command: string | null; response: string | null; created_at: string }) => ({
              id: row.id,
              query: row.command || "",
              command: row.command || "",
              explanation: row.response || "",
              createdAt: row.created_at,
            }))
          );
        } else {
          console.error("Erreur lors du chargement de l'historique Supabase:", error);
        }
      } else if (data) {
        setHistory(
          data.map((row: { id: string; query: string | null; command: string | null; response: string | null; created_at: string }) => ({
            id: row.id,
            query: row.query || row.command || "",
            command: row.command || "",
            explanation: row.response || "",
            createdAt: row.created_at,
          }))
        );
      }
      setLoading(false);
    };

    load();
  }, []);

  const clearHistory = async () => {
    const confirmed = confirm("Voulez-vous vraiment supprimer tout votre historique d'apprentissage ?");
    if (!confirmed) return;

    if (user) {
      await supabase.from("command_history").delete().eq("user_id", user.id);
    }
    localStorage.removeItem("terminal-history");
    setHistory([]);
  };

  const toggleFavorite = (entry: HistoryEntry, e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    const entryKey = keyFor(entry);
    if (favoriteKeys.includes(entryKey)) {
      setFavoriteItems((prev) => prev.filter((item) => keyFor(item) !== entryKey));
      return;
    }

    setFavoriteItems((prev) => [
      {
        ...entry,
        query: entry.query || "",
      },
      ...prev.filter((item) => keyFor(item) !== entryKey),
    ]);
  };

  const copyCommand = async (command: string) => {
    await navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#f9f6f2] text-slate-950">
      <div className="mx-auto max-w-4xl px-6 py-14">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8632a]/15 text-[#e8632a] shadow-sm">
              <BookOpen className="h-6 w-6" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">Mon parcours</h1>
          </div>
          <button
            type="button"
            onClick={clearHistory}
            disabled={history.length === 0}
            className="inline-flex items-center gap-2 rounded-full bg-[#e8632a] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            <span className="hidden sm:inline">Effacer l&apos;historique</span>
          </button>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="mt-12 flex flex-col gap-8 animate-pulse">
            <div className="h-10 w-48 rounded-lg bg-slate-200"></div>
            <div className="space-y-8">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-64 w-full rounded-2xl bg-slate-200"></div>
              ))}
            </div>
          </div>
        ) : history.length === 0 ? (
          /* Empty State */
          <div className="mt-16 flex flex-col items-center justify-center gap-6 rounded-2xl border border-slate-200 bg-white py-20 px-6 text-center shadow-sm">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#e8632a]/10">
              <SearchX className="h-10 w-10 text-[#e8632a]/40" />
            </div>
            <div className="space-y-3 max-w-md">
              <h2 className="text-2xl font-bold tracking-tight text-slate-950">Aucun parcours</h2>
              <p className="text-lg font-light text-slate-600">
                Vous n&apos;avez pas encore posé de questions. C&apos;est le moment d&apos;apprendre !
              </p>
            </div>
            <Link href="/" className="mt-2 inline-flex rounded-full bg-[#e8632a] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 transition">
              Poser une question
            </Link>
          </div>
        ) : (
          /* Timeline */
          <div className="mt-12 flex flex-col gap-12 animate-in fade-in relative before:absolute before:inset-0 before:ml-[1.125rem] before:-translate-x-px before:h-full before:w-px before:bg-slate-200">
            {history.map((entry) => (
              <div key={entry.id} className="relative flex flex-col gap-4 group">
                {/* Timeline dot */}
                <div className="flex items-center justify-center w-[2.25rem] h-[2.25rem] rounded-full border-4 border-[#f9f6f2] bg-white text-[#e8632a] shrink-0 z-10 shadow-sm group-hover:bg-[#e8632a]/10 transition-colors">
                  <BookOpen className="w-4 h-4" />
                </div>

                {/* Content */}
                <div className="flex-1 pl-4">
                  {/* Date */}
                  <div className="mb-3 text-sm font-medium text-slate-500">
                    {formatDate(entry.createdAt)}
                  </div>

                  {/* Command Card */}
                  <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm hover:-translate-y-1 hover:shadow-lg transition-all duration-200">
                    <div className="space-y-4">
                      <div>
                        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Question</p>
                        <p className="mt-2 text-slate-900 font-medium">{entry.query || entry.command}</p>
                      </div>

                      <CommandResultCard
                        command={entry.command}
                        copied={copied}
                        shared={false}
                        isFavorited={favoriteKeys.includes(keyFor(entry))}
                        onCopy={() => copyCommand(entry.command)}
                        onToggleFavorite={(e) => toggleFavorite(entry, e)}
                        onShare={() => {} }
                        showShare={false}
                      />

                      {entry.explanation && (
                        <div className="rounded-[1.5rem] bg-blue-50 p-4 border border-blue-100">
                          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-900 mb-2">Explication</p>
                          <p className="text-sm text-blue-900 leading-relaxed">{entry.explanation}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { Search } from "lucide-react";

type Props = {
  query: string;
  setQuery: (value: string) => void;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
};

export default function SearchForm({ query, setQuery, loading, onSubmit }: Props) {
  return (
    <form onSubmit={onSubmit} className="w-full">
      <div className="flex flex-col gap-3 rounded-[2rem] border border-slate-300 bg-white px-3 py-3.5 shadow-sm sm:flex-row sm:flex-row-reverse sm:items-center">
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="inline-flex items-center justify-center rounded-full bg-[#e8632a] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Trouver la commande
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 text-slate-500">
            <Search className="h-5 w-5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
              placeholder="Ex: Extraire un tar.gz"
              className="w-full min-w-0 bg-transparent text-slate-950 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-200 focus:shadow-inner"
            />
          </div>
        </div>
      </div>
    </form>
  );
}

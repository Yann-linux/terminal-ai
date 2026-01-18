'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { DangerLevel } from './SummaryBlock';

type ResultItem = {
  id: string;
  query: string;
  command: string;
  reasoning: string;
  explanation: string;
  example?: string;
  isEasterEgg?: boolean;
};

type Props = {
  isOpen: boolean;
  onToggleOpen: () => void;
  onNewSearch: () => void;
  onSurprise: () => void;
  loading: boolean;
  history: ResultItem[];
  favorites: ResultItem[];
  onSelect: (item: ResultItem) => void;
  onDeleteHistoryItem: (id: string, e: React.MouseEvent) => void;
  onClearHistory: () => void;
  getDangerLevel: (command: string) => DangerLevel;
};

const badgeFor = (level: DangerLevel) => {
  if (level === 'danger') return { label: 'Danger', cls: 'bg-slate-800 text-white border-slate-900' };
  if (level === 'warning') return { label: 'Attention', cls: 'bg-amber-50 text-amber-900 border-amber-200' };
  return { label: 'OK', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' };
};

export default function HistorySidebar({
  isOpen,
  onToggleOpen,
  onNewSearch,
  onSurprise,
  loading,
  history,
  favorites,
  onSelect,
  onDeleteHistoryItem,
  onClearHistory,
  getDangerLevel,
}: Props) {
  const isFavorited = React.useCallback(
    (item: { id: string; command: string; query: string }) =>
      favorites.some(
        (f) =>
          f.id === item.id ||
          ((f.command || f.query) && (f.command || f.query) === (item.command || item.query))
      ),
    [favorites]
  );

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.aside
          key="sidebar"
          initial={{ x: -24, opacity: 0 }}
          animate={{ x: 0, opacity: 1, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ x: -16, opacity: 0, transition: { duration: 0.2, ease: [0.4, 0, 0.2, 1] } }}
          className="w-80 bg-white border-r border-slate-200 p-5 hidden lg:flex flex-col"
        >
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-black tracking-tight text-slate-900">Terminal<span className="text-blue-600">AI</span></h1>
            <button onClick={onToggleOpen} className="p-2 hover:bg-slate-100 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200" title="Replier l'historique">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 mb-5">
            <button
              onClick={onNewSearch}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
            >
              <span className="text-blue-600 font-bold">+</span>
              Nouvelle recherche
            </button>
            <button
              onClick={onSurprise}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
            >
              Surprendre
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-1">Favoris</h3>
            <div className="space-y-2 max-h-[22vh] overflow-y-auto custom-scrollbar">
              {favorites.length === 0 && <p className="text-[10px] text-slate-400 px-1">Aucun favori...</p>}
             {favorites.map((fav) => (
              <motion.div
                key={`fav-${fav.id}`}
                onClick={() => onSelect(fav)}
                layout
              >
                <motion.div
                  initial={false}
                  className="px-3 py-2 bg-blue-50/60 border border-blue-100 rounded-xl cursor-pointer group transition-colors hover:bg-blue-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="text-[13px] font-mono text-slate-700 group-hover:text-blue-700 transition-colors truncate block">
                      {fav.command || fav.query}
                    </code>
                    <span className="text-blue-600 text-xs">★</span>
                  </div>
                </motion.div>
              </motion.div>
              ))}
            </div>
          </div>

          <div className="space-y-2 mt-5 flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Historique</h3>
              <button
                onClick={onClearHistory}
                className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-700 transition-colors"
                title="Vider l'historique"
              >
                Vider
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
              {history.map((hist) => {
                const badge = badgeFor(getDangerLevel(hist.command || ''));
                const fav = isFavorited({ id: hist.id, command: hist.command || '', query: hist.query || '' });
                return (
                  <motion.div
                    key={hist.id}
                    onClick={() => onSelect(hist)}
                    layout
                    initial={false}
                    animate={
                      fav
                        ? {
                            backgroundColor: 'rgba(239,246,255,0.7)',
                            borderColor: 'rgb(191 219 254)',
                          }
                        : {
                            backgroundColor: 'rgba(255,255,255,1)',
                            borderColor: 'rgb(226 232 240)',
                          }
                    }
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="px-3 py-2 border rounded-xl cursor-pointer group transition-colors hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-[13px] font-mono text-slate-700 group-hover:text-blue-700 transition-colors truncate block">
                        {hist.command || hist.query}
                      </code>
                      <div className="flex items-center gap-2 shrink-0">
                        {fav && <span className="text-blue-600 text-xs" title="Favori">★</span>}
                        <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-[0.14em] ${badge.cls}`}>{badge.label}</span>
                        <button
                          onClick={(e) => onDeleteHistoryItem(hist.id, e)}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Supprimer"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 6L6 18" />
                            <path d="M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

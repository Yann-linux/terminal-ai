'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

type Props = {
  command: string;
  copied: boolean;
  shared: boolean;
  isFavorited: boolean;
  onCopy: () => void;
  onToggleFavorite: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onShare: () => void;
  showFavorite?: boolean;
  showShare?: boolean;
};

export default function CommandResultCard({
  command,
  copied,
  shared,
  isFavorited,
  onCopy,
  onToggleFavorite,
  onShare,
  showFavorite = true,
  showShare = true,
}: Props) {
  return (
    <section className="relative w-full py-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden max-w-5xl mx-auto relative">
        <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Commande</span>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <motion.button
              onClick={onCopy}
              className={`px-3 py-2 rounded-xl border transition-colors flex items-center gap-2 text-xs font-semibold ${
                copied
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200`}
              title={copied ? 'Copié' : 'Copier'}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
            >
              <AnimatePresence initial={false} mode="wait">
                {copied ? (
                  <motion.span
                    key="copy-ok"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.16 } }}
                    exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                    className="inline-flex items-center gap-2"
                  >
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px]">✓</span>
                    Copié
                  </motion.span>
                ) : (
                  <motion.span
                    key="copy"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.16 } }}
                    exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                    className="inline-flex items-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    Copier
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>

            {showFavorite !== false && (
              <motion.button
                onClick={onToggleFavorite}
                className={`px-3 py-2 rounded-xl border transition-colors flex items-center gap-2 text-xs font-semibold ${
                  isFavorited
                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200`}
                title={isFavorited ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                animate={
                  isFavorited
                    ? { boxShadow: '0 0 0 4px rgba(59,130,246,0.10)' }
                    : { boxShadow: '0 0 0 0px rgba(0,0,0,0)' }
                }
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <motion.span
                  key={isFavorited ? 'fav-on' : 'fav-off'}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1, transition: { duration: 0.18 } }}
                  className="text-base leading-none"
                  style={{
                    color: isFavorited ? 'rgb(37 99 235)' : 'currentColor',
                    textShadow: isFavorited ? '0 0 10px rgba(59,130,246,0.25)' : 'none',
                  }}
                >
                  {isFavorited ? '★' : '☆'}
                </motion.span>
                <span className="hidden sm:inline">Favori</span>
              </motion.button>
            )}

            {showShare !== false && (
              <motion.button
                onClick={onShare}
                className={`px-3 py-2 rounded-xl border transition-colors flex items-center gap-2 text-xs font-semibold ${
                  shared
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200`}
                title={shared ? 'Lien copié' : 'Partager'}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
              >
                <AnimatePresence initial={false} mode="wait">
                  {shared ? (
                    <motion.span
                      key="share-ok"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.16 } }}
                      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                      className="inline-flex items-center gap-2"
                    >
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 text-white text-[10px]">✓</span>
                      Lien copié
                    </motion.span>
                  ) : (
                    <motion.span
                      key="share"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.16 } }}
                      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                      className="inline-flex items-center gap-2"
                    >
                      <svg
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                        <polyline points="16 6 12 2 8 6" />
                        <line x1="12" y1="2" x2="12" y2="15" />
                      </svg>
                      Partager
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            )}
          </div>
        </div>

        <div className="p-6 md:p-7">
          <code className="text-xl md:text-2xl font-mono block leading-relaxed tracking-tight whitespace-pre-wrap text-slate-900">
            {command}
          </code>
          <div className="mt-2 text-sm text-slate-600">
            Copie la commande et colle-la dans ton terminal.
          </div>
          <div className="mt-4 text-[11px] text-slate-500 min-h-[1.25rem]">
            <AnimatePresence initial={false}>
              {copied && (
                <motion.span
                  key="copied"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.22 } }}
                  exit={{ opacity: 0, y: -4, transition: { duration: 0.18 } }}
                >
                  Copié dans le presse-papier
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

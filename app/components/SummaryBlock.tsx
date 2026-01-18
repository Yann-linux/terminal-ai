'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export type DangerLevel = 'safe' | 'warning' | 'danger';

type Props = {
  summary: string;
  dangerLevel: DangerLevel;
  dangerText?: string;
  onOpenDetailed: () => void;
};

const badgeFor = (level: DangerLevel) => {
  if (level === 'danger') return { icon: '⚠', label: 'Danger', cls: 'bg-rose-50 text-rose-900 border-rose-200' };
  if (level === 'warning') return { icon: '!', label: 'Attention', cls: 'bg-amber-50 text-amber-900 border-amber-200' };
  return { icon: '✓', label: 'OK', cls: 'bg-slate-50 text-slate-700 border-slate-200' };
};

export default function SummaryBlock({
  summary,
  dangerLevel,
  dangerText,
  onOpenDetailed,
}: Props) {
  const badge = badgeFor(dangerLevel);

  const dangerHalo =
    dangerLevel === 'danger'
      ? {
          boxShadow: [
            '0 0 0 rgba(0,0,0,0)',
            '0 0 0 6px rgba(244,63,94,0.10)',
            '0 0 0 rgba(0,0,0,0)',
          ],
        }
      : undefined;

  return (
    <div className="max-w-5xl mx-auto space-y-3">
      <motion.div
        className="bg-blue-50/50 border border-blue-100 rounded-xl p-6"
        animate={dangerLevel === 'danger' ? dangerHalo : undefined}
        transition={dangerLevel === 'danger' ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-slate-900">Résumé</h3>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold uppercase tracking-[0.14em] ${badge.cls}`}
          >
            <span aria-hidden>{badge.icon}</span>
            <span>{badge.label}</span>
          </span>
        </div>

        <div
          className="mt-4 text-sm text-slate-700 leading-relaxed"
          style={{
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {summary}
        </div>

        <AnimatePresence initial={false}>
          {(dangerLevel === 'warning' || dangerLevel === 'danger') && (
            <motion.div
              key={`danger-${dangerLevel}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.22, 1, 0.36, 1] } }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.2, ease: [0.4, 0, 0.2, 1] } }}
              className={`mt-4 rounded-xl border p-4 text-sm text-slate-800 ${
                dangerLevel === 'danger'
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              <div className="font-semibold">
                {dangerLevel === 'danger' ? 'À vérifier avant exécution' : 'À relire rapidement'}
              </div>
              <div className="mt-1 text-slate-700">
                {dangerText || "Cette commande peut avoir un impact important. Prenez 5 secondes pour relire."}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4">
          <button
            onClick={onOpenDetailed}
            className="text-sm font-medium text-blue-700 hover:text-blue-800 transition-colors"
          >
            Voir l&apos;explication détaillée
          </button>
        </div>
      </motion.div>
    </div>
  );
}

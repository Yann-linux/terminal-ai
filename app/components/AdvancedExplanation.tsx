'use client';

import React from 'react';

import type { DangerLevel } from './SummaryBlock';

type Props = {
  command: string;
  glossary: Record<string, string>;
  explanation?: string;
  example?: string;
  risk?: {
    level: DangerLevel;
    reasons: string[];
    saferAlternative?: string;
  };
  focusedWordIndex?: number | null;
};

const normalizeToken = (token: string) => token.replace(/[.,`']/g, '').toLowerCase();

const riskBadgeFor = (level: DangerLevel) => {
  if (level === 'danger') return { label: 'Danger', cls: 'bg-slate-800 text-white border-slate-900' };
  if (level === 'warning') return { label: 'Attention', cls: 'bg-amber-50 text-amber-900 border-amber-200' };
  return { label: 'OK', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' };
};

export default function AdvancedExplanation({ command, glossary, explanation, example, risk, focusedWordIndex }: Props) {
  const tokens = command.split(/\s+/).filter(Boolean);

  const options = tokens.filter((t) => t.startsWith('--'));
  const flags = tokens.filter((t) => t.startsWith('-') && !t.startsWith('--') && t.length > 1);
  const args = tokens.filter((t) => !t.startsWith('-'));

  const uniq = (arr: string[]) => Array.from(new Set(arr));

  return (
    <div className="advanced-mode mt-4 p-6 bg-white text-slate-900 rounded-xl overflow-hidden border border-slate-200 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="space-y-5">
        {(explanation || example || risk) && (
          <div className="bg-blue-50/40 border border-blue-100 rounded-xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Explication détaillée</div>
              {risk && (
                <span
                  className={`px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-[0.14em] ${riskBadgeFor(risk.level).cls}`}
                >
                  {riskBadgeFor(risk.level).label}
                </span>
              )}
            </div>

            {explanation && <p className="mt-3 text-sm text-slate-700 leading-relaxed">{explanation}</p>}

            {example && (
              <div className="mt-3 text-sm text-slate-700">
                <span className="text-slate-500">Exemple :</span>{' '}
                <code className="font-mono">{example}</code>
              </div>
            )}

            {risk && (risk.reasons.length > 0 || risk.saferAlternative) && (
              <div className="mt-3 text-sm text-slate-700">
                {risk.reasons.length > 0 && (
                  <div>
                    <span className="text-slate-500">À surveiller :</span>{' '}
                    {risk.reasons.join(' · ')}
                  </div>
                )}
                {risk.saferAlternative && (
                  <div className="mt-2">
                    <span className="text-slate-500">Alternative plus sûre :</span>{' '}
                    <code className="font-mono">{risk.saferAlternative}</code>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-50/30 border border-blue-100 rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Options</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {uniq(options).length === 0 ? (
                <div className="text-sm text-slate-600">Aucune option.</div>
              ) : (
                uniq(options).map((o) => (
                  <span key={o} className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-sm font-mono text-slate-700">
                    {o}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="bg-blue-50/30 border border-blue-100 rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Flags</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {uniq(flags).length === 0 ? (
                <div className="text-sm text-slate-600">Aucun flag.</div>
              ) : (
                uniq(flags).map((f) => (
                  <span key={f} className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-sm font-mono text-slate-700">
                    {f}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="bg-blue-50/30 border border-blue-100 rounded-xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Arguments</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {uniq(args).length === 0 ? (
                <div className="text-sm text-slate-600">Aucun argument.</div>
              ) : (
                uniq(args).map((a) => (
                  <span key={a} className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-sm font-mono text-slate-700">
                    {a}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500 mb-3">Définitions</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tokens.map((word, idx) => {
              const clean = normalizeToken(word);
              const def = glossary[clean];
              const isFocused = typeof focusedWordIndex === 'number' && focusedWordIndex === idx;
              return (
                <div
                  key={idx}
                  className={`p-4 bg-white rounded-lg border transition-colors ${
                    isFocused ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <code className={`font-bold ${isFocused ? 'text-blue-800' : 'text-blue-700'}`}>{word}</code>
                    {def && <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Défini</span>}
                  </div>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed">{def || 'Pas de définition disponible'}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

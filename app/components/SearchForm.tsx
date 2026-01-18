'use client';

import React from 'react';
import { motion } from 'framer-motion';

type Props = {
  query: string;
  setQuery: (value: string) => void;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
};

export default function SearchForm({ query, setQuery, loading, onSubmit }: Props) {
  const [isFocused, setIsFocused] = React.useState(false);
  const isActive = isFocused || query.trim().length > 0;

  return (
    <section className="w-full max-w-2xl mx-auto">
      <form onSubmit={onSubmit} className="relative group">
        <motion.div
          className="relative flex items-center rounded-full border px-2 py-1.5 shadow-sm bg-white/70 backdrop-blur"
          animate={
            loading
              ? {
                  borderColor: 'rgb(226 232 240)',
                  boxShadow: '0 0 0 0px rgba(0,0,0,0)',
                }
              : isActive
                ? {
                    borderColor: 'rgb(147 197 253)',
                    boxShadow: '0 0 0 3px rgba(59,130,246,0.10)',
                  }
                : {
                    borderColor: 'rgb(226 232 240)',
                    boxShadow: '0 0 0 0px rgba(0,0,0,0)',
                  }
          }
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            disabled={loading}
            placeholder={loading ? "L'IA réfléchit..." : "Ex: Extraire un .tar.gz"}
            autoComplete="off"
            aria-label="Décrivez votre objectif"
            aria-busy={loading}
            className="flex-1 bg-transparent px-4 py-3 outline-none text-slate-900 placeholder:text-slate-400 disabled:opacity-50"
          />
          <motion.button
            type="submit"
            disabled={loading || !query.trim()}
            whileHover={loading ? undefined : { scale: 1.03 }}
            whileTap={loading ? undefined : { scale: 0.97 }}
            className={`h-11 w-11 rounded-full flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 disabled:opacity-30 ${
              loading
                ? 'bg-slate-900/80 text-white'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            ) : (
              '↑'
            )}
          </motion.button>
        </motion.div>
      </form>
    </section>
  );
}

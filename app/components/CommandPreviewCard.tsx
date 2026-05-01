'use client';

import React from 'react';

type Props = {
  title?: string;
  description?: string;
  category?: string;
  onClick?: () => void;
  isSkeleton?: boolean;
};

export default function CommandPreviewCard({
  title,
  description,
  category,
  onClick,
  isSkeleton = false,
}: Props) {
  if (isSkeleton) {
    return (
      <div className="bg-slate-50 rounded-[1.5rem] border border-slate-200 p-6 shadow-sm animate-pulse">
        <div className="h-6 bg-slate-200 rounded mb-3"></div>
        <div className="h-4 bg-slate-200 rounded mb-2"></div>
        <div className="h-4 bg-slate-200 rounded w-3/4 mb-4"></div>
        <div className="h-5 bg-slate-200 rounded w-1/2 mb-4"></div>
        <div className="h-8 bg-slate-200 rounded-full w-20"></div>
      </div>
    );
  }

  return (
    <div
      className="bg-slate-50 rounded-[1.5rem] border border-slate-200 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
      onClick={onClick}
    >
      <h3 className="text-lg font-semibold text-slate-950 mb-2">{title}</h3>
      <p className="text-sm text-slate-600 mb-3 line-clamp-2">{description}</p>
      <span className="inline-block bg-slate-100 text-slate-700 text-xs font-medium px-2 py-1 rounded-full mb-4">
        {category}
      </span>
      <button className="text-[#e8632a] hover:text-orange-600 text-sm font-medium transition-colors">
        Voir plus →
      </button>
    </div>
  );
}
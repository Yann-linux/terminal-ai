"use client";

import React, { useState } from "react";
import useValidateCommand from "../hooks/useValidateCommand";

type Props = {
  initialCommand?: string;
  onValid?: (xpValue: number, command: string) => void;
};

export default function ValidateCommand({ initialCommand = "", onValid }: Props) {
  const [input, setInput] = useState(initialCommand);
  const { validate, loading, xpValue, isValid, error } = useValidateCommand();
  const [message, setMessage] = useState<string | null>(null);

  const handleValidate = async () => {
    setMessage(null);
    const trimmed = input.trim();
    if (!trimmed) {
      setMessage("Entrez une commande à valider.");
      return;
    }

    const res = await validate(trimmed);

    if (res.success && typeof res.xpValue === "number") {
      setMessage(`Commande valide — XP: ${res.xpValue}`);
      onValid?.(res.xpValue, res.command ?? trimmed);
      return;
    }

    if (res.error) {
      setMessage(`Erreur: ${res.error}`);
      return;
    }

    // not successful and no explicit error => invalid command
    setMessage("Commande non reconnue.");
  };

  return (
    <div className="max-w-xl mx-auto">
      <label className="block text-sm font-medium text-slate-700">Commande</label>
      <div className="mt-2 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="ex: ls -la"
          className="flex-1 rounded-md border px-3 py-2"
        />
        <button
          onClick={handleValidate}
          disabled={loading}
          className="px-4 py-2 rounded-md bg-blue-600 text-white disabled:opacity-60"
        >
          {loading ? "Vérification…" : "Valider"}
        </button>
      </div>

      <div className="mt-3 text-sm text-slate-700">
        {message && <div>{message}</div>}
        {!message && error && <div className="text-red-600">{error}</div>}
        {!message && isValid === true && xpValue != null && (
          <div className="text-emerald-700">XP gagnée: {xpValue}</div>
        )}
        {!message && isValid === false && !error && <div className="text-slate-600">Commande non reconnue.</div>}
      </div>
    </div>
  );
}

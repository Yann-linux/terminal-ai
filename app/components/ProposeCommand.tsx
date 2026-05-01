"use client";

import React, { useState } from "react";

type Props = {
  onSuccess?: (message: string, command?: string) => void;
  onError?: (error: string) => void;
  isOpen?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
};

export default function ProposeCommand({ onSuccess, onError, isOpen: controlledOpen, onOpen, onClose }: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen ?? internalOpen;
  const [command, setCommand] = useState("");
  const [description, setDescription] = useState("");
  const [suggestedXp, setSuggestedXp] = useState(5);
  const [suggestedCategory, setSuggestedCategory] = useState("");
  const [suggestedDifficulty, setSuggestedDifficulty] = useState(1);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageType, setMessageType] = useState<"success" | "error" | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch("/api/commands/propose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command: command.trim(),
          description: description.trim() || null,
          suggested_xp_value: suggestedXp,
          suggested_category: suggestedCategory || null,
          suggested_difficulty: suggestedDifficulty,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errorMsg = data.error || "Erreur lors de la proposition";
        setMessage(errorMsg);
        setMessageType("error");
        onError?.(errorMsg);
      } else {
        const status = data.status;
        if (status === "success") {
          const msg = "✅ Commande proposée avec succès ! Merci pour votre contribution.";
          setMessage(msg);
          setMessageType("success");
          onSuccess?.(msg, command.trim());
          setCommand("");
          setDescription("");
          setSuggestedXp(5);
          setSuggestedCategory("");
          setSuggestedDifficulty(1);
          setTimeout(() => closeProposal(), 2000);
        } else if (status === "exists") {
          const msg = "❌ Cette commande existe déjà dans le catalogue.";
          setMessage(msg);
          setMessageType("error");
          onError?.(msg);
        } else if (status === "already_proposed") {
          const msg = "❌ Une proposition pour cette commande existe déjà.";
          setMessage(msg);
          setMessageType("error");
          onError?.(msg);
        }
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Erreur réseau";
      setMessage(errorMsg);
      setMessageType("error");
      onError?.(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const openProposal = () => {
    if (controlledOpen === undefined) setInternalOpen(true);
    onOpen?.();
  };

  const closeProposal = () => {
    if (controlledOpen === undefined) setInternalOpen(false);
    onClose?.();
  };

  if (!isOpen) {
    if (controlledOpen !== undefined) {
      return null;
    }
    return (
      <button
        onClick={openProposal}
        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white transition-colors"
      >
        <span>+</span>
        <span>Proposer une commande</span>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-slate-900">Proposer une commande</h2>
          <button
            onClick={closeProposal}
            className="text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Commande */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Commande <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="ex: git commit -m"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              required
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Expliquez ce que fait cette commande..."
              rows={3}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* XP Suggéré */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              XP Suggéré
            </label>
            <input
              type="number"
              min="1"
              max="200"
              value={suggestedXp}
              onChange={(e) => setSuggestedXp(parseInt(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* Catégorie */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Catégorie
            </label>
            <select
              value={suggestedCategory}
              onChange={(e) => setSuggestedCategory(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="">-- Sélectionnez --</option>
              <option value="file">Fichiers & Répertoires</option>
              <option value="search">Recherche & Filtrage</option>
              <option value="git">Git & Versioning</option>
              <option value="system">Système & Admin</option>
              <option value="network">Réseau</option>
              <option value="dev">Développement</option>
              <option value="danger">⚠️ Dangereux</option>
              <option value="other">Autre</option>
            </select>
          </div>

          {/* Difficulté */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Difficulté (1-10)
            </label>
            <input
              type="number"
              min="1"
              max="10"
              value={suggestedDifficulty}
              onChange={(e) => setSuggestedDifficulty(parseInt(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* Messages */}
          {message && (
            <div
              className={`p-3 rounded-lg text-sm ${
                messageType === "success"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {message}
            </div>
          )}

          {/* Boutons */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={closeProposal}
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading || !command.trim()}
              className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Envoi…" : "Proposer"}
            </button>
          </div>
        </form>

        <p className="text-xs text-slate-500 mt-4 text-center">
          Les propositions seront examinées par nos modérateurs avant d&apos;être ajoutées au catalogue.
        </p>
      </div>
    </div>
  );
}

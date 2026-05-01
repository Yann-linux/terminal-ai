"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../lib/supabase";

type ProposalStatus = "pending" | "approved" | "rejected" | "all";

interface CommandProposal {
  id: string;
  command: string;
  description: string;
  suggested_xp_value: number;
  suggested_category: string;
  suggested_difficulty: number;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  user_id: string;
}

export default function AdminProposalsPage() {
  const [proposals, setProposals] = useState<CommandProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ProposalStatus>("pending");
  const [processedId, setProcessedId] = useState<string | null>(null);
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const loadProposals = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase.from("command_proposals").select("*");

      if (filter !== "all") {
        query = query.eq("status", filter);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) {
        console.error("Erreur lors du chargement des propositions:", error);
      } else {
        setProposals(data || []);
      }
    } catch (err) {
      console.error("Erreur:", err);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setIsAuthenticated(true);
        loadProposals();
      } else {
        setIsAuthenticated(false);
      }
    };
    checkAuth();
  }, [loadProposals]);

  const handleApprove = async (proposalId: string) => {
    try {
      const response = await fetch("/api/commands/proposals/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId }),
      });

      if (response.ok) {
        setProcessedId(proposalId);
        setTimeout(() => {
          setProcessedId(null);
          loadProposals();
        }, 1000);
      } else {
        alert("Erreur lors de l'approbation");
      }
    } catch (err) {
      alert("Erreur: " + (err instanceof Error ? err.message : "unknown"));
    }
  };

  const handleReject = async (proposalId: string) => {
    const notes = rejectNotes[proposalId] || "";
    try {
      const response = await fetch("/api/commands/proposals/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId, notes }),
      });

      if (response.ok) {
        setProcessedId(proposalId);
        setTimeout(() => {
          setProcessedId(null);
          loadProposals();
        }, 1000);
      } else {
        alert("Erreur lors du rejet");
      }
    } catch (err) {
      alert("Erreur: " + (err instanceof Error ? err.message : "unknown"));
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Accès Refusé</h1>
          <p className="text-slate-600">Vous devez être authentifié pour accéder à cette page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">🔧 Panel Administrateur</h1>
          <p className="text-slate-600">Gestion des propositions de commandes</p>
        </div>

        {/* Filters */}
        <div className="mb-6 flex gap-2 flex-wrap">
          {(["pending", "approved", "rejected", "all"] as ProposalStatus[]).map((status) => (
            <button
              key={status}
              onClick={() => {
                setFilter(status);
                setProposals([]);
                // Re-load with new filter
                const reloadProposals = async () => {
                  setLoading(true);
                  try {
                    let query = supabase.from("command_proposals").select("*");
                    if (status !== "all") {
                      query = query.eq("status", status);
                    }
                    const { data, error } = await query.order("created_at", {
                      ascending: false,
                    });
                    if (!error && data) {
                      setProposals(data);
                    }
                  } finally {
                    setLoading(false);
                  }
                };
                reloadProposals();
              }}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                filter === status
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
              }`}
            >
              {status === "pending" && `⏳ En attente (${proposals.filter((p) => p.status === "pending").length})`}
              {status === "approved" && `✅ Approuvées (${proposals.filter((p) => p.status === "approved").length})`}
              {status === "rejected" && `❌ Rejetées (${proposals.filter((p) => p.status === "rejected").length})`}
              {status === "all" && "Toutes"}
            </button>
          ))}
        </div>

        {/* Loading */}
        {loading && (
          <div className="text-center py-8">
            <p className="text-slate-600">Chargement...</p>
          </div>
        )}

        {/* Proposals List */}
        {!loading && proposals.length === 0 && (
          <div className="bg-white rounded-lg p-8 text-center">
            <p className="text-slate-600">Aucune proposition trouvée.</p>
          </div>
        )}

        {!loading && proposals.length > 0 && (
          <div className="space-y-4">
            {proposals.map((proposal) => (
              <div
                key={proposal.id}
                className={`bg-white rounded-lg p-6 border-l-4 transition-all ${
                  processedId === proposal.id ? "opacity-50" : ""
                } ${
                  proposal.status === "pending"
                    ? "border-yellow-400"
                    : proposal.status === "approved"
                      ? "border-green-400"
                      : "border-red-400"
                }`}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 font-mono bg-slate-100 px-3 py-1 rounded inline-block">
                      {proposal.command}
                    </h3>
                    <p className="text-sm text-slate-500 mt-2">
                      Proposée le {new Date(proposal.created_at).toLocaleDateString("fr-FR")}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-medium ${
                      proposal.status === "pending"
                        ? "bg-yellow-100 text-yellow-700"
                        : proposal.status === "approved"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                    }`}
                  >
                    {proposal.status === "pending" && "⏳ En attente"}
                    {proposal.status === "approved" && "✅ Approuvée"}
                    {proposal.status === "rejected" && "❌ Rejetée"}
                  </span>
                </div>

                {proposal.description && (
                  <p className="text-slate-700 mb-4">{proposal.description}</p>
                )}

                <div className="grid grid-cols-3 gap-4 bg-slate-50 p-3 rounded mb-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase">XP</p>
                    <p className="font-bold text-slate-900">{proposal.suggested_xp_value}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 uppercase">Catégorie</p>
                    <p className="font-bold text-slate-900">{proposal.suggested_category || "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 uppercase">Difficulté</p>
                    <p className="font-bold text-slate-900">{proposal.suggested_difficulty}/10</p>
                  </div>
                </div>

                {/* Actions for pending proposals */}
                {proposal.status === "pending" && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-slate-500 font-medium mb-1">
                        Notes de rejet (optionnel)
                      </label>
                      <textarea
                        placeholder="Expliquez pourquoi cette commande est rejetée..."
                        value={rejectNotes[proposal.id] || ""}
                        onChange={(e) =>
                          setRejectNotes({ ...rejectNotes, [proposal.id]: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                        rows={2}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleApprove(proposal.id)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        ✅ Approuver
                      </button>
                      <button
                        onClick={() => handleReject(proposal.id)}
                        className="flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        ❌ Rejeter
                      </button>
                    </div>
                  </div>
                )}

                {/* Info for processed proposals */}
                {proposal.status !== "pending" && (
                  <div className="text-sm text-slate-600 bg-slate-50 p-3 rounded">
                    <p className="font-medium">Statut: {proposal.status}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Loader2, Search, Sparkles } from "lucide-react";
import SearchForm from "./components/SearchForm";
import CommandResultCard from "./components/CommandResultCard";
import SummaryBlock, { type DangerLevel } from "./components/SummaryBlock";
import AdvancedExplanation from "./components/AdvancedExplanation";
import CommandPreviewCard from "./components/CommandPreviewCard";
import { supabase } from "../lib/supabase";
import type { User } from "@supabase/supabase-js";

type ResultItem = {
  id: string;
  query: string;
  command: string;
  reasoning: string;
  explanation: string;
  example?: string;
  createdAt?: string;
};

const LINUX_GLOSSARY: Record<string, string> = {
  sudo: "Privilèges Administrateur (SuperUser Do)",
  apt: "Gestionnaire de paquets Debian/Ubuntu",
  install: "Installe de nouveaux logiciels",
  update: "Met à jour la liste des paquets",
  rm: "Supprimer (Attention !)",
  "-rf": "Récursif et Forcé (Danger)",
  ls: "Lister les fichiers",
  grep: "Rechercher un texte spécifique",
  chmod: "Modifier les permissions",
  tar: "Archivage de fichiers",
  "-x": "Extraire",
  "-v": "Mode détaillé (Verbose)",
  "-z": "Compression gzip",
  "-f": "Fichier spécifié",
  cd: "Changer le répertoire courant",
  mkdir: "Créer un nouveau dossier",
  rmdir: "Supprimer un dossier vide",
  touch: "Créer un fichier vide ou mettre à jour sa date",
  cp: "Copier des fichiers/répertoires",
  mv: "Déplacer/renommer des fichiers",
  cat: "Afficher le contenu du fichier",
  less: "Navigation dans un fichier page par page",
  head: "Voir les premières lignes d'un fichier",
  tail: "Voir les dernières lignes d'un fichier",
  find: "Trouver des fichiers dans l'arborescence",
  echo: "Afficher du texte",
  chown: "Changer le propriétaire d'un fichier",
  ps: "Lister les processus en cours",
  top: "Montrer l'utilisation du système en temps réel",
  df: "Afficher l'espace disque disponible",
  du: "Afficher l'occupation d'espace disque",
  man: "Afficher le manuel d'une commande",
  history: "Afficher l'historique des commandes",
  ssh: "Se connecter à distance sur un autre hôte",
};

function parseAiResponse(text: string) {
  const command = text.match(/COMMAND:\s*([\s\S]*?)(?=\nREASONING:|$)/i)?.[1]?.trim() || "";
  const reasoning = text.match(/REASONING:\s*([\s\S]*?)(?=\nEXPLANATION:|$)/i)?.[1]?.trim() || "";
  const explanation = text.match(/EXPLANATION:\s*([\s\S]*?)(?=\nGLOSSARY:|$)/i)?.[1]?.trim() || "";
  const glossaryMatch = text.match(/GLOSSARY:\s*({[\s\S]*})\s*$/i);
  let glossary: Record<string, string> = { ...LINUX_GLOSSARY };

  if (glossaryMatch) {
    try {
      glossary = { ...glossary, ...JSON.parse(glossaryMatch[1]) };
    } catch {
      // ignore invalid glossary JSON
    }
  }

  return { command, reasoning, explanation, glossary };
}

function getCommandRisk(cmd: string) {
  const lower = cmd.toLowerCase();
  const tokens = lower.split(/\s+/).filter(Boolean);
  const has = (value: string) => tokens.includes(value);
  const matches = (re: RegExp) => re.test(lower);

  const isDanger =
    (matches(/\brm\b/) && matches(/\s-rf\b/)) ||
    matches(/\bmkfs(\.|\b)/) ||
    matches(/\bdd\b/) ||
    matches(/\btruncate\b/) ||
    matches(/\b(>\s*\/|\|\s*tee\s*\/)/);

  const isWarning =
    (!isDanger && has("sudo")) ||
    matches(/\bshutdown\b/) ||
    matches(/\breboot\b/) ||
    matches(/\bchown\b/) ||
    matches(/\bchmod\b/) ||
    (matches(/\brm\b/) && (matches(/\s-r\b/) || matches(/\s-f\b/)));

  const reasons: string[] = [];
  if (has("sudo")) reasons.push("Nécessite des privilèges administrateur");
  if (matches(/\brm\b/) && matches(/\s-rf\b/)) reasons.push("Peut supprimer des fichiers de façon récursive");
  if (matches(/\bmkfs(\.|\b)/) || matches(/\bdd\b/)) reasons.push("Peut modifier/effacer un disque");
  if (matches(/\bchmod\b/) || matches(/\bchown\b/)) reasons.push("Peut modifier les permissions/propriétaires");
  if (matches(/\bshutdown\b/) || matches(/\breboot\b/)) reasons.push("Impacte la session (arrêt/redémarrage)");

  let saferAlternative: string | undefined;
  if (matches(/\brm\b/) && matches(/\s-rf\b/)) saferAlternative = lower.replace(/\s-rf\b/g, " -i");

  return {
    level: (isDanger ? "danger" : isWarning ? "warning" : "safe") as DangerLevel,
    reasons,
    saferAlternative,
  };
}

function buildSummary(item: ResultItem) {
  const cmd = (item.command || "").trim();
  const risk = getCommandRisk(cmd);
  const goal = (item.query || "").trim();
  const cleanedGoal = goal.replace(/[.。!！?？]+$/g, "").trim();

  const s1 = cleanedGoal
    ? `Permet de ${cleanedGoal.toLowerCase()}.`
    : "Permet d'accomplir une action dans le terminal.";
  const s2 = cleanedGoal
    ? "On l'utilise le plus souvent quand on veut atteindre cet objectif rapidement."
    : "On l'utilise le plus souvent pour gagner du temps sur une action répétitive.";

  return { summary: `${s1} ${s2}`, risk };
}

function dangerTextFor(risk: { level: DangerLevel; reasons: string[] }) {
  if (risk.level === "danger") {
    return "Cette commande peut supprimer ou modifier des données de façon irréversible.";
  }
  if (risk.level === "warning") {
    return "Cette commande peut modifier ton système ou tes fichiers. Vérifie avant d'exécuter.";
  }
  return undefined;
}

export default function Page() {
  const [user, setUser] = useState<User | null>(null);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<ResultItem | null>(null);
  const [history, setHistory] = useState<ResultItem[]>([]);
  const [favorites, setFavorites] = useState<ResultItem[]>([]);
  const [glossary, setGlossary] = useState<Record<string, string>>(LINUX_GLOSSARY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [stats, setStats] = useState({ totalSearches: 0, totalCommands: 0 });
  const [previewsLoaded, setPreviewsLoaded] = useState(false);

  const exampleQuestions = [
    "Comment compresser un dossier ?",
    "Comment voir les processus qui consomment le plus de RAM ?",
    "Comment chercher un mot dans tous les fichiers d'un dossier ?",
    "Comment rendre un script exécutable ?",
  ];

  const previewCommands = [
    { title: 'ls', description: 'Lister les fichiers et dossiers dans le répertoire actuel.', category: 'Fichiers' },
    { title: 'cd', description: 'Changer de répertoire de travail.', category: 'Navigation' },
    { title: 'mkdir', description: 'Créer un nouveau dossier.', category: 'Fichiers' },
    { title: 'rm', description: 'Supprimer des fichiers ou dossiers.', category: 'Fichiers' },
    { title: 'cp', description: 'Copier des fichiers ou dossiers.', category: 'Fichiers' },
    { title: 'mv', description: 'Déplacer ou renommer des fichiers.', category: 'Fichiers' },
    { title: 'grep', description: 'Rechercher du texte dans des fichiers.', category: 'Recherche' },
    { title: 'chmod', description: 'Modifier les permissions des fichiers.', category: 'Permissions' },
    { title: 'ps', description: 'Afficher les processus en cours.', category: 'Système' },
    { title: 'top', description: 'Moniteur de processus en temps réel.', category: 'Système' },
    { title: 'df', description: 'Afficher l\'utilisation du disque.', category: 'Système' },
    { title: 'du', description: 'Afficher la taille des fichiers/dossiers.', category: 'Système' },
    { title: 'ssh', description: 'Se connecter à un serveur distant.', category: 'Réseau' },
    { title: 'wget', description: 'Télécharger des fichiers depuis le web.', category: 'Réseau' },
    { title: 'tar', description: 'Archiver ou extraire des fichiers.', category: 'Archivage' },
    { title: 'find', description: 'Rechercher des fichiers dans l\'arborescence.', category: 'Recherche' },
  ];

  useEffect(() => {
    const loadUserAndHistory = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);

      if (!user) {
        const savedHistory = localStorage.getItem("terminal-history");
        if (savedHistory) {
          setHistory(JSON.parse(savedHistory));
        }
      } else {
        const { data, error } = await supabase
          .from("command_history")
          .select("id,command,response,created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(50);

        if (!error && data) {
          setHistory(
            data.map((row: any) => ({
              id: row.id,
              query: row.command || "",
              command: row.command || "",
              reasoning: "",
              explanation: row.response || "",
              example: "",
              createdAt: row.created_at,
            }))
          );
        }
      }

      const savedFavorites = localStorage.getItem("terminal-favorites");
      if (savedFavorites) {
        setFavorites(JSON.parse(savedFavorites));
      }
    };

    loadUserAndHistory();
  }, []);

  useEffect(() => {
    localStorage.setItem("terminal-favorites", JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    const uniqueCommands = new Set(history.filter((item) => item.command.trim()).map((item) => item.command.trim()));
    setStats({ totalSearches: history.length, totalCommands: uniqueCommands.size });
  }, [history]);

  useEffect(() => {
    // Simulate loading previews
    setTimeout(() => setPreviewsLoaded(true), 1000);
  }, []);

  useEffect(() => {
    if (result) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [result]);

  const saveHistoryItem = async (item: ResultItem) => {
    const updatedHistory = [item, ...history.filter((entry) => entry.command !== item.command)].slice(0, 15);
    setHistory(updatedHistory);
    localStorage.setItem("terminal-history", JSON.stringify(updatedHistory));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!query.trim() || loading) return;

    setShowResults(true);
    setLoading(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;

      if (!token) {
        setError("Connectez-vous pour utiliser le moteur Linux.");
        return;
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query: query.trim() }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error || "Une erreur est survenue lors de la recherche.");
        return;
      }

      const text = await response.text();
      const parsed = parseAiResponse(text);
      const item: ResultItem = {
        id: `result-${Date.now()}`,
        query: query.trim(),
        command: parsed.command || "",
        reasoning: parsed.reasoning,
        explanation: parsed.explanation,
        example: "",
      };
      setResult(item);
      setGlossary(parsed.glossary);
      await saveHistoryItem(item);
      setIsAdvancedOpen(false);

      // Increment stats
      setStats(prev => ({ ...prev, totalSearches: prev.totalSearches + 1 }));
      if (parsed.command) {
        setStats(prev => ({ ...prev, totalCommands: prev.totalCommands + 1 }));
      }
    } catch (error) {
      console.error(error);
      setError("Impossible de contacter le service. Réessayez plus tard.");
    } finally {
      setLoading(false);
      setQuery("");
    }
  };

  const toggleFavorite = (item: ResultItem) => {
    const key = `${item.command}:${item.query}`;
    const exists = favorites.some((fav) => `${fav.command}:${fav.query}` === key);
    if (exists) {
      setFavorites(favorites.filter((fav) => `${fav.command}:${fav.query}` !== key));
      return;
    }
    setFavorites([{ ...item, id: item.id || `fav-${Date.now()}` }, ...favorites]);
  };

  const copyToClipboard = async (text: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareCommand = async (item: ResultItem) => {
    const payload = JSON.stringify({ q: item.query, c: item.command });
    const encoded = btoa(encodeURIComponent(payload));
    const shareUrl = `${window.location.origin}?share=${encoded}`;
    await navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  };

  const handleToggleFavorite = () => {
    if (result) {
      toggleFavorite(result);
    }
  };

  const handleBack = () => {
    setShowResults(false);
    setResult(null);
    setError("");
  };

  const sharedData = useMemo(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const shareData = params.get("share");
    if (!shareData) return null;
    try {
      return JSON.parse(decodeURIComponent(atob(shareData)));
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!sharedData) return;
    setResult({
      id: "shared",
      query: sharedData.q || "",
      command: sharedData.c || "",
      reasoning: "Commande partagée.",
      explanation: "Voici la commande partagée avec vous.",
      example: "",
    });
  }, [sharedData]);

  const summaryData = result ? buildSummary(result) : null;
  const isFavorited = result ? favorites.some((fav) => fav.command === result.command && fav.query === result.query) : false;

  return (
    <div className="min-h-screen bg-[#f9f6f2] text-slate-950">
      <div className="mx-auto max-w-6xl px-6 pb-16">
        {/* Hero Section */}
        <div className={`transition-all duration-300 ease-in-out ${showResults ? 'opacity-0 -translate-y-4 pointer-events-none' : 'opacity-100 translate-y-0'}`}>
          <section className="relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white px-6 py-16 shadow-sm hover:scale-[1.02] hover:shadow-lg transition-all duration-200" style={{ backgroundImage: 'radial-gradient(circle, rgba(0,0,0,0.02) 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
            <div className="flex flex-col items-center text-center gap-5">
              <div className="flex h-14 w-14 items-center justify-center rounded-[2rem] bg-[#e8632a]/15 text-[#e8632a] shadow-sm">
                <BookOpen className="h-6 w-6" strokeWidth={1.5} />
              </div>

              <div className="space-y-3">
                <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-950">
                  Apprenez Linux, <span className="text-[#e8632a]">simplement</span>.
                </h1>
                <p className="text-base md:text-lg text-slate-600 max-w-2xl font-light">
                  Décrivez ce que vous souhaitez accomplir en langage naturel, et découvrez la commande exacte accompagnée de son explication détaillée.
                </p>
              </div>
            </div>
          </section>

          {/* Search Section */}
          <div className="mt-10 space-y-6">
            <SearchForm query={query} setQuery={setQuery} loading={loading} onSubmit={handleSubmit} />

            {error && (
              <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 border border-red-200">
                {error}
              </div>
            )}

            {/* Example Questions */}
            {!result && !loading && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">
                <p className="mb-3 text-sm font-medium text-slate-600">Exemples pour commencer :</p>
                <div className="flex flex-wrap gap-2">
                  {exampleQuestions.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setQuery(q);
                        handleSubmit({ preventDefault: () => {} } as any);
                      }}
                      className="text-sm bg-slate-100 hover:bg-[#e8632a]/10 hover:text-[#e8632a] transition-all px-4 py-2 rounded-full border border-slate-200 text-slate-700 text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stats */}
            <div className="rounded-[1.75rem] bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 p-6 shadow-sm">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex-1">
                  <div className="rounded-[1.75rem] bg-[#ffe8d6] p-4 border-l-4 border-orange-500">
                    <p className="text-4xl font-black text-[#e8632a]">{stats.totalSearches}</p>
                    <p className="mt-1 text-sm text-slate-600">Explorations</p>
                  </div>
                </div>
                <div className="flex-1">
                  <div className="rounded-[1.75rem] bg-[#fff4eb] p-4 border-l-4 border-orange-500">
                    <p className="text-4xl font-black text-[#e8632a]">{stats.totalCommands}</p>
                    <p className="mt-1 text-sm text-slate-600">Commandes</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Command Previews */}
            <div className="mt-10">
              <h2 className="text-2xl font-bold text-slate-950 mb-6">Commandes populaires</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 min-h-[60vh]">
                {previewsLoaded
                  ? previewCommands.map((cmd, index) => (
                      <CommandPreviewCard
                        key={index}
                        title={cmd.title}
                        description={cmd.description}
                        category={cmd.category}
                        onClick={() => setQuery(`Comment utiliser ${cmd.title} ?`)}
                      />
                    ))
                  : Array.from({ length: 16 }).map((_, index) => (
                      <CommandPreviewCard key={index} isSkeleton />
                    ))
                }
              </div>
            </div>
          </div>
        </div>

        {/* Results Panel */}
        <div className={`transition-all duration-300 ease-in-out ${showResults ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
          <div className="bg-[#f9f6f2]">
            {/* AI Response Content */}
            {result && (
              <div className="space-y-8">
                <div className="rounded-[2.5rem] border border-slate-200 bg-white p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Résultat de la recherche</p>
                      <h2 className="mt-3 text-3xl font-bold text-slate-950">Commande générée</h2>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => copyToClipboard(result.command)}
                        className="rounded-full bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
                      >
                        Copier
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleFavorite}
                        className={`rounded-full px-4 py-3 text-sm font-semibold transition ${
                          isFavorited ? "bg-[#e8632a] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {isFavorited ? "Favori ajouté" : "Ajouter aux favoris"}
                      </button>
                    </div>
                  </div>

                  <div className="mt-8">
                    <CommandResultCard
                      command={result.command}
                      copied={copied}
                      shared={shareCopied}
                      isFavorited={isFavorited}
                      onCopy={() => copyToClipboard(result.command)}
                      onToggleFavorite={handleToggleFavorite}
                      onShare={() => shareCommand(result)}
                    />
                  </div>
                </div>

                {summaryData && (
                  <div className="rounded-[2.5rem] border border-slate-200 bg-white p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
                    <SummaryBlock
                      summary={summaryData.summary}
                      dangerLevel={summaryData.risk.level}
                      dangerText={dangerTextFor(summaryData.risk)}
                      onOpenDetailed={() => setIsAdvancedOpen((value) => !value)}
                    />
                  </div>
                )}

                {isAdvancedOpen && (
                  <div className="rounded-[2.5rem] border border-slate-200 bg-white p-5 shadow-sm hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200">
                    <AdvancedExplanation
                      command={result.command}
                      glossary={glossary}
                      explanation={result.explanation}
                      example={result.example}
                      risk={summaryData?.risk}
                    />
                  </div>
                )}
              </div>
            )}

            {loading && (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-[#e8632a]" />
                <span className="ml-3 text-slate-600">Génération de la commande...</span>
              </div>
            )}

            {error && !loading && (
              <div className="rounded-[2.5rem] border border-rose-200 bg-rose-50 p-5 text-center">
                <p className="text-rose-700">{error}</p>
              </div>
            )}

            {/* Compact Search Bar */}
            <div className="pt-6 pb-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={handleBack}
                  className="text-[#e8632a] hover:text-orange-600 transition-colors text-sm font-medium"
                >
                  ← Retour
                </button>
                <div className="flex-1 max-w-md">
                  <form onSubmit={handleSubmit} className="w-full">
                    <div className="flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-2 shadow-sm">
                      <Search className="h-4 w-4 text-slate-500" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        disabled={loading}
                        placeholder="Affiner votre recherche..."
                        className="w-full bg-transparent text-slate-950 placeholder:text-slate-400 focus:outline-none text-sm"
                      />
                      <button
                        type="submit"
                        disabled={loading || !query.trim()}
                        className="rounded-full bg-[#e8632a] px-3 py-1 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Chercher
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

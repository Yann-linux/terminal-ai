"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import { SearchX, Sparkles, Trophy, Award, Star, Crown, X } from "lucide-react";
import { supabase } from "../../lib/supabase";

type HistoryEntry = {
  id: string;
  command: string;
  explanation: string;
  createdAt: string;
};

type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

type Badge = {
  term: string;
  rarity: Rarity;
  definition: string;
  useCount: number;
  isDiscovered: boolean;
};

const termDefinitions: Record<string, string> = {
  sudo: "Exécute la commande avec les droits administrateur.",
  apt: "Gestionnaire de paquets Debian/Ubuntu.",
  install: "Installe un paquet.",
  update: "Met à jour la liste des paquets.",
  upgrade: "Met à jour les paquets installés.",
  rm: "Supprime un fichier ou un répertoire.",
  ls: "Affiche le contenu d'un répertoire.",
  grep: "Recherche un motif dans des fichiers.",
  cat: "Affiche le contenu d'un fichier.",
  chmod: "Modifie les permissions d'un fichier ou d'un dossier.",
  chown: "Change le propriétaire ou le groupe d'un fichier.",
  tar: "Archive ou extrait des fichiers.",
  ssh: "Se connecte à un hôte distant via SSH.",
  curl: "Transfère des données depuis ou vers un serveur.",
  git: "Outil de gestion de versions.",
  systemctl: "Gère les services système.",
  journalctl: "Affiche les journaux du système.",
  docker: "Gère des conteneurs Docker.",
  ps: "Liste les processus en cours.",
  kill: "Met fin à un processus.",
  mount: "Monter un périphérique de stockage.",
  find: "Recherche des fichiers.",
  awk: "Traite et analyse du texte.",
  sed: "Édite le flux de texte.",
  make: "Construct des projets.",
  gcc: "Compilateur C.",
  python: "Langage de programmation.",
  node: "Runtime JavaScript.",
  npm: "Gestionnaire de paquets Node.",
  pip: "Gestionnaire de paquets Python.",
  rsync: "Synchronise des fichiers.",
  wget: "Télécharge des fichiers.",
};

const rarityMap: Record<string, Rarity> = {
  sudo: "legendary",
  apt: "common",
  install: "common",
  update: "common",
  upgrade: "uncommon",
  rm: "common",
  ls: "common",
  grep: "uncommon",
  cat: "common",
  chmod: "epic",
  chown: "epic",
  tar: "uncommon",
  ssh: "rare",
  curl: "uncommon",
  git: "uncommon",
  systemctl: "rare",
  journalctl: "rare",
  docker: "epic",
  ps: "uncommon",
  kill: "uncommon",
  mount: "rare",
  find: "uncommon",
  awk: "rare",
  sed: "rare",
  make: "rare",
  gcc: "epic",
  python: "uncommon",
  node: "uncommon",
  npm: "uncommon",
  pip: "uncommon",
  rsync: "rare",
  wget: "uncommon",
};

const knownCommands = new Set<string>([
  ...Object.keys(termDefinitions).map((term) => term.toLowerCase()),
  ...Object.keys(rarityMap).map((term) => term.toLowerCase()),
]);

export default function CommandsPage() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const rarityConfig: Record<Rarity, { label: string; borderColor: string; bgColor: string; icon: React.ReactNode; gradient: string }> = {
    common: {
      label: "Commun",
      borderColor: "border-slate-300",
      bgColor: "bg-slate-50",
      icon: <Trophy className="h-6 w-6 text-slate-400" />,
      gradient: "from-slate-50 to-slate-100",
    },
    uncommon: {
      label: "Peu Commun",
      borderColor: "border-green-400",
      bgColor: "bg-green-50",
      icon: <Trophy className="h-6 w-6 text-green-500" />,
      gradient: "from-green-50 to-green-100",
    },
    rare: {
      label: "Rare",
      borderColor: "border-blue-400",
      bgColor: "bg-blue-50",
      icon: <Award className="h-6 w-6 text-blue-500" />,
      gradient: "from-blue-50 to-blue-100",
    },
    epic: {
      label: "Épique",
      borderColor: "border-purple-400",
      bgColor: "bg-purple-50",
      icon: <Star className="h-6 w-6 text-purple-500" />,
      gradient: "from-purple-50 to-purple-100",
    },
    legendary: {
      label: "Légendaire",
      borderColor: "border-amber-400",
      bgColor: "bg-amber-50",
      icon: <Crown className="h-6 w-6 text-amber-500" />,
      gradient: "from-amber-50 to-amber-100",
    },
  };

  const getBadgeTerms = useCallback((command: string): string[] => {
    return (command.match(/[A-Za-z0-9_.-]+/g) || [])
      .map((token) => token.toLowerCase().trim())
      .filter(Boolean)
      .filter((token) => knownCommands.has(token))
      .filter((token, index, array) => array.indexOf(token) === index);
  }, []);

  const beginnerCommands = new Set<string>([
    'ls',
    'pwd',
    'cd',
    'mkdir',
    'rmdir',
    'touch',
    'cp',
    'mv',
    'rm',
    'cat',
    'less',
    'head',
    'tail',
    'grep',
    'find',
    'echo',
    'chmod',
    'chown',
    'sudo',
    'ps',
    'top',
    'htop',
    'df',
    'du',
    'free',
    'uname',
    'whoami',
    'date',
    'uptime',
    'history',
    'clear',
    'man',
    'ssh',
    'curl',
    'wget',
    'tar',
    'unzip',
    'kill',
    'ping',
    'who',
  ]);

  const getRarity = (term: string): Rarity => {
    return rarityMap[term.toLowerCase()] || "common";
  };

  const isBeginnerCommand = (term: string): boolean => {
    return beginnerCommands.has(term.toLowerCase());
  };


  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        const savedHistory = localStorage.getItem("terminal-history");
        setHistory(savedHistory ? JSON.parse(savedHistory) : []);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("command_history")
        .select("id,command,response,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (!error && data) {
        setHistory(
          data.map((row: { id: string; command: string | null; response: string | null; created_at: string }) => ({
            id: row.id,
            command: row.command || "",
            explanation: row.response || "",
            createdAt: row.created_at,
          }))
        );
      }
      setLoading(false);
    };

    load();
  }, []);

  const allBadges = useMemo(() => {
    const badgeSet = new Set<string>();
    const discoveredUseCount: Record<string, number> = {};

    history.forEach((entry) => {
      const terms = getBadgeTerms(entry.command);
      terms.forEach((term) => {
        badgeSet.add(term);
        discoveredUseCount[term] = (discoveredUseCount[term] || 0) + 1;
      });
    });

    // Ajouter aussi des badges "non découverts" pour montrer d'autres termes
    const allKnownTerms = Object.keys(termDefinitions).map((t) => t.toLowerCase());
    allKnownTerms.forEach((term) => badgeSet.add(term));

    const badges: Badge[] = Array.from(badgeSet).map((term) => ({
      term,
      rarity: getRarity(term),
      definition: termDefinitions[term] || "Définition non disponible.",
      useCount: discoveredUseCount[term] || 0,
      isDiscovered: (discoveredUseCount[term] || 0) > 0,
    }));

    return badges;
  }, [history, getBadgeTerms]);

  const badgesByRarity = useMemo(() => {
    const grouped: Record<Rarity, Badge[]> = {
      common: [],
      uncommon: [],
      rare: [],
      epic: [],
      legendary: [],
    };

    allBadges.forEach((badge) => {
      grouped[badge.rarity].push(badge);
    });

    // Trier chaque rareté par useCount décroissant
    Object.keys(grouped).forEach((rarity) => {
      grouped[rarity as Rarity].sort((a, b) => b.useCount - a.useCount);
    });

    return grouped;
  }, [allBadges]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSelectedBadge(null);
      }
    };

    if (selectedBadge) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [selectedBadge]);

  return (
    <div className="min-h-screen bg-[#f9f6f2] text-slate-950">
      <div className="mx-auto max-w-7xl px-6 py-14">
        {/* Header */}
        <div className="mb-12 flex flex-col gap-4 rounded-[2rem] border border-slate-200 bg-white px-5 py-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-3xl bg-[#e8632a]/15 text-[#e8632a] shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Salle des Trophées</p>
              <h1 className="mt-3 text-3xl font-bold text-slate-950 sm:text-4xl">Découvertes</h1>
            </div>
          </div>
          <Link href="/" className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-[#f9f6f2] px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-white">
            Retour à l&apos;accueil
          </Link>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid gap-8">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="space-y-4">
                <div className="h-8 w-32 rounded-lg bg-slate-200 animate-pulse"></div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="h-32 rounded-lg bg-slate-200 animate-pulse"></div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-[#e8632a]/15 text-[#e8632a]">
              <SearchX className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-bold text-slate-950">Aucune découverte</h2>
            <p className="mt-3 text-sm text-slate-600">Vous n&apos;avez pas encore découvert de commandes. Commencez par chercher sur la page d&apos;accueil.</p>
            <Link href="/" className="mt-6 inline-flex rounded-full bg-[#e8632a] px-6 py-3 text-sm font-semibold text-white hover:bg-orange-500">
              Commencer à explorer
            </Link>
          </div>
        ) : (
          <div className="space-y-12">
            {(Object.keys(badgesByRarity) as Rarity[]).map((rarity) => {
              const badges = badgesByRarity[rarity];
              if (badges.length === 0) return null;

              const discovered = badges.filter((b) => b.isDiscovered).length;
              const config = rarityConfig[rarity];

              return (
                <div key={rarity} className="space-y-6">
                  {/* Rarity Section Header */}
                  <div className="flex items-center justify-between border-b-2 border-slate-200 pb-4">
                    <div className="flex items-center gap-3">
                      <div className={`rounded-full p-2 ${config.bgColor}`}>{config.icon}</div>
                      <div>
                        <h2 className="text-xl font-bold text-slate-950">{config.label}</h2>
                        <p className="text-sm text-slate-600">
                          {discovered} / {badges.length} débloqué
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Badges Grid */}
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                    {badges.map((badge) => (
                      <button
                        key={badge.term}
                        type="button"
                        onClick={() => setSelectedBadge(badge)}
                        className={`group relative flex flex-col items-center gap-3 rounded-2xl border-2 p-4 transition-all duration-200 cursor-pointer hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#e8632a] ${
                          badge.isDiscovered
                            ? `${config.bgColor} ${config.borderColor} hover:scale-105 hover:shadow-xl`
                            : "border-slate-300 bg-slate-100 text-slate-400"
                        }`}
                      >
                        {/* Badge Icon/Circle */}
                        <div
                          className={`flex h-16 w-16 items-center justify-center rounded-full border-2 transition-all ${
                            badge.isDiscovered
                              ? `${config.borderColor} ${config.bgColor}`
                              : "border-slate-300 bg-slate-200"
                          }`}
                        >
                          {badge.isDiscovered && isBeginnerCommand(badge.term) ? config.icon : null}
                        </div>

                        {/* Badge Name */}
                        <div className="text-center">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-950">
                            {badge.isDiscovered ? badge.term : "???"}
                          </p>
                          {badge.isDiscovered && (
                            <p className="text-xs text-slate-600">
                              {badge.useCount}x
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Popover Definition */}
      {selectedBadge && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <div
            ref={popoverRef}
            className="relative max-w-sm rounded-2xl border-2 border-slate-200 bg-white p-6 shadow-xl"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setSelectedBadge(null)}
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Badge Content */}
            <div className="flex flex-col items-center gap-4 text-center">
              <div
                className={`flex h-20 w-20 items-center justify-center rounded-full border-2 ${
                  rarityConfig[selectedBadge.rarity].borderColor
                } ${rarityConfig[selectedBadge.rarity].bgColor}`}
              >
                {rarityConfig[selectedBadge.rarity].icon}
              </div>

              <div>
                <h3 className="text-2xl font-bold text-slate-950">{selectedBadge.term.toUpperCase()}</h3>
                <p className="mt-1 text-xs font-semibold uppercase text-slate-500">
                  {rarityConfig[selectedBadge.rarity].label}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm leading-relaxed text-slate-700">
                  {selectedBadge.definition}
                </p>
              </div>

              {selectedBadge.isDiscovered && (
                <p className="text-xs text-slate-500">
                  Découvert {selectedBadge.useCount} fois
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

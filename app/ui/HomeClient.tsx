"use client";
import { useState, useEffect, useRef } from 'react';
import type { User } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';

import { AnimatePresence, motion, Variants } from 'framer-motion';

import SearchForm from '../components/SearchForm';
import CommandResultCard from '../components/CommandResultCard';
import SummaryBlock, { type DangerLevel } from '../components/SummaryBlock';
import AdvancedExplanation from '../components/AdvancedExplanation';
import HistorySidebar from '../components/HistorySidebar';
import ProposeCommand from '../components/ProposeCommand';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../../lib/supabase';


const LINUX_GLOSSARY: Record<string, string> = {
  "sudo": "Privilèges Administrateur (SuperUser Do)",
  "apt": "Gestionnaire de paquets Debian/Ubuntu",
  "install": "Installe de nouveaux logiciels",
  "update": "Met à jour la liste des paquets",
  "rm": "Supprimer (Attention !)",
  "-rf": "Récursif et Forcé (Danger)",
  "ls": "Lister les fichiers",
  "grep": "Rechercher un texte spécifique",
  "chmod": "Modifier les permissions",
  "tar": "Archivage de fichiers",
  "-x": "Extraire",
  "-v": "Mode détaillé (Verbose)",
  "-z": "Compression gzip",
  "-f": "Fichier spécifié",
  "cd": "Changer le répertoire courant",
  "mkdir": "Créer un nouveau dossier",
  "rmdir": "Supprimer un dossier vide",
  "touch": "Créer un fichier vide ou mettre à jour sa date",
  "cp": "Copier des fichiers/répertoires",
  "mv": "Déplacer/renommer des fichiers",
  "cat": "Afficher le contenu du fichier",
  "less": "Navigation dans un fichier page par page",
  "head": "Voir les premières lignes d'un fichier",
  "tail": "Voir les dernières lignes d'un fichier",
  "find": "Trouver des fichiers dans l'arborescence",
  "echo": "Afficher du texte",
  "chown": "Changer le propriétaire d'un fichier",
  "ps": "Lister les processus en cours",
  "top": "Montrer l'utilisation du système en temps réel",
  "df": "Afficher l'espace disque disponible",
  "du": "Afficher l'occupation d'espace disque",
  "man": "Afficher le manuel d'une commande",
  "history": "Afficher l'historique des commandes",
  "ssh": "Se connecter à distance sur un autre hôte"
};

export default function HomeClient() {
  // === HIÉRARCHIE DES ÉTATS ===
  const [hasGenerated, setHasGenerated] = useState(false); // Basculer accueil <-> résultats
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false); // Accordéon pédagogique
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Gestion sidebar (mobile)

  type ResultItem = {
    id: string;
    query: string;
    command: string;
    reasoning: string;
    explanation: string;
    example?: string;
    isSidebarOpen?: boolean;
    isAdvancedMode?: boolean;
    hasSearched?: boolean;
    isEasterEgg?: boolean;
    isProposed?: boolean;
  };

  // === ÉTATS MÉTIER ===
  const [user, setUser] = useState<User | null>(null); // Persistence enabled only for authenticated users
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<ResultItem>(
    { id: '', query: '', command: '', reasoning: '', explanation: '', example: '' }
  );
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<ResultItem[]>([]);
  const [favorites, setFavorites] = useState<ResultItem[]>([]); // Nouvel état pour les favoris
  const [copied, setCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [focusedWordIndex, setFocusedWordIndex] = useState<number | null>(null);
  const [proposeModalOpen, setProposeModalOpen] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [dynamicGlossary, setDynamicGlossary] = useState<Record<string, string>>(LINUX_GLOSSARY);

  const queueRef = useRef("");
  const fullTextRef = useRef("");
  const isAnimatingRef = useRef(false);
  const router = useRouter();

  // Redirection automatique si pas d'utilisateur connecté et chargement de l'historique
  useEffect(() => {
    const checkUserAndLoadHistory = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const currentUser = data?.user ?? null;
        
        if (!currentUser) {
          // Pas connecté: on ne redirige plus automatiquement, on utilisera
          // le fallback localStorage (voir effet suivant) pour permettre
          // l'utilisation anonyme de la page d'accueil.
          return;
        }

        // Utilisateur connecté: charger depuis Supabase
        setUser(currentUser);
        
        // Persistence enabled only for authenticated users
        const { data: historyData, error } = await supabase
          .from('command_history')
          .select('id, command, response, created_at')
          .eq('user_id', currentUser.id)
          .order('created_at', { ascending: true });

        if (error) {
          console.error('Erreur lors du chargement de l\'historique Supabase:', error);
          // Fallback: utiliser localStorage si la requête échoue
          const savedHistory = localStorage.getItem('terminal-history');
          if (savedHistory) setHistory(JSON.parse(savedHistory));
        } else if (historyData && historyData.length > 0) {
          // Convertir les données Supabase au format ResultItem
          type CommandHistoryRow = { id?: string; command?: string; response?: string };
          const formattedHistory: ResultItem[] = (historyData as CommandHistoryRow[]).map((item) => ({
            id: item.id || `hist-${Math.random()}`,
            query: '',
            command: item.command || '',
            reasoning: '',
            explanation: item.response || '',
            example: '',
          }));
          setHistory(formattedHistory.slice(-15)); // Garder les 15 dernières entrées
        }
      } catch (e) {
        console.error('Erreur lors de la vérification utilisateur:', e);
        // en cas d'erreur, on n'essaye pas de rediriger ; l'utilisateur pourra interagir
      }
    };
    
    checkUserAndLoadHistory();
  }, [router]);

  // Chargement initial (Historique + Favoris + Glossaire Appris)
  // Pour l'historique: si user n'est pas null, c'est déjà chargé depuis Supabase,
  // sinon on charge depuis localStorage (utilisateurs non connectés)
  useEffect(() => {
    if (!user) {
      const savedHistory = localStorage.getItem('terminal-history');
      if (savedHistory) setHistory(JSON.parse(savedHistory));
    }
    const savedFavs = localStorage.getItem('terminal-favorites');
    const savedGlossary = localStorage.getItem('terminal-learned-glossary');
    if (savedFavs) setFavorites(JSON.parse(savedFavs));
    if (savedGlossary) {
      setDynamicGlossary(prev => ({ ...prev, ...JSON.parse(savedGlossary) }));
    }
  }, [user]);

  // Sauvegarde automatique des favoris quand ils changent
  useEffect(() => {
    localStorage.setItem('terminal-favorites', JSON.stringify(favorites));
  }, [favorites]);

  // Détection d'un lien partagé via ?share=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareData = params.get('share');

    if (shareData) {
      try {
        const decoded = JSON.parse(decodeURIComponent(atob(shareData)));
        setQuery(decoded.q);
        // On simule une réponse pour l'affichage
        setResult({
          id: 'shared',
          query: decoded.q,
          command: decoded.c,
          reasoning: "Commande partagée via un lien direct.",
          explanation: "Cette commande vous a été transmise. Vous pouvez l'exécuter ou la modifier selon vos besoins."
        });
      } catch {
        console.error("Erreur lors du décodage du partage");
      }
    }
  }, []);

  const toggleFavorite = (item: ResultItem, e: React.MouseEvent) => {
    e.stopPropagation();

    const keyFor = (it: ResultItem) => {
      const cmd = (it.command || '').trim();
      const q = (it.query || '').trim();
      return cmd || q;
    };

    const itemKey = keyFor(item);

    const exists = favorites.some((f) => keyFor(f) === itemKey);

    if (exists) {
      // Retirer des favoris -> remettre dans l'historique (en haut)
      setFavorites((prev) => {
        const updatedFavs = prev.filter((f) => keyFor(f) !== itemKey);
        localStorage.setItem('terminal-favorites', JSON.stringify(updatedFavs));
        return updatedFavs;
      });
      setHistory((prev) => {
        const updated = [item, ...prev.filter((h) => keyFor(h) !== itemKey)].slice(0, 15);
        if (!user) localStorage.setItem('terminal-history', JSON.stringify(updated));
        return updated;
      });
      return;
    }

    // Ajouter aux favoris -> retirer de l'historique
    setFavorites((prev) => {
      const updatedFavs = [item, ...prev.filter((f) => keyFor(f) !== itemKey)];
      localStorage.setItem('terminal-favorites', JSON.stringify(updatedFavs));
      return updatedFavs;
    });
    setHistory((prev) => {
      const updated = prev.filter((h) => keyFor(h) !== itemKey);
      if (!user) localStorage.setItem('terminal-history', JSON.stringify(updated));
      else {
        // Persistence enabled only for authenticated users
        (async () => {
          const { error } = await supabase
            .from('command_history')
            .delete()
            .eq('id', item.id);
          if (error) console.error('Erreur lors de la suppression pour favoris:', error);
        })();
      }
      return updated;
    });
  };

  const copyToClipboard = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareCommand = (item: ResultItem) => {
    // On encode la requête et la commande pour les mettre dans l'URL
    const data = JSON.stringify({ q: item.query, c: item.command });
    const encoded = btoa(encodeURIComponent(data)); // Conversion en Base64
    const shareUrl = `${window.location.origin}?share=${encoded}`;

    navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newHistory = history.filter(item => item.id !== id);
    setHistory(newHistory);
    if (!user) {
      localStorage.setItem('terminal-history', JSON.stringify(newHistory));
    } else {
      // Persistence enabled only for authenticated users
      (async () => {
        const { error } = await supabase
          .from('command_history')
          .delete()
          .eq('id', id);
        if (error) console.error('Erreur lors de la suppression:', error);
      })();
    }
  };

  const clearHistory = () => {
    const ok = window.confirm("Vider tout l'historique ?");
    if (!ok) return;
    setHistory([]);
    if (!user) {
      localStorage.setItem('terminal-history', JSON.stringify([]));
    } else {
      // Persistence enabled only for authenticated users
      (async () => {
        const { error } = await supabase
          .from('command_history')
          .delete()
          .eq('user_id', user.id);
        if (error) console.error('Erreur lors du vidage:', error);
      })();
    }
  };

  const saveCommandToSupabase = async (command: string, response: string, userId: string) => {
    try {
      const { error } = await supabase
        .from('command_history')
        .insert([
          {
            user_id: userId,
            command: command,
            response: response,
          }
        ]);
      
      if (error) {
        console.error('Erreur lors de la sauvegarde dans Supabase:', error);
      }
    } catch (err) {
      console.error('Exception lors de la sauvegarde dans Supabase:', err);
    }
  };

  const getCommandRisk = (cmd: string) => {
    const lower = cmd.toLowerCase();
    const tokens = lower.split(/\s+/).filter(Boolean);
    const has = (t: string) => tokens.includes(t);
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
    if (matches(/\brm\b/) && matches(/\s-rf\b/)) saferAlternative = lower.replace(/\s-rf\b/g, ' -i');

    return {
      level: (isDanger ? 'danger' : isWarning ? 'warning' : 'safe') as DangerLevel,
      reasons: reasons.slice(0, 3),
      saferAlternative,
    };
  };

  const buildSummary = (item: ResultItem) => {
    const cmd = (item.command || '').trim();
    const risk = getCommandRisk(cmd);
    const goal = (item.query || '').trim();

    const cleanedGoal = goal.replace(/[.。!！?？]+$/g, '').trim();
    const s1 = cleanedGoal
      ? `Permet de ${cleanedGoal.toLowerCase()}.`
      : "Permet d'accomplir une action dans le terminal.";
    const s2 = cleanedGoal
      ? "On l'utilise le plus souvent quand on veut atteindre cet objectif rapidement."
      : "On l'utilise le plus souvent pour gagner du temps sur une action répétitive.";

    return { summary: `${s1} ${s2}`, risk };
  };

  const dangerTextFor = (risk: { level: DangerLevel; reasons: string[] }) => {
    if (risk.level === 'danger') {
      return "Cette commande peut supprimer ou modifier des données de façon irréversible.";
    }
    if (risk.level === 'warning') {
      return "Cette commande peut modifier ton système ou tes fichiers. Vérifie avant d'exécuter.";
    }
    return undefined;
  };

  const handleCommand = async (commandValue: string, isFromEasterEgg: boolean = false, providedExplanation?: string, providedExample?: string) => {
    if (!commandValue.trim()) return;

    const keyFor = (it: Pick<ResultItem, 'command' | 'query'>) => {
      const cmd = (it.command || '').trim();
      const q = (it.query || '').trim();
      return cmd || q;
    };

    const tempId = `hist-${uuidv4()}`;

    const newResult = {
      id: tempId,
      query: commandValue,
      command: '',
      reasoning: '',
      explanation: providedExplanation ?? (isFromEasterEgg ? 'Description spéciale Easter Egg...' : 'Analyse de votre commande personnalisée.'),
      example: providedExample ?? `${commandValue} --help`,
      isEasterEgg: isFromEasterEgg
    };

    // Afficher immédiatement un résultat avec des valeurs par défaut
    setResult(newResult);
    setHasGenerated(true); // ✅ Basculer vers l'écran de résultat
    // Vider la barre de recherche (on utilise `query` dans ce fichier)
    setQuery('');
    setLoading(true);
    queueRef.current = "";
    fullTextRef.current = "";

    // Ajout immédiat à l'historique sans doublon
    setHistory(prev => {
      const itemKey = keyFor({ command: '', query: commandValue });
      const isFav = favorites.some((f) => keyFor(f) === itemKey);
      if (isFav) {
        const updated = prev.filter((h) => keyFor(h) !== itemKey);
        if (!user) localStorage.setItem('terminal-history', JSON.stringify(updated));
        return updated;
      }

      const updated = [
        newResult,
        ...prev.filter((h) => keyFor(h) !== itemKey),
      ].slice(0, 15);
      if (!user) localStorage.setItem('terminal-history', JSON.stringify(updated));
      return updated;
    });

    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ query: commandValue }),
      });

      if (!response.body) return;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        queueRef.current += decoder.decode(value, { stream: true });
        processQueue();
      }

      const checkEnd = setInterval(() => {
        if (!isAnimatingRef.current && queueRef.current.length === 0) {
          clearInterval(checkEnd);
          const finalResult = {
            id: tempId,
            query: commandValue,
            command: fullTextRef.current.match(/COMMAND:\s*([\s\S]*?)(?=\nREASONING:|$)/i)?.[1]?.trim() || "",
            reasoning: fullTextRef.current.match(/REASONING:\s*([\s\S]*?)(?=\nEXPLANATION:|$)/i)?.[1]?.trim() || "",
            explanation: fullTextRef.current.match(/EXPLANATION:\s*([\s\S]*?)(?=\nDANGEROUS:|$)/i)?.[1]?.trim() || providedExplanation || newResult.explanation,
            example: providedExample || newResult.example,
            isEasterEgg: isFromEasterEgg
          };

          setHistory(prev => {
            const itemKey = keyFor(finalResult);
            const isFav = favorites.some((f) => keyFor(f) === itemKey);
            if (isFav) {
              const updated = prev.filter((h) => keyFor(h) !== itemKey);
              if (!user) localStorage.setItem('terminal-history', JSON.stringify(updated));
              return updated;
            }

            const updated = [
              finalResult,
              ...prev.filter((h) => keyFor(h) !== itemKey),
            ].slice(0, 15);
            if (!user) localStorage.setItem('terminal-history', JSON.stringify(updated));
            
            // Persistence enabled only for authenticated users
            if (user) {
              saveCommandToSupabase(finalResult.command, finalResult.explanation, user.id);

              // validation XP gamification
              (async () => {
                try {
                  const resp = await fetch('/api/commands/validate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ command: finalResult.command }),
                  });
                  const json = await resp.json();
                  // ignore success or already discovered; could display badge later
                  if (json.error) console.warn('XP validation error', json.error);
                } catch (e) {
                  console.error('Error validating XP', e);
                }
              })();
            }
            
            return updated;
          });
        }
      }, 500);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  };

  // Gestion des touches clavier pour la navigation entre les mots
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (!isAdvancedOpen) return;
      if (!result.command) return;
      
      const words = result.command.split(' ');
      
      if (e.key === 'ArrowRight' && focusedWordIndex !== null) {
        e.preventDefault();
        const nextIndex = focusedWordIndex + 1;
        if (nextIndex < words.length) setFocusedWordIndex(nextIndex);
      } else if (e.key === 'ArrowLeft' && focusedWordIndex !== null) {
        e.preventDefault();
        const prevIndex = focusedWordIndex - 1;
        if (prevIndex >= 0) setFocusedWordIndex(prevIndex);
      } else if (e.key === 'Escape') {
        setFocusedWordIndex(null);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        if (focusedWordIndex === null) {
          setFocusedWordIndex(0);
        } else {
          const nextIndex = focusedWordIndex + 1;
          if (nextIndex < words.length) setFocusedWordIndex(nextIndex);
          else setFocusedWordIndex(null);
        }
      } else if (e.key === 'Enter' && focusedWordIndex !== null) {
        e.preventDefault();
        const selectedWord = words[focusedWordIndex];
        await handleCommand(selectedWord, false);
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusedWordIndex, result.command, isAdvancedOpen, handleCommand]);

  const resetChat = () => {
    setResult({ id: '', query: '', command: '', reasoning: '', explanation: '' });
    setQuery('');
    setHasGenerated(false); // ✅ Retour à l'écran d'accueil
    setIsAdvancedOpen(false); // Fermer l'accordéon aussi
  };

  const surpriseMe = () => {
    setQuery('');

    const curiosities = [
      { cmd: "curl wttr.in/Paris", desc: "Affiche la météo en ASCII art.", example: "curl wttr.in/Marseille" },
      { cmd: "ls -alt", desc: "Liste les fichiers par date.", example: "ls -alt /etc" }
    ];

    const randomCuriosity = curiosities[Math.floor(Math.random() * curiosities.length)];

    setTimeout(async () => {
      setQuery(randomCuriosity.cmd);
      await handleCommand(randomCuriosity.cmd, true, randomCuriosity.desc, randomCuriosity.example);
    }, 100);
  };

  const processQueue = () => {
    if (isAnimatingRef.current || queueRef.current.length === 0) return;
    isAnimatingRef.current = true;

    const animate = () => {
      if (queueRef.current.length > 0) {
        const char = queueRef.current[0];
        queueRef.current = queueRef.current.slice(1);
        fullTextRef.current += char;
        const text = fullTextRef.current;
        
        const cmd = text.match(/COMMAND:\s*([\s\S]*?)(?=\nREASONING:|$)/i);
        const reason = text.match(/REASONING:\s*([\s\S]*?)(?=\nEXPLANATION:|$)/i);
        const expl = text.match(/EXPLANATION:\s*([\s\S]*?)(?=\nGLOSSARY:|$)/i);
        
        // Extraction du glossaire dynamique à la fin du stream
        const glossaryMatch = text.match(/GLOSSARY:\s*({[\s\S]*?})$/i);
        if (glossaryMatch) {
          try {
            const newTerms = JSON.parse(glossaryMatch[1]);
            setDynamicGlossary(prev => {
              const updated = { ...prev, ...newTerms };
              localStorage.setItem('terminal-learned-glossary', JSON.stringify(updated));
              return updated;
            });
          } catch {
            /* En attente de la fin du JSON */
          }
        }

        setResult(prev => ({
          ...prev,
          command: cmd ? cmd[1].trim() : "",
          reasoning: reason ? reason[1].trim() : "",
          explanation: expl ? expl[1].trim() : ""
        }));
        setTimeout(animate, 12);
      } else {
        isAnimatingRef.current = false;
      }
    };
    animate();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;
    await handleCommand(query, false);
  };

  const quickExamples = [
    "Extraire un .tar.gz",
    "Trouver un fichier par nom dans un dossier",
  ];

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
        delayChildren: 0.05,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 18 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: 'easeOut' },
    },
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {/* === 1. SIDEBAR : Conditionnelle et repliable === */}
      <HistorySidebar
        isOpen={hasGenerated && isSidebarOpen}
        onToggleOpen={() => setIsSidebarOpen(false)}
        history={history}
        favorites={favorites}
        onSelect={(item) => setResult(item)}
        onDeleteHistoryItem={deleteHistoryItem}
        onClearHistory={clearHistory}
        getDangerLevel={(cmd) => getCommandRisk(cmd).level}
        onNewSearch={resetChat}
        onSurprise={surpriseMe}
        onOpenProposeCommand={() => setProposeModalOpen(true)}
        loading={loading}
        user={user}
      />

      {/* === 2. MAIN : Contenu principal === */}
      <main className="flex-1 flex flex-col relative max-h-screen overflow-hidden bg-slate-50">
        {/* Top action buttons: S'inscrire / Se connecter ou info utilisateur */}
        <div className="px-6 md:px-12 pt-4 flex justify-end gap-3">
          {user ? (
            <div className="flex items-center gap-3 px-4 py-2 bg-white border border-slate-200 rounded-xl">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                  {user.email?.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm font-medium text-slate-700 truncate max-w-32">{user.email}</span>
              </div>
              <button
                onClick={async () => {
                  await supabase.auth.signOut();
                  window.location.reload();
                }}
                className="px-3 py-1 text-xs bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                title="Se déconnecter"
              >
                Déconnexion
              </button>
            </div>
          ) : (
            <>
              <button
                onClick={() => router.push('/signup')}
                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                S&apos;inscrire
              </button>
              <button
                onClick={() => router.push('/login')}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:opacity-95 transition-opacity"
              >
                Se connecter
              </button>
            </>
          )}
        </div>
        {hasGenerated && (
          <div className="px-6 md:px-12 pt-6">
            <div className="max-w-4xl mx-auto w-full flex items-center justify-between">
              <div className="text-[10px] text-slate-400 uppercase tracking-[0.3em]">TerminalAI</div>
              <button
                onClick={() => setIsSidebarOpen(true)}
                className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${isSidebarOpen ? 'opacity-0 pointer-events-none' : 'bg-white border border-slate-200 hover:bg-slate-50 text-slate-700'}`}
                title="Ouvrir l'historique"
              >
                Historique
              </button>
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-6 md:p-12 custom-scrollbar">
          <div className="max-w-5xl mx-auto w-full">
            
            {/* === 2A. HERO TEXT (Écran d'accueil) === */}
            <AnimatePresence mode="wait" initial={false}>
              {!hasGenerated && (
                <motion.div
                  key="home"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' } }}
                  exit={{ opacity: 0, y: -10, transition: { duration: 0.25, ease: 'easeIn' } }}
                  className="min-h-screen flex flex-col items-center justify-center text-center px-4"
                  
                >
                  <div className="max-w-xl mx-auto">
                    <h3 className="text-2xl md:text-3xl font-bold text-slate-900">Dis ce que tu veux faire. Le terminal s&apos;en charge.</h3>
                    <p className="text-sm md:text-base mt-3 text-slate-600">La manière la plus sûre de comprendre une commande avant de l&apos;exécuter.</p>
                  </div>
                  <div className="w-full mt-10">
                    <SearchForm query={query} setQuery={setQuery} loading={loading} onSubmit={handleSubmit} />
                  </div>
                  <div className="w-full max-w-2xl mx-auto mt-6">
                    <div className="text-left text-[11px] uppercase tracking-[0.2em] text-slate-400 font-bold mb-3 px-1">
                      Exemples
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {quickExamples.map((ex) => (
                        <button
                          key={ex}
                          onClick={() => handleCommand(ex, false)}
                          disabled={loading}
                          className="text-left px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <span className="text-xs font-mono">{ex}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* === 2B. ZONE RÉSULTATS (Affichée après génération) === */}
            <AnimatePresence mode="wait" initial={false}>
              {hasGenerated && result.id && (
                <motion.div
                  key="result"
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                  exit={{ opacity: 0, y: 8, transition: { duration: 0.2 } }}
                  className="space-y-8"
                >
                  <motion.div variants={itemVariants}>
                    <CommandResultCard
                      command={result.command}
                      copied={copied}
                      shared={shareCopied}
                      isFavorited={!!favorites.find(f => f.id === result.id)}
                      onCopy={() => copyToClipboard(result.command)}
                      onToggleFavorite={(e) => toggleFavorite(result, e)}
                      onShare={() => shareCommand(result)}
                    />
                  </motion.div>

                  <motion.div variants={itemVariants}>
                    {(() => {
                      const summary = buildSummary(result);
                      return (
                        <SummaryBlock
                          summary={summary.summary}
                          dangerLevel={summary.risk.level}
                          dangerText={dangerTextFor(summary.risk)}
                          onOpenDetailed={() => setIsAdvancedOpen(true)}
                        />
                      );
                    })()}
                  </motion.div>

                  <motion.div variants={itemVariants} className="border-t border-slate-100 pt-4 max-w-5xl mx-auto">
                    <button 
                      onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
                      className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 rounded-lg px-1 -ml-1"
                    >
                      {isAdvancedOpen ? "✕ Fermer les détails" : "▶ Voir les détails"}
                    </button>

                    <AnimatePresence initial={false}>
                      {isAdvancedOpen && (
                        <motion.div
                          key="advanced"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1, transition: { duration: 0.35, ease: 'easeOut' } }}
                          exit={{ height: 0, opacity: 0, transition: { duration: 0.22, ease: 'easeIn' } }}
                          style={{ overflow: 'hidden' }}
                        >
                          <AdvancedExplanation
                            command={result.command}
                            glossary={dynamicGlossary}
                            explanation={result.explanation}
                            example={result.example}
                            risk={getCommandRisk(result.command)}
                            focusedWordIndex={focusedWordIndex}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* === 3. FOOTER : Barre de recherche === */}
        {hasGenerated && (
        <div className="p-8 bg-slate-50 border-t border-slate-200">
          <div className="max-w-3xl mx-auto">
            {/* Barre d'actions avec les deux boutons */}
            <div className="flex justify-between items-center mb-6 lg:hidden">
              <div className="flex gap-4">
                {/* BOUTON NEW CHAT */}
                <button 
                  onClick={resetChat} 
                  className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 transition-all active:scale-95"
                >
                  <span className="text-blue-600 font-bold">+</span>
                  Nouvelle recherche
                </button>

                {/* BOUTON EASTER EGG (Lancement auto) */}
                <button 
                  onClick={surpriseMe}
                  disabled={loading}
                  className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Surprendre
                </button>
              </div>
              
              <div className="text-[9px] text-slate-400 uppercase tracking-[0.3em]">Interprète</div>
            </div>

            {/* === INPUT ZONE : Positionnée dynamiquement === */}
            <SearchForm query={query} setQuery={setQuery} loading={loading} onSubmit={handleSubmit} />

            {/* === DISCLAIMER TOGGLER === */}
            <div className="mt-4 flex justify-center">
              <button
                onClick={() => setShowDisclaimer((v) => !v)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                {showDisclaimer ? 'Masquer les avertissements' : 'Afficher les avertissements'}
              </button>
            </div>

            {showDisclaimer && (
              <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900">
                <p className="font-semibold mb-2">⚠️ Avertissement important</p>
                <ul className="space-y-1 text-amber-800">
                  <li>• <strong>Outil informatif</strong> : Cette application fournit des explications générales sur les commandes Linux.</li>
                  <li>• <strong>Documentation officielle</strong> : Consultez toujours la documentation officielle (man pages, docs officielles) avant d&apos;exécuter des commandes.</li>
                  <li>• <strong>Responsabilité</strong> : Vous êtes seul responsable de l&apos;exécution des commandes. Testez en environnement sûr d&apos;abord.</li>
                </ul>
              </div>
            )}

            <ProposeCommand
              isOpen={proposeModalOpen}
              onOpen={() => setProposeModalOpen(true)}
              onClose={() => setProposeModalOpen(false)}
              onSuccess={(message, command) => {
                // Ne pas injecter les propositions utilisateur dans l’historique principal.
                // Les commandes en bibliothèque doivent être uniquement celles générées par l’AI.
                // Si besoin, on peut stocker séparément la liste des propositions.
              }}
            />
          </div>
        </div>
        )}
      </main>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.1); }
      `}</style>
    </div>
  );
}

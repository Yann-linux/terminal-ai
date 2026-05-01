'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import type { User } from '@supabase/supabase-js';

interface DiscoveredCommand {
  command: string;
  description: string;
  category: string;
  difficulty: number;
  xp_value: number;
  risk_level: string;
  xp_awarded: number;
  validated: boolean;
  discovered_at: string;
}

export default function LibraryPage() {
  const [user, setUser] = useState<User | null>(null);
  const [commands, setCommands] = useState<DiscoveredCommand[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    getUser();
  }, []);

  useEffect(() => {
    if (!user) return;

    const fetchDiscoveredCommands = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('user_commands')
        .select(`
          command,
          xp_awarded,
          validated,
          discovered_at,
          commands_catalog (
            category,
            difficulty,
            xp_value
          )
        `)
        .eq('user_id', user.id)
        .order('discovered_at', { ascending: false });

      if (error) {
        console.error('Erreur lors de la récupération des commandes:', error);
      } else {
        const mapped = (data || []).map((item: any) => ({
          ...item,
          description: item.commands_catalog?.category || 'Commande découverte',
          risk_level: item.commands_catalog?.difficulty > 3 ? 'Élevé' : item.commands_catalog?.difficulty > 1 ? 'Moyen' : 'Faible',
          ...item.commands_catalog,
        }));
        setCommands(mapped);
      }
      setLoading(false);
    };

    fetchDiscoveredCommands();
  }, [user]);

  if (loading) {
    return <div className="p-8">Chargement de votre bibliothèque...</div>;
  }

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Ma Bibliothèque de Commandes</h1>
      {commands.length === 0 ? (
        <p className="text-gray-600">Aucune commande découverte pour le moment.</p>
      ) : (
        <div className="grid gap-4">
          {commands.map((cmd, index) => (
            <div key={index} className="border rounded-lg p-4 bg-white shadow">
              <div className="flex justify-between items-start">
                <div>
                  <code className="text-lg font-mono bg-gray-100 px-2 py-1 rounded">
                    {cmd.command}
                  </code>
                  <p className="text-sm text-gray-600 mt-2">{cmd.description}</p>
                  <div className="flex gap-4 mt-2 text-xs text-gray-500">
                    <span>Catégorie: {cmd.category}</span>
                    <span>Difficulté: {cmd.difficulty}/10</span>
                    <span>Risque: {cmd.risk_level}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm">
                    XP gagné: <span className="font-bold text-green-600">{cmd.xp_awarded}</span>
                  </div>
                  <div className="text-xs text-gray-500">
                    Découvert le {new Date(cmd.discovered_at).toLocaleDateString('fr-FR')}
                  </div>
                  {cmd.validated && (
                    <span className="inline-block bg-green-100 text-green-800 text-xs px-2 py-1 rounded mt-1">
                      Validé
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
# Implémentation Persistance Supabase - Historique des Commandes

## Résumé des Modifications

Cette documentation décrit l'implémentation de la sauvegarde persistante de l'historique des commandes dans Supabase pour le projet TerminalAI.

## Fichier Modifié

- **app/ui/HomeClient.tsx**

## Changements Effectués

### 1. **Ajout d'un nouvel État pour l'Utilisateur**
```tsx
const [user, setUser] = useState<any>(null); // Persistence enabled only for authenticated users
```
Ce state stocke les informations de l'utilisateur connecté via Supabase Auth.

### 2. **Chargement de l'Utilisateur et de l'Historique Supabase**

Un nouveau `useEffect` a remplacé la redirection simple pour :
- Récupérer l'utilisateur avec `supabase.auth.getUser()`
- **Si connecté** : Charger l'historique depuis la table `command_history`
  - Filtre par `user_id`
  - Trie par `created_at` (ascendant)
  - Limite aux 15 dernières entrées
- **Si non connecté** : Rediriger vers `/signup`
- Gestion d'erreur gracieuse avec fallback à `localStorage`

```tsx
const { data: historyData, error } = await supabase
  .from('command_history')
  .select('id, command, response, created_at')
  .eq('user_id', currentUser.id)
  .order('created_at', { ascending: true });
```

### 3. **Modification du Chargement Initial (useEffect 2)**

Le `useEffect` de chargement initial a été modifié pour :
- Charger depuis `localStorage` **uniquement si l'utilisateur n'est pas connecté**
- Éviter d'écraser l'historique Supabase
- Dépendance : `[user]` (pour se rexécuter quand l'user change)

### 4. **Sauvegarde Automatique dans handleCommand**

Lors de l'exécution d'une nouvelle commande :
- **Si utilisateur connecté** : Appel à `saveCommandToSupabase()` après réception de la réponse
- **Si utilisateur non connecté** : Sauvegarde uniquement dans `localStorage` (temporaire)

```tsx
if (user) {
  saveCommandToSupabase(finalResult.command, finalResult.explanation, user.id);
}
```

### 5. **Fonction Helper : saveCommandToSupabase()**

Nouvelle fonction asynchrone qui :
- Insère une nouvelle entrée dans `command_history`
- Capture command, response, user_id
- Gère les erreurs de manière propre

```tsx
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
```

### 6. **Suppression de l'Historique (deleteHistoryItem & clearHistory)**

Modifiés pour :
- Supprimer de `localStorage` si utilisateur non connecté
- Supprimer de Supabase si utilisateur connecté

```tsx
const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
  // ... code ...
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
```

### 7. **Gestion des Favoris (toggleFavorite)**

Modifiée pour gérer les suppression Supabase lors du passage d'une entrée en favoris.

## Table Supabase Requise

```sql
CREATE TABLE command_history (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  command text NOT NULL,
  response text,
  created_at timestamp DEFAULT now()
);

CREATE INDEX idx_command_history_user_id ON command_history(user_id);
```

---

## Gamification (XP system)

La nouvelle fonctionnalité introduit un système d'expérience (XP) lié à la validation de commandes Linux.

### Tables supplémentaires

```sql
-- fourni dans `supabase/xp_schema.sql`
create table commands_catalog (
  command text primary key,
  xp_value integer not null default 0,
  category text,
  difficulty integer
);

create table user_commands (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  command text not null,
  xp_awarded integer,
  validated boolean default false,
  discovered_at timestamp default now()
);

create table user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp integer default 0,
  level integer default 1
);
```

### Fonction stockée

Une fonction Postgres `validatecommand(uid uuid, cmd text)` gère la logique de validation :
- vérifie que la commande existe dans `commands_catalog`
- tolère la découverte unique par utilisateur
- insère une ligne dans `user_commands`
- ajoute l'XP au total et recalcule le niveau (`floor(sqrt(xp/10))`)
- retourne un JSON indiquant succès ou statut "already discovered".

Le SQL complet est disponible dans `supabase/xp_schema.sql`.

### API côté serveur

Un endpoint Next.js (`/api/commands/validate`) appelle la fonction via `supabase.rpc` afin que le front-end puisse valider des commandes.

### Front‑end

Un panneau coulissant (`<SlidingInventoryPanel />`) affiche le total d'XP, le niveau actuel et la liste des commandes que l'utilisateur a "trouvées" (validées ou simplement découvertes). Il se met à jour en temps réel via les abonnements Supabase et ré‑interroge le serveur lorsqu'un utilisateur se connecte après le chargement initial, pour s'assurer que le panneau contient les données du compte.

---

## Comportement

### Utilisateur Connecté
1. ✅ Historique chargé depuis Supabase au démarrage
2. ✅ Chaque nouvelle commande sauvegardée dans Supabase
3. ✅ Suppressions synchronisées avec Supabase
4. ✅ Données persistantes entre les sessions

### Utilisateur Non Connecté
1. ✅ Historique chargé depuis localStorage (temporaire)
2. ✅ Chaque nouvelle commande sauvegardée localement
3. ✅ Suppressions dans localStorage
4. ✅ Données perdues à la fermeture du navigateur

## Gestion d'Erreurs

- Erreurs Supabase loggées en console sans rupture de fonctionnement
- Fallback à localStorage si impossible de charger depuis Supabase
- Commentaire `// Persistence enabled only for authenticated users` indiquant les sections critiques

## Notes Importantes

- ❌ **AUCUNE MODIFICATION** : Layout existant, HistorySidebar, autres composants
- ✅ **CONSERVATION** : Fonctionnalité existante de favoris (localStorage)
- ✅ **UNICITÉ** : Les keys React des éléments d'historique restent uniques (avec `id`)
- ✅ **COMPATIBILITÉ** : Fonctionne avec Next.js App Router et Supabase JS Client

## Flux d'Exécution

```
Mount
  ↓
checkUserAndLoadHistory useEffect [router]
  ├─ Récupérer utilisateur Supabase Auth
  ├─ SI connecté:
  │   ├─ Charger historique Supabase
  │   └─ Stocker dans state history
  └─ SI pas connecté:
     └─ Rester sur la page et charger le fallback localStorage
  ↓
loadInitialData useEffect [user]
  └─ SI user = null:
     └─ Charger localStorage comme fallback
  
Nouvelle commande exécutée
  ├─ Traiter la réponse
  ├─ SI user connecté:
  │   └─ saveCommandToSupabase()
  └─ SI user pas connecté:
     └─ localStorage.setItem()

Suppression/Vidage
  ├─ SI user connecté:
  │   └─ supabase.delete()
  └─ SI user pas connecté:
     └─ localStorage.setItem()
```

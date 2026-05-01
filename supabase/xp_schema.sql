-- tables for gamified XP system

-- enable pgcrypto for gen_random_uuid if not already
create extension if not exists pgcrypto;

create table if not exists commands_catalog (
  command text primary key,
  xp_value integer not null default 0,
  category text,
  difficulty integer
);

-- commandes d'exemple pour débutants
insert into commands_catalog("command", xp_value, category, difficulty) values
  ('ls', 5, 'file', 1),
  ('pwd', 3, 'file', 1),
  ('cd', 4, 'file', 1),
  ('mkdir', 5, 'file', 1),
  ('rmdir', 4, 'file', 1),
  ('touch', 3, 'file', 1),
  ('cp', 6, 'file', 1),
  ('mv', 6, 'file', 1),
  ('rm', 8, 'danger', 2),
  ('rm -rf', 30, 'danger', 6),
  ('cat', 5, 'file', 1),
  ('less', 5, 'file', 1),
  ('head', 4, 'file', 1),
  ('tail', 4, 'file', 1),
  ('grep', 8, 'search', 2),
  ('find', 9, 'search', 2),
  ('echo', 2, 'system', 1),
  ('chmod', 10, 'permissions', 3),
  ('chown', 10, 'permissions', 3),
  ('sudo', 12, 'system', 2),
  ('ps', 6, 'process', 1),
  ('top', 8, 'process', 2),
  ('htop', 10, 'process', 3),
  ('df', 5, 'system', 1),
  ('du', 6, 'system', 1),
  ('free', 4, 'system', 1),
  ('uname', 3, 'system', 1),
  ('whoami', 3, 'system', 1),
  ('date', 3, 'system', 1),
  ('uptime', 4, 'system', 1),
  ('history', 5, 'shell', 1),
  ('clear', 2, 'shell', 1),
  ('pwd', 3, 'file', 1),
  ('man', 5, 'help', 1),
  ('ssh', 8, 'network', 3),
  ('curl', 8, 'network', 2),
  ('wget', 8, 'network', 2),
  ('tar', 8, 'archive', 2),
  ('tar -xzf', 10, 'archive', 3),
  ('unzip', 7, 'archive', 2),
  ('chmod +x', 9, 'permissions', 2),
  ('kill', 7, 'process', 2),
  ('ping', 5, 'network', 1),
  ('who', 3, 'system', 1),
  ('uname -a', 5, 'system', 1),
  ('cp -r', 10, 'file', 2),
  ('mv -i', 8, 'file', 2),
  ('find . -name', 12, 'search', 3)
on conflict do nothing;

-- fonction utile pour le front (lookup + xp possible)
create or replace function validate_and_lookup_command(cmd text)
  returns table(command text, xp_value integer, category text, difficulty integer) language plpgsql
as $$
begin
  return query
  select c.command, c.xp_value, c.category, c.difficulty
  from commands_catalog c
  where cmd = c.command or cmd like c.command || ' %'
  limit 1;
end;
$$;

create table if not exists user_commands (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  command text not null,
  xp_awarded integer,
  validated boolean default false,
  discovered_at timestamp default now()
);

create index if not exists idx_user_commands_user_id on user_commands(user_id);

create table if not exists user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp integer default 0,
  level integer default 1
);

-- function that validates a command for a given user, awards xp and updates level
-- allows matching on the base command (prefix) so que "ls -la" corresponde à "ls" dans le catalogue
create or replace function validatecommand(uid uuid, cmd text)
  returns jsonb language plpgsql
as $$
  declare
    xpval integer;
    catalog_cmd text;
  begin
    -- find a catalog entry where the command equals the input or is a prefix
    select command, xp_value
      into catalog_cmd, xpval
      from commands_catalog
      where cmd = command
         or cmd like command || ' %'
      limit 1;

    if not found then
      -- commande inconnue dans le catalogue : enregistrer comme découverte mais non validée
      if not exists(select 1 from user_commands where user_id = uid and command = cmd) then
        insert into user_commands(user_id, command, xp_awarded, validated)
          values (uid, cmd, null, false);
      end if;
      return jsonb_build_object('status','discovered','message','unknown command added to discovered library');
    end if;

    -- already discovered? if yes we still may need to upgrade validation
    if exists(select 1 from user_commands where user_id = uid and command = cmd) then
      -- if the row exists but wasn't marked validated, promote it and award xp
      if exists(select 1 from user_commands where user_id = uid and command = cmd and validated = false) then
        update user_commands
          set validated = true,
              xp_awarded = xpval
          where user_id = uid and command = cmd;

        -- update progress with the missing xp
        update user_progress
          set xp = xp + xpval
          where user_id = uid;
        if not found then
          insert into user_progress(user_id, xp, level)
            values (uid, xpval, floor(sqrt(xpval::numeric / 10))::int);
        end if;

        -- recalc level below (after adjusting xp)
      end if;
      return jsonb_build_object('status','already discovered');
    end if;

    -- insert user_commands row and mark validated
    insert into user_commands(user_id, command, xp_awarded, validated)
      values (uid, cmd, xpval, true);

    -- update or insert user_progress
    update user_progress
      set xp = xp + xpval
      where user_id = uid;
    if not found then
      insert into user_progress(user_id, xp, level)
        values (uid, xpval, floor(sqrt(xpval::numeric / 10))::int);
    end if;

    -- recalc level
    {
      select xp into xpval from user_progress where user_id = uid;
      -- reuse xpval variable temporarily
    }
    declare newxp integer := xpval;
    declare newlevel integer := floor(sqrt(newxp::numeric / 10))::int;
    update user_progress set level = newlevel where user_id = uid;

    return jsonb_build_object('status','success','xp',newxp,'level',newlevel);
  end;
$$;

-- ============================================
-- SYSTÈME DE PROPOSITION ET DÉCOUVERTE DE COMMANDES
-- ============================================

create table if not exists command_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  command text not null,
  description text,
  suggested_xp_value integer default 5,
  suggested_category text,
  suggested_difficulty integer,
  status text default 'pending', -- 'pending', 'approved', 'rejected'
  admin_notes text,
  created_at timestamp default now(),
  reviewed_at timestamp,
  reviewed_by uuid references auth.users(id)
);

create index if not exists idx_command_proposals_status on command_proposals(status);
create index if not exists idx_command_proposals_user_id on command_proposals(user_id);
create index if not exists idx_command_proposals_command on command_proposals(command);

-- Fonction pour proposer une commande et obtenir le statut
create or replace function propose_command(
  uid uuid,
  cmd text,
  desc text default null,
  suggested_xp integer default 5,
  category_name text default null,
  difficulty_level integer default 1
)
  returns jsonb language plpgsql
as $$
  declare
    existing_catalog record;
    existing_proposal record;
    new_proposal_id uuid;
  begin
    -- Vérifier si la commande existe déjà dans le catalogue
    select command into existing_catalog
      from commands_catalog
      where command = cmd;
    
    if found then
      return jsonb_build_object(
        'status', 'exists',
        'message', 'Cette commande existe déjà dans le catalogue'
      );
    end if;

    -- Vérifier s'il y a déjà une proposition pending/approved
    select id into existing_proposal
      from command_proposals
      where command = cmd
        and status in ('pending', 'approved');
    
    if found then
      return jsonb_build_object(
        'status', 'already_proposed',
        'message', 'Une proposition pour cette commande existe déjà'
      );
    end if;

    -- Créer la nouvelle proposition
    insert into command_proposals(
      user_id,
      command,
      description,
      suggested_xp_value,
      suggested_category,
      suggested_difficulty
    ) values (
      uid,
      cmd,
      desc,
      suggested_xp,
      category_name,
      difficulty_level
    )
    returning id into new_proposal_id;

    return jsonb_build_object(
      'status', 'success',
      'message', 'Proposition créée avec succès',
      'proposal_id', new_proposal_id
    );
  end;
$$;

-- Fonction pour valider une proposition et ajouter au catalogue (admin seulement)
create or replace function approve_command_proposal(
  proposal_id uuid,
  admin_id uuid
)
  returns jsonb language plpgsql
as $$
  declare
    proposal record;
  begin
    -- Récupérer la proposition
    select * into proposal
      from command_proposals
      where id = proposal_id;
    
    if not found then
      return jsonb_build_object('status', 'error', 'message', 'Proposition non trouvée');
    end if;

    if proposal.status != 'pending' then
      return jsonb_build_object('status', 'error', 'message', 'Proposition déjà traitée');
    end if;

    -- Ajouter au catalogue
    insert into commands_catalog(command, xp_value, category, difficulty)
      values (
        proposal.command,
        proposal.suggested_xp_value,
        proposal.suggested_category,
        proposal.suggested_difficulty
      )
      on conflict do nothing;

    -- Marquer la proposition comme approuvée
    update command_proposals
      set status = 'approved',
          reviewed_at = now(),
          reviewed_by = admin_id
      where id = proposal_id;

    return jsonb_build_object('status', 'success', 'message', 'Commande ajoutée au catalogue');
  end;
$$;

-- Fonction pour rejeter une proposition (admin seulement)
create or replace function reject_command_proposal(
  proposal_id uuid,
  admin_id uuid,
  notes text default null
)
  returns jsonb language plpgsql
as $$
  begin
    update command_proposals
      set status = 'rejected',
          reviewed_at = now(),
          reviewed_by = admin_id,
          admin_notes = notes
      where id = proposal_id;

    return jsonb_build_object('status', 'success', 'message', 'Proposition rejetée');
  end;
$$;

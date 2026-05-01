"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

interface CommandEntry {
  id?: string;
  command: string;
  xp_awarded?: number;
  discovered_at?: string;
  validated?: boolean;
}

export default function SlidingInventoryPanel() {
  const [open, setOpen] = useState(false);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [commands, setCommands] = useState<CommandEntry[]>([]);

  useEffect(() => {
    let progressSub: ReturnType<typeof supabase.channel> | null = null;
    let commandsSub: ReturnType<typeof supabase.channel> | null = null;

    async function loadData() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // initial fetch of progress
      const { data: prog } = await supabase
        .from("user_progress")
        .select("xp,level")
        .eq("user_id", user.id)
        .single();
      if (prog) {
        setXp(prog.xp || 0);
        setLevel(prog.level || 1);
      }

      // load every discovered command (validated or not)
      const { data: cmds } = await supabase
        .from("user_commands")
        .select("id,command,xp_awarded,discovered_at,validated")
        .eq("user_id", user.id);
      if (cmds) setCommands(cmds as CommandEntry[]);

      // realtime updates
      progressSub = supabase
        .channel(`public:user_progress_uid=eq.${user.id}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "user_progress", filter: `user_id=eq.${user.id}` },
          (payload) => {
            setXp(payload.new.xp);
            setLevel(payload.new.level);
          }
        )
        .subscribe();

      commandsSub = supabase
        .channel(`public:user_commands_uid=eq.${user.id}`)
        // listen for new commands as well as updates (validation flag)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "user_commands", filter: `user_id=eq.${user.id}` },
          (payload) => {
            setCommands((c) => [...c, payload.new as CommandEntry]);
          }
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "user_commands", filter: `user_id=eq.${user.id}` },
          (payload) => {
            setCommands((c) =>
              c.map((cmd) => (cmd.id === payload.new.id ? (payload.new as CommandEntry) : cmd))
            );
          }
        )
        .subscribe();
    }

    loadData();

    // also refresh when authentication state changes (user logs in/out after mount)
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        loadData();
      } else {
        // clear data when logged out
        setXp(0);
        setLevel(1);
        setCommands([]);
      }
    });

    return () => {
      if (progressSub) supabase.removeChannel(progressSub);
      if (commandsSub) supabase.removeChannel(commandsSub);
      if (authListener?.subscription) {
        authListener.subscription.unsubscribe();
      }
    };
  }, []);

  return (
    <div
      className="sliding-inventory-panel"
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        height: "100%",
        width: "260px",
        background: "#fff",
        boxShadow: "-2px 0 8px rgba(0,0,0,0.15)",
        transform: open ? "translateX(0)" : "translateX(100%)",
        transition: "transform 0.3s ease-in-out",
        padding: "1rem",
        zIndex: 1000,
      }}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          position: "absolute",
          left: "-40px",
          top: "20px",
          width: "36px",
          height: "36px",
          borderRadius: "50%",
          border: "none",
          background: "#0070f3",
          color: "#fff",
          cursor: "pointer",
        }}
      >
        {open ? "×" : "☰"}
      </button>
      <h3>Progression</h3>
      <p>XP : {xp}</p>
      <p>Niveau : {level}</p>
      <hr />
      <h4>Commandes découvertes</h4>
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {commands.map((c) => (
          <li key={c.id || c.command} style={{ marginBottom: "0.5rem" }}>
            {c.command}{' '}
            {c.validated ? (
              c.xp_awarded ? `(+${c.xp_awarded})` : '(validée)'
            ) : (
              <em style={{ color: '#666' }}>(trouvée)</em>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

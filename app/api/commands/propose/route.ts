import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';

export async function POST(req: Request) {
  try {
    const { command, description, suggested_xp_value, suggested_category, suggested_difficulty } = await req.json();

    // Validation
    if (typeof command !== 'string' || command.length === 0) {
      return NextResponse.json({ error: 'command required' }, { status: 400 });
    }

    // Vérifier l'authentification
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'not authenticated' }, { status: 401 });
    }

    // Appeler la fonction RPC pour proposer la commande
    const { data, error } = await supabase.rpc('propose_command', {
      uid: user.id,
      cmd: command,
      desc: description || null,
      suggested_xp: suggested_xp_value || 5,
      category_name: suggested_category || null,
      difficulty_level: suggested_difficulty || 1,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data);
  } catch (e) {
    console.error('propose command exception', e);
    return NextResponse.json({ error: 'internal error' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';

export async function POST(req: Request) {
  try {
    const { command } = await req.json();
    if (typeof command !== 'string' || command.length === 0) {
      return NextResponse.json({ error: 'command required' }, { status: 400 });
    }

    // supabase server-side auth
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'not authenticated' }, { status: 401 });
    }

    const { data, error } = await supabase.rpc('validatecommand', {
      uid: user.id,
      cmd: command,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data);
  } catch (e) {
    console.error('validate command exception', e);
    return NextResponse.json({ error: 'internal error' }, { status: 500 });
  }
}

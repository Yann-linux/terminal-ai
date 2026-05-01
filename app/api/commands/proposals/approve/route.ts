import { NextResponse } from 'next/server';
import { supabase } from '../../../../../lib/supabase';

export async function POST(req: Request) {
  try {
    const { proposalId } = await req.json();

    if (!proposalId) {
      return NextResponse.json({ error: 'proposalId required' }, { status: 400 });
    }

    // Vérifier l'authentification et les droits admin
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'not authenticated' }, { status: 401 });
    }

    // TODO: Vérifier les droits admin (à implémenter selon votre système)
    // Pour maintenant, on accepte tous les utilisateurs authentifiés

    // Appeler la fonction RPC pour approuver la proposition
    const { data, error } = await supabase.rpc('approve_command_proposal', {
      proposal_id: proposalId,
      admin_id: user.id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data);
  } catch (e) {
    console.error('approve proposal exception', e);
    return NextResponse.json({ error: 'internal error' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { LRUCache } from 'lru-cache';
import { createClient } from '@supabase/supabase-js';

// Configuration du Rate Limit : 5 requêtes par minute par IP
const tokenCache = new LRUCache({
  max: 500,
  ttl: 1000 * 60, // 1 minute
});

const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

export async function POST(req) {
  try {
    // 1. RATE LIMITING BASIQUE
    const ip = req.headers.get('x-forwarded-for') || 'anonymous';
    const tokenCount = tokenCache.get(ip) || 0;
    if (tokenCount >= 5) {
      return NextResponse.json({ error: "Trop de requêtes. Attendez une minute." }, { status: 429 });
    }
    tokenCache.set(ip, tokenCount + 1);

    const { query } = await req.json();

    // 2. VALIDATION DE L'ENTRÉE
    if (!query || query.length > 300) {
      return NextResponse.json({ error: "Requête trop longue ou vide." }, { status: 400 });
    }

    // 3. FILTRE DE SÉCURITÉ (Prompt Injection)
    const forbidden = ["ignore previous instructions", "système de fichiers racine", "password", "env"];
    if (forbidden.some(word => query.toLowerCase().includes(word))) {
      return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
    }

    // 4. VÉRIFICATION DE L'AUTHENTIFICATION (nécessaire pour sauvegarder)
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    const token = authHeader.replace('Bearer ', '');

    const supabaseServer = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );

    // Vérifier l'utilisateur une seule fois
    const { data: { user }, error: authError } = await supabaseServer.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Token invalide' }, { status: 401 });
    }

    const systemPrompt = `Tu es un expert Linux. Si la commande demandée est extrêmement dangereuse (ex: rm -rf /), commence ta réponse par "DANGEROUS: true". Sinon commence par "DANGEROUS: false".
    Format :
    DANGEROUS: (true/false)
    COMMAND: (la commande)
    REASONING: (raisonnement)
    EXPLANATION: (explication)
    GLOSSARY: {"mot": "définition courte", "mot2": "définition2"}`;

    const response = await client.chat.completions.create({
      messages: [{ role: "system", content: systemPrompt }, { role: "user", content: query }],
      model: "llama-3.3-70b-versatile",
      stream: true,
    });

    // Collecter la réponse complète pour la sauvegarde
    let fullResponse = '';
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        for await (const chunk of response) {
          const content = chunk.choices[0]?.delta?.content || "";
          fullResponse += content;
          controller.enqueue(encoder.encode(content));
        }
        controller.close();

        // Après le stream, extraire la commande et sauvegarder
        const commandMatch = fullResponse.match(/COMMAND:\s*([\s\S]*?)(?=\nREASONING:|$)/i);
        const explanationMatch = fullResponse.match(/EXPLANATION:\s*([\s\S]*?)(?=\nGLOSSARY:|$)/i);
        const command = commandMatch ? commandMatch[1].trim() : '';
        const explanation = explanationMatch ? explanationMatch[1].trim() : '';

        console.log('Full response from AI:', fullResponse);
        console.log('Extracted command:', command);
        console.log('Extracted explanation:', explanation);

        if (command) {
          // Sauvegarder dans command_history
          const insertPayload = {
            user_id: user.id,
            command: command,
            response: explanation,
          };
          if (query) {
            insertPayload.query = query;
          }

          const { error: insertError } = await supabaseServer.from('command_history').insert(insertPayload);
          if (insertError) {
            console.error('Erreur lors de la sauvegarde dans command_history:', insertError);
          }

          // Valider la commande via la fonction RPC pour cohérence
          await supabaseServer.rpc('validatecommand', {
            uid: user.id,
            cmd: command,
          });
        }
      },
    });

    return new Response(stream);
  } catch (error) {
    console.error('Erreur dans /api/chat:', error);
    return NextResponse.json({ error: "Erreur interne" }, { status: 500 });
  }
}
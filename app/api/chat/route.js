import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { LRUCache } from 'lru-cache';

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

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        for await (const chunk of response) {
          controller.enqueue(encoder.encode(chunk.choices[0]?.delta?.content || ""));
        }
        controller.close();
      },
    });

    return new Response(stream);
  } catch (e) {
    return NextResponse.json({ error: "Erreur" }, { status: 500 });
  }
}
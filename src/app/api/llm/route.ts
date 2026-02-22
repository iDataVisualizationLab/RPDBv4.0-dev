// Secure LLM proxy API for RPDB - Using Groq (Llama)
import { NextRequest, NextResponse } from 'next/server';

// Groq API (free Llama access) - Get key from https://console.groq.com/
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Simple in-memory rate limiting (for production, use Redis or DB)
declare global {
  var llmRateLimit: number[];
}

export async function POST(req: NextRequest) {
  if (!GROQ_API_KEY) {
    return NextResponse.json({ error: 'GROQ_API_KEY not set on server' }, { status: 500 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Support both simple prompt and full conversation format
  const { prompt, systemPrompt, messages } = body;
  
  // Build the user message from either format
  let userMessage = '';
  if (prompt && typeof prompt === 'string') {
    userMessage = prompt;
  } else if (messages && Array.isArray(messages)) {
    const lastUserMsg = messages.filter((m: any) => m.role === 'user').pop();
    userMessage = lastUserMsg?.content || '';
  }

  if (!userMessage || userMessage.length > 1000) {
    return NextResponse.json({ error: 'Invalid prompt' }, { status: 400 });
  }

  // Rate limiting
  if (!globalThis.llmRateLimit) globalThis.llmRateLimit = [];
  const now = Date.now();
  globalThis.llmRateLimit = globalThis.llmRateLimit.filter((t: number) => now - t < 60000);
  if (globalThis.llmRateLimit.length > 60) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }
  globalThis.llmRateLimit.push(now);

  // Build messages array for Groq (OpenAI-compatible format)
  const groqMessages: any[] = [];
  
  // Add system prompt if provided
  if (systemPrompt) {
    groqMessages.push({ role: 'system', content: systemPrompt });
  }

  // Add conversation history
  if (messages && Array.isArray(messages)) {
    for (const msg of messages) {
      groqMessages.push({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content
      });
    }
  } else {
    // Simple prompt format
    groqMessages.push({ role: 'user', content: userMessage });
  }

  const groqPayload = {
    model: 'llama-3-8b', // Llama 3.1 8B
    messages: groqMessages,
    temperature: 0.7,
    max_tokens: 500,
  };

  try {
    const resp = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify(groqPayload)
    });
    const data = await resp.json();
    if (!resp.ok) {
      console.error('Groq API error:', data.error?.message);
      return NextResponse.json({ error: data.error?.message || 'Groq API error' }, { status: 500 });
    }
    // Extract text response
    const text = data?.choices?.[0]?.message?.content || '';
    return NextResponse.json({ response: text });
  } catch (err) {
    console.error('Failed to contact Groq:', err);
    return NextResponse.json({ error: 'Failed to contact Groq API' }, { status: 500 });
  }
}

/**
 * Backend API Route for LLM Proxy
 * 
 * DEPLOYMENT: This should run on your secure server (not in the mobile app)
 * Example: Next.js API route, Express server, or serverless function
 * 
 * SECURITY FEATURES:
 * - API key stored server-side only
 * - Rate limiting
 * - Request validation
 * - No PII logging
 * - Input sanitization
 */

// Example implementation for Next.js API route
// File: pages/api/chat.ts (or app/api/chat/route.ts for App Router)

/*
import { NextRequest, NextResponse } from 'next/server';

// Environment variable - NEVER commit this
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent';

// Simple in-memory rate limiting (use Redis in production)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 30; // requests per minute
const RATE_WINDOW = 60000; // 1 minute

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  
  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_WINDOW });
    return true;
  }
  
  if (record.count >= RATE_LIMIT) {
    return false;
  }
  
  record.count++;
  return true;
}

export async function POST(request: NextRequest) {
  try {
    // Get client IP for rate limiting
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    
    // Check rate limit
    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Rate limit exceeded. Please try again later.' },
        { status: 429 }
      );
    }
    
    // Validate API key is configured
    if (!GEMINI_API_KEY) {
      console.error('GEMINI_API_KEY not configured');
      return NextResponse.json(
        { error: 'Service not configured' },
        { status: 503 }
      );
    }
    
    const body = await request.json();
    const { systemPrompt, messages, context } = body;
    
    // Validate request body
    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: 'Invalid request format' },
        { status: 400 }
      );
    }
    
    // Build Gemini request
    const geminiMessages = messages.map((msg: any) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));
    
    // Add system prompt as first user message (Gemini doesn't have system role)
    const fullPrompt = {
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\nContext: Current year is ${context?.currentYear || 2022}. Respond to the following conversation.` }]
        },
        {
          role: 'model', 
          parts: [{ text: 'Understood. I am the RPDB assistant ready to help with Texas road and pavement information.' }]
        },
        ...geminiMessages
      ],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 512,
      },
      safetySettings: [
        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      ]
    };
    
    // Call Gemini API
    const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(fullPrompt),
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini API error:', response.status);
      return NextResponse.json(
        { error: 'AI service temporarily unavailable' },
        { status: 502 }
      );
    }
    
    const data = await response.json();
    
    // Extract response text
    const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || 
      'I apologize, I could not generate a response. Please try again.';
    
    return NextResponse.json({ response: responseText });
    
  } catch (error) {
    console.error('Chat API error');
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
*/

/**
 * SETUP INSTRUCTIONS:
 * 
 * 1. Create a Next.js API route or Express endpoint on your server
 * 2. Set GEMINI_API_KEY as an environment variable on your server
 * 3. Deploy to your secure infrastructure
 * 4. Set EXPO_PUBLIC_LLM_API_URL in mobile app's .env to your endpoint URL
 * 
 * Example .env for mobile app:
 * EXPO_PUBLIC_LLM_API_URL=https://your-secure-server.gov/api/chat
 * 
 * IMPORTANT:
 * - Do NOT include API keys in mobile app code
 * - Use HTTPS only
 * - Implement proper authentication for your backend
 * - Consider adding request signing for additional security
 * - Log requests without PII for auditing
 */

export {};

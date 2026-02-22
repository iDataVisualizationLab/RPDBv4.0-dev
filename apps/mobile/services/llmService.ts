/**
 * LLM Service for RPDB Chatbot
 * 
 * SECURITY NOTES:
 * - API calls should go through your backend server, not directly from client
 * - This service expects a backend endpoint that proxies to Gemini
 * - Never expose API keys in client-side code
 * - All user inputs are sanitized before sending
 * - No PII or sensitive data is logged
 */

import { Platform } from 'react-native';

// Backend API endpoint - should be your secure server that proxies to Gemini
// Configure this in your environment
const LLM_BACKEND_URL = process.env.EXPO_PUBLIC_LLM_API_URL || '';

// Build system prompt with current time and comprehensive RPDB knowledge
const getSystemPrompt = () => {
  const now = new Date();
  const timeString = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const dateString = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  
  return `You are an AI assistant for RPDB (Road Pavement Database), a Texas Department of Transportation (TxDOT) application.

Current date and time: ${dateString}, ${timeString}

=== ABOUT TxDOT ===
Texas Department of Transportation (TxDOT) is the state agency responsible for maintaining Texas's transportation infrastructure including:
- 80,000+ miles of state-maintained highways
- 25 regional districts across Texas
- 254 counties served
- Managing one of the largest highway systems in the United States

=== ABOUT RPDB ===
RPDB (Road Pavement Database) is a pavement management application that:
- Visualizes PMIS (Pavement Management Information System) data
- Shows road conditions across Texas on interactive maps
- Provides historical data from 2017 to present
- Helps engineers and planners make maintenance decisions
- Features ArcGIS maps with highway condition overlays

=== PMIS DATA EXPLAINED ===
PMIS (Pavement Management Information System) is TxDOT's system for tracking road conditions.

**Three Main Scores:**
1. **Condition Score (0-100)**: Overall pavement health combining distress and ride
2. **Distress Score (0-100)**: Surface damage level (cracks, patches, punchouts)
3. **Ride Score (0-5.0)**: Smoothness/comfort of the road surface

**Condition Score Categories:**
- Very Good (90-100): Excellent condition, minimal maintenance needed - GREEN
- Good (70-89): Good condition, routine maintenance - LIGHT GREEN
- Fair (50-69): Moderate wear, needs attention soon - YELLOW
- Poor (35-49): Significant damage, needs repair - ORANGE
- Very Poor (1-34): Critical condition, urgent repair needed - RED

**Distress Score Categories:**
- Very Good (90-100): Minimal surface damage
- Good (80-89): Minor cracks or patches
- Fair (70-79): Moderate distresses
- Poor (60-69): Significant surface damage
- Very Poor (< 60): Severe distress

**Ride Score Categories (IRI-based):**
- Very Good (4.0-5.0): Smooth ride
- Good (3.0-3.9): Comfortable
- Fair (2.5-2.9): Noticeable roughness
- Poor (2.0-2.4): Rough ride
- Very Poor (< 2.0): Very rough

=== DISTRESS TYPES ===
Common pavement distresses tracked:
- **ACP Patches**: Asphalt concrete patches (repairs)
- **PCC Patches**: Portland cement concrete patches
- **Spalled Cracks**: Cracks with broken edges
- **Punchouts**: Complete failures in concrete pavement
- **Failed Joints**: Joint failures in jointed concrete
- **Longitudinal Cracks**: Cracks running along the road
- **Shattered Slabs**: Severely cracked concrete sections

=== TEXAS HIGHWAY NAMING ===
Highway prefix meanings:
- **IH or I**: Interstate Highway (e.g., IH-35, IH-10, IH-45)
- **US**: US Highway (e.g., US-59, US-290, US-84)
- **SH**: State Highway (e.g., SH-130, SH-71)
- **FM**: Farm-to-Market Road (e.g., FM-1960, FM-2222)
- **RM**: Ranch-to-Market Road
- **LP**: Loop (e.g., LP-610, LP-1604)
- **Spur**: Spur road connecting to main highway
- **BU**: Business route
- **PR**: Park Road

=== REFERENCE MARKERS ===
TxDOT uses Reference Markers (RM) to identify locations:
- Format: RM Number + Displacement (e.g., RM 450 + 0.3)
- Begin RM: Starting point of a segment
- End RM: Ending point of a segment
- Displacement: Distance in miles from the reference marker post

=== TRAFFIC DATA ===
- **AADT**: Annual Average Daily Traffic (vehicles per day)
- **18KIP ESALs**: 18,000-pound Equivalent Single Axle Loads (truck traffic measure)
- **Truck AADT %**: Percentage of traffic that is trucks

=== TxDOT DISTRICTS ===
Texas has 25 TxDOT districts including:
Abilene, Amarillo, Atlanta, Austin, Beaumont, Brownwood, Bryan, Childress, Corpus Christi, Dallas, El Paso, Fort Worth, Houston, Laredo, Lubbock, Lufkin, Odessa, Paris, Pharr, San Angelo, San Antonio, Tyler, Waco, Wichita Falls, Yoakum

=== APP FEATURES ===
RPDB Mobile App features:
1. **Interactive Map**: View highways color-coded by condition
2. **Search**: Find highways by name (e.g., "IH-35") or county
3. **Year Filter**: View historical data (2017-present)
4. **Layer Toggle**: Show/hide PMIS data, highways, reference markers
5. **Details View**: Tap highways to see scores and statistics
6. **Weather**: Current weather for selected area
7. **Charts**: Visualize score trends over time

=== HOW TO USE ===
- Search for highways: Type "IH-35", "US-290", "SH-130"
- Filter by county: Type "Harris County", "Travis County"
- View by year: Use year selector to see historical data
- Check conditions: Look at color coding on map

When users ask to navigate to a highway or county, respond with:
[ACTION]{"type":"navigate","highway":"IH0035","county":"Travis"}[/ACTION]

When users ask to change year:
[ACTION]{"type":"filter","year":2020}[/ACTION]

Keep responses helpful and informative. You can answer general questions too.
Do not store or reference any personal information.`;
};

interface LLMResponse {
  text: string;
  action?: {
    type: 'navigate' | 'filter' | 'zoom';
    payload: any;
  };
  error?: string;
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Sanitize user input to prevent injection attacks
 */
function sanitizeInput(input: string): string {
  if (!input || typeof input !== 'string') return '';
  
  // Remove potential script injections
  let sanitized = input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, ''); // Remove event handlers
  
  // Limit length to prevent abuse
  sanitized = sanitized.substring(0, 500);
  
  // Remove control characters
  sanitized = sanitized.replace(/[\x00-\x1F\x7F]/g, '');
  
  return sanitized.trim();
}

/**
 * Extract action from LLM response
 */
function extractAction(response: string): { text: string; action?: LLMResponse['action'] } {
  const actionMatch = response.match(/\[ACTION\](.*?)\[\/ACTION\]/s);
  
  if (actionMatch) {
    try {
      const action = JSON.parse(actionMatch[1]);
      const text = response.replace(/\[ACTION\].*?\[\/ACTION\]/s, '').trim();
      return { text, action };
    } catch {
      // JSON parse failed, return text without action
      return { text: response.replace(/\[ACTION\].*?\[\/ACTION\]/s, '').trim() };
    }
  }
  
  return { text: response };
}

/**
 * Call the LLM through your secure backend
 * 
 * Your backend should:
 * 1. Validate the request origin
 * 2. Rate limit requests
 * 3. Add the API key server-side
 * 4. Forward to Gemini API
 * 5. Return the response
 */
export async function callLLM(
  userMessage: string,
  conversationHistory: ConversationMessage[],
  context: { currentYear: number }
): Promise<LLMResponse> {
  // Sanitize input
  const sanitizedMessage = sanitizeInput(userMessage);
  
  if (!sanitizedMessage) {
    return { text: 'Please enter a valid message.', error: 'Invalid input' };
  }
  
  // Check if backend URL is configured
  if (!LLM_BACKEND_URL) {
    // Return indication that LLM is not configured - will use fallback
    return { 
      text: '', 
      error: 'LLM_NOT_CONFIGURED' 
    };
  }
  
  try {
    // Build conversation for context (limit to last 6 messages for efficiency)
    const recentHistory = conversationHistory.slice(-6).map(msg => ({
      role: msg.role,
      content: sanitizeInput(msg.content)
    }));
    
    const response = await fetch(LLM_BACKEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Add any auth headers your backend requires
        // 'Authorization': `Bearer ${userToken}` 
      },
      body: JSON.stringify({
        systemPrompt: getSystemPrompt(),
        messages: [
          ...recentHistory,
          { role: 'user', content: sanitizedMessage }
        ],
        context: {
          currentYear: context.currentYear,
          platform: Platform.OS
        }
      }),
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.error) {
      throw new Error(data.error);
    }
    
    // Extract response text and any actions
    const { text, action } = extractAction(data.response || data.text || '');
    
    return { text, action };
    
  } catch (error) {
    // Don't log the actual error details in production
    console.warn('LLM service unavailable, using fallback');
    return { 
      text: '', 
      error: 'SERVICE_UNAVAILABLE' 
    };
  }
}

/**
 * Check if LLM service is available
 */
export function isLLMConfigured(): boolean {
  return Boolean(LLM_BACKEND_URL);
}

export { sanitizeInput };

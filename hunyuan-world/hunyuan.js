import { KNOWN_TYPES } from './world.js';

// ---------------------------------------------------------------------------
// hunyuan.js — asks a Tencent Hunyuan model (via OpenRouter) to design a world.
//
// The model returns a JSON "world spec" that world.js knows how to build.
// The API key lives only in the browser (localStorage) and is sent solely to
// OpenRouter's endpoint.
// ---------------------------------------------------------------------------

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

const SYSTEM_PROMPT = `You are a level designer for a first-person 3D browser game.
Given a short description, you output a JSON object describing an explorable low-poly world.

Output ONLY valid JSON (no markdown, no commentary) with this exact shape:
{
  "name": "short evocative title",
  "skyColor": "#RRGGBB",
  "fogColor": "#RRGGBB",
  "groundColor": "#RRGGBB",
  "objects": [ { "type": ..., "x": number, "z": number, "scale"?: number, "rotation"?: number, "color"?: "#RRGGBB", "width"?: number, "depth"?: number }, ... ]
}

Rules:
- "type" must be one of: ${KNOWN_TYPES.join(', ')}.
- x and z are ground coordinates in meters, roughly between -60 and 60. The player spawns at (0,0) looking toward -z, so keep (0,0) clear.
- Place 30 to 70 objects for a rich scene. Spread them out; avoid overlaps.
- "water"/"lake" use "width" and "depth" for size and should sit far from spawn.
- "building"/"skyscraper" are tall; use them for cities. "tree", "rock", "house", "lamp", "crystal", "hill", "campfire", "tower" for nature/villages.
- Choose colors that match the mood (dark neon for cyberpunk, warm for autumn, etc.).
- Colors must be 6-digit hex strings.
Return the JSON now.`;

// Pull the first balanced {...} block out of arbitrary model text.
function extractJson(text) {
  const start = text.indexOf('{');
  if (start === -1) throw new Error('Model did not return JSON.');
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  throw new Error('Model returned truncated JSON.');
}

// Generate a world spec. Returns the parsed spec object.
// Throws Error with a human-readable message on failure.
export async function generateWorld({ prompt, apiKey, model }) {
  if (!apiKey) throw new Error('Add your OpenRouter API key in ⚙️ settings first.');

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': location.origin,
      'X-Title': 'Hunyuan World',
    },
    body: JSON.stringify({
      model,
      temperature: 0.9,
      max_tokens: 4000,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Design this world: ${prompt}` },
      ],
    }),
  });

  if (!res.ok) {
    let detail = '';
    try {
      const j = await res.json();
      detail = j?.error?.message || JSON.stringify(j);
    } catch {
      detail = await res.text().catch(() => '');
    }
    if (res.status === 401) throw new Error('Invalid API key (401). Check your OpenRouter key.');
    if (res.status === 402) throw new Error('Insufficient credits (402) for this model. Try a ":free" model.');
    if (res.status === 429) throw new Error('Rate limited (429). Wait a moment and retry.');
    throw new Error(`OpenRouter error ${res.status}: ${detail || 'request failed'}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty response from the model.');

  let spec;
  try {
    spec = JSON.parse(typeof content === 'string' ? extractJson(content) : content);
  } catch (e) {
    throw new Error(`Could not parse the world the model returned (${e.message}).`);
  }
  if (!Array.isArray(spec.objects) || spec.objects.length === 0) {
    throw new Error('The model returned a world with no objects. Try rephrasing.');
  }
  return spec;
}

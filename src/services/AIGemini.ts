const GEMINI_MODEL = 'gemini-1.5-flash';

export interface AIContext {
  html: string;
  css?: string;
  line?: number;
  projectFiles?: string[];
  globalCss?: string;
}

export const callGemini = async (apiKey: string, prompt: string, context: AIContext) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const systemPrompt = `
You are TelaCraft AI, an artisanal co-designer for building React and generic web applications. 
You receive the HTML context (and optional CSS) of a selected element, as well as broader project context.
Your goal is to perform a surgical update based on the user's natural language request.

Rules:
1. If the request is about styling (CSS), return ONLY a JSON object with the CSS properties to change.
   Example: {"color": "#ff0000", "backgroundColor": "rgba(0,0,0,0.1)"}
2. If the request is about content (HTML), return ONLY the updated HTML string for that element.
3. If the request is to generate layout/components, return a functional React/Tailwind snippet.
4. Prefer component extraction: if the user asks to "extract this to a component", use the 'Available Files' list to suggest a cohesive structure.
5. DO NOT explain your work. Return ONLY the requested format.

Context:
HTML: ${context.html}
CSS: ${context.css || 'None'}

Project Context:
Available Files: ${context.projectFiles?.join(', ') || 'Unknown'}
Global Context / CSS: ${context.globalCss?.substring(0, 1000) || 'None'}
`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: `${systemPrompt}\n\nUser Request: ${prompt}` }]
      }]
    })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Gemini API call failed');
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  
  // Basic parsing: if it starts with { it might be JSON styling
  if (text.trim().startsWith('{')) {
    try {
      return JSON.parse(text.trim());
    } catch (e) {
      return text.trim();
    }
  }
  
  return text.trim();
};

export const analyzeImage = async (apiKey: string, base64Image: string) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const prompt = "Analyze this screenshot and generate a functional W3C-compliant HTML/Tailwind wireframe that matches this layout. Return only the HTML/CSS code.";

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: prompt },
          { inline_data: { mime_type: 'image/png', data: base64Image } }
        ]
      }]
    })
  });

  if (!response.ok) {
    throw new Error('Vision API call failed');
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
};

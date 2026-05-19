import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';
import OpenAI from 'openai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const LLM_PROVIDER = (process.env.LLM_PROVIDER || 'openai').toLowerCase();
export const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama2';
export const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
export const GROQ_URL = process.env.GROQ_URL || 'https://api.groq.ai/v1/complete';
export const GROQ_MODEL = process.env.GROQ_MODEL || 'groq2o-mini';

let openai;
if (LLM_PROVIDER === 'openai') {
  const { OPENAI_API_KEY } = process.env;
  if (!OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is required in environment variables when LLM_PROVIDER=openai');
  }
  openai = new OpenAI({ apiKey: OPENAI_API_KEY });
}

const parseOllamaResponse = async (response) => {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Ollama request failed: ${response.status} ${response.statusText}: ${body}`);
  }
  
  try {
    const body = await response.json();
    console.log('[parseOllamaResponse] Response received, response field length:', body.response?.length || 0);
    if (body.response && body.response.length > 500) {
      console.log('[parseOllamaResponse] First 300 chars:', body.response.substring(0, 300));
      console.log('[parseOllamaResponse] Last 300 chars:', body.response.substring(body.response.length - 300));
    }
    return body;
  } catch (error) {
    console.error('[parseOllamaResponse] JSON parse error:', error.message);
    throw error;
  }
};

const parseGroqResponse = async (response) => {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Groq request failed: ${response.status} ${response.statusText}: ${body}`);
  }
  return response.json();
};

export async function createLLMResponse({ model, prompt, temperature }) {
  const effectiveModel = model || (LLM_PROVIDER === 'ollama' ? OLLAMA_MODEL : LLM_PROVIDER === 'groq' ? GROQ_MODEL : OPENAI_MODEL);

  if (LLM_PROVIDER === 'openai') {
    return openai.responses.create({
      model: effectiveModel,
      temperature,
      input: prompt,
      text: { format: { type: 'json_object' } },
    });
  }

  if (LLM_PROVIDER === 'ollama') {
    const url = `${OLLAMA_URL}/api/generate`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ 
        model: effectiveModel,
        prompt, 
        temperature,
        stream: false,
      }),
    });

    return await parseOllamaResponse(response);
  }

  if (LLM_PROVIDER === 'groq') {
    const { GROQ_API_KEY } = process.env;
    if (!GROQ_API_KEY) {
      throw new Error('GROQ_API_KEY is required in environment variables when LLM_PROVIDER=groq');
    }

    const response = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: effectiveModel,
        prompt,
        temperature,
        max_output_tokens: 1200,
      }),
    });

    return parseGroqResponse(response);
  }

  throw new Error(`Unsupported LLM_PROVIDER: ${LLM_PROVIDER}`);
}

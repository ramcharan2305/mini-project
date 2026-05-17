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
  return response.json();
};

export async function createLLMResponse({ model, prompt, temperature }) {
  const effectiveModel = model || (LLM_PROVIDER === 'ollama' ? OLLAMA_MODEL : OPENAI_MODEL);

  if (LLM_PROVIDER === 'openai') {
    return openai.responses.create({
      model: effectiveModel,
      temperature,
      input: prompt,
      text: { format: { type: 'json_object' } },
    });
  }

  if (LLM_PROVIDER === 'ollama') {
    const url = new URL(`${OLLAMA_URL}/completions`);
    url.searchParams.set('model', effectiveModel);

    const response = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt, temperature, max_tokens: 1200 }),
    });

    return parseOllamaResponse(response);
  }

  throw new Error(`Unsupported LLM_PROVIDER: ${LLM_PROVIDER}`);
}

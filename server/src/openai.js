import OpenAI from 'openai';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { OPENAI_API_KEY } = process.env;
if (!OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is required in environment variables');
}

const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

export default openai;

# LearnAI Backend

A production-ready Node.js + Express backend for LearnAI. This service powers roadmap generation, topic explanations, quiz generation, and progress persistence for the React frontend.

## Tech stack

- Node.js 20+ with ES Modules
- Express 4
- MongoDB with Mongoose 8
- OpenAI SDK (`openai`) and optional local Ollama support
- Zod for request validation
- `cors`, `dotenv`, `morgan`
- `nodemon` for development

## Setup

1. Open a terminal in `server/`.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy the environment example:

   ```bash
   copy .env.example .env
   ```

4. Fill in `.env`:

   - `PORT`: API port (default `4000`)
   - `MONGO_URI`: MongoDB connection string
   - `OPENAI_API_KEY`: OpenAI API key (if using OpenAI)
   - `LLM_PROVIDER`: `openai` or `ollama`
   - `OLLAMA_URL`: Ollama local API URL (default `http://127.0.0.1:11434`)
   - `OLLAMA_MODEL`: Ollama model name (default `llama2`)
   - `OPENAI_MODEL`: OpenAI model name (default `gpt-4o-mini`)
   - `FRONTEND_ORIGIN`: Frontend origin, e.g. `http://localhost:8080`

## Running locally

- Development mode:

  ```bash
  npm run dev
  ```

- Production mode:

  ```bash
  npm start
  ```

The server will start at `http://localhost:4000` by default.

## API endpoints

### `POST /api/roadmap`

Request body:

```json
{
  "topic": "Machine Learning",
  "level": "beginner",
  "goal": "academics"
}
```

Response: array of exactly 5 roadmap steps.

### `POST /api/topic-explanation`

Request body:

```json
{
  "step": { /* RoadmapStep */ },
  "parentTopic": "Machine Learning"
}
```

Response: array of TopicContent objects, one per `step.topics[]`.

### `POST /api/quiz`

Request body:

```json
{
  "step": { /* RoadmapStep */ },
  "parentTopic": "Machine Learning"
}
```

Response: array of exactly 5 multiple-choice questions.

### `POST /api/progress`

Request body:

```json
{
  "deviceId": "abc-123",
  "stepId": 2,
  "score": 80
}
```

Response:

```json
{ "ok": true }
```

If `deviceId` is missing, the server stores progress under `anonymous`.

## Example curl commands

```bash
curl -X POST http://localhost:4000/api/roadmap \
  -H "Content-Type: application/json" \
  -d '{"topic":"Machine Learning","level":"beginner","goal":"academics"}'

curl -X POST http://localhost:4000/api/topic-explanation \
  -H "Content-Type: application/json" \
  -d '{"step":{"id":1,"title":"Foundations: Machine Learning","description":"Build a strong base...","status":"unlocked","topics":["What is ML?","History & motivation","Core vocabulary"]},"parentTopic":"Machine Learning"}'

curl -X POST http://localhost:4000/api/quiz \
  -H "Content-Type: application/json" \
  -d '{"step":{"id":1,"title":"Foundations: Machine Learning","description":"Build a strong base...","status":"unlocked","topics":["What is ML?","History & motivation","Core vocabulary"]},"parentTopic":"Machine Learning"}'

curl -X POST http://localhost:4000/api/progress \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"abc-123","stepId":2,"score":80}'
```

## Pointing the frontend at this backend

In the React project root (`brainspark-frontend/`), create or update `.env` with:

```env
VITE_API_BASE_URL=http://localhost:4000
```

Then restart the Vite server.

## Swapping OpenAI for another LLM

This backend now supports both OpenAI and local Ollama models via `server/src/llm.js`.

To use a local Ollama model:

1. Install Ollama on your machine.
2. Run your chosen model locally, for example:

   ```powershell
   ollama run llama2
   ```

3. In `server/.env`, set:

   ```env
   LLM_PROVIDER=ollama
   OLLAMA_URL=http://127.0.0.1:11434
   OLLAMA_MODEL=llama2
   ```

4. Restart the backend.

The backend will then send prompts to your local Ollama instance and still validate the JSON response with Zod.

The key is to preserve:

- strict prompt structure,
- JSON output from the model,
- Zod validation before returning results.

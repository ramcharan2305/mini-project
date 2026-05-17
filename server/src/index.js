import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import morgan from 'morgan';
import connectWithRetry from './db.js';
import roadmapRouter from './routes/roadmap.js';
import topicExplanationRouter from './routes/topicExplanation.js';
import quizRouter from './routes/quiz.js';
import progressRouter from './routes/progress.js';
import errorHandler from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;
const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:8080';

const allowedOrigins = [frontendOrigin, 'http://localhost:8080'];

app.use(morgan('dev'));
app.use(express.json());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  optionsSuccessStatus: 200,
}));

app.use('/api/roadmap', roadmapRouter);
app.use('/api/topic-explanation', topicExplanationRouter);
app.use('/api/quiz', quizRouter);
app.use('/api/progress', progressRouter);

app.get('/', (req, res) => {
  res.json({ ok: true, message: 'LearnAI backend is running' });
});

app.use(errorHandler);

connectWithRetry();

app.listen(PORT, () => {
  console.log(`LearnAI backend listening on http://localhost:${PORT}`);
});

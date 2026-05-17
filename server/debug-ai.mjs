import './src/openai.js';
import { generateRoadmap } from './src/services/roadmapGenerator.js';
import { getTopicExplanation } from './src/services/explanationGenerator.js';
import { generateQuiz } from './src/services/quizGenerator.js';

async function run() {
  try {
    const roadmap = await generateRoadmap('Machine Learning', 'beginner', 'academics');
    console.log('ROADMAP', JSON.stringify(roadmap, null, 2));
  } catch (error) {
    console.error('ROADMAP ERROR', error);
  }

  try {
    const fakeStep = {
      id: 1,
      title: 'Foundations: Machine Learning',
      description: 'Build a strong base',
      status: 'unlocked',
      topics: ['What is ML?', 'History & motivation', 'Core vocabulary'],
    };
    const topic = await getTopicExplanation(fakeStep, 'Machine Learning');
    console.log('TOPIC', JSON.stringify(topic, null, 2));
  } catch (error) {
    console.error('TOPIC ERROR', error);
  }

  try {
    const fakeStep = {
      id: 1,
      title: 'Foundations: Machine Learning',
      description: 'Build a strong base',
      status: 'unlocked',
      topics: ['What is ML?', 'History & motivation', 'Core vocabulary'],
    };
    const quiz = await generateQuiz(fakeStep, 'Machine Learning');
    console.log('QUIZ', JSON.stringify(quiz, null, 2));
  } catch (error) {
    console.error('QUIZ ERROR', error);
  }
}

run();

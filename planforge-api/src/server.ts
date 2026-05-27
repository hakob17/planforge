import dotenv from 'dotenv';
// Load environment variables early
dotenv.config();

import express from 'express';
import cors from 'cors';
import { authMiddleware } from './middleware/auth';
import plansRouter from './routes/plans';

const app = express();
const port = process.env.PORT || 3001;

// Enable CORS for frontend clients
app.use(cors({
  origin: '*', // Permissive for initial development, lock down if deployed in prod
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Apply Auth Middleware to all API routes
app.use('/api', authMiddleware);

// Register routes
app.use('/api/plans', plansRouter);

// Base endpoints
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

app.get('/', (req, res) => {
  res.send('PlanForge API is running. Interface endpoints are located at /api/plans');
});

// Start server
app.listen(port, () => {
  console.log(`PlanForge API server listening at http://localhost:${port}`);
});

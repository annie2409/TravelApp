// src/index.ts
import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import { initSocket } from './socket';
import authRoutes from './routes/auth';
import tripRoutes from './routes/trips';
import itineraryRoutes from './routes/itinerary';
import chatRoutes from './routes/chat';
import votingRoutes from './routes/voting';
import notificationRoutes from './routes/notifications';
import { errorHandler } from './middleware/errorHandler';
import { authMiddleware } from './middleware/auth';
import placesRoutes from './routes/places';
import placeNotesRoutes from './routes/placeNotes';
import { getFrontendOrigins, isAllowedOrigin } from './lib/env';

const app = express();
const httpServer = createServer(app);

// Initialize Socket.io
initSocket(httpServer);

// Middleware
const allowedOrigins = getFrontendOrigins();

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin, allowedOrigins)) {
      callback(null, true);
      return;
    }

    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/trips', authMiddleware, tripRoutes);
app.use('/api/itinerary', authMiddleware, itineraryRoutes);
app.use('/api/chat', authMiddleware, chatRoutes);
app.use('/api/voting', authMiddleware, votingRoutes);
app.use('/api/notifications', authMiddleware, notificationRoutes);
app.use('/api/places', authMiddleware, placesRoutes);
app.use('/api/places', authMiddleware, placeNotesRoutes);

// Health check
app.get('/health', (_, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

import { connectDbWithRetry } from './lib/prisma';

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, async () => {
  console.log(`🚀 WanderSync backend running on port ${PORT}`);
  await connectDbWithRetry();
});

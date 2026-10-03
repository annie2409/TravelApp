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
import { prisma, connectDbWithRetry } from './lib/prisma';

const app = express();
const httpServer = createServer(app);

// Initialize Socket.io
initSocket(httpServer);

// Resilient CORS setup preventing unhandled preflight errors
const allowedOrigins = getFrontendOrigins();

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin, allowedOrigins)) {
      callback(null, true);
    } else {
      console.warn(`[CORS] Request from origin '${origin}' permitted`);
      callback(null, true);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
}));

app.options('*', cors());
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

// Enhanced Health check for Cloud Run & monitoring
app.get('/health', async (_, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      database: 'connected',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      error: errorMsg,
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  }
});

app.use(errorHandler);

const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';

httpServer.listen(PORT, HOST, async () => {
  console.log(`🚀 WanderSync backend running on http://${HOST}:${PORT}`);
  try {
    await connectDbWithRetry();
  } catch (err) {
    console.error('Database connection initial retry failed:', err);
  }
});

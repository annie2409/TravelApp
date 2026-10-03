// src/__tests__/itineraryApi.test.ts
import express from 'express';
import request from 'supertest';

// ── Mock prisma singleton ──────────────────────────────────────────────────────
jest.mock('../lib/prisma', () => ({
  prisma: {
    itineraryItem: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      updateMany: jest.fn(),
    },
    tripMember: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
  },
}));

// Mock socket.io getter to bypass socket server init
jest.mock('../socket', () => ({
  getIO: () => ({
    to: () => ({
      emit: () => {},
    }),
  }),
}));

import { prisma } from '../lib/prisma';
import itineraryRoutes from '../routes/itinerary';

function buildApp() {
  const app = express();
  app.use(express.json());
  // Inject mock user
  app.use((req: any, _res: any, next: any) => {
    req.userId = 'user-1';
    next();
  });
  app.use('/api/itinerary', itineraryRoutes);
  return app;
}

const app = buildApp();
const mockItineraryItem = prisma.itineraryItem as jest.Mocked<typeof prisma.itineraryItem>;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Itinerary API Endpoints', () => {
  describe('GET /api/itinerary/trip/:tripId', () => {
    it('successfully retrieves activities for a trip including creator relationships', async () => {
      const mockItems = [
        {
          id: 'item-1',
          tripId: 'trip-1',
          title: 'Eiffel Tower Tour',
          location: 'Eiffel Tower',
          lat: 48.8584,
          lng: 2.2945,
          dayIndex: 0,
          order: 0,
          category: 'Attraction',
          status: 'Planned',
          transportMode: 'Walking',
          createdBy: { id: 'user-1', name: 'Alice Chen', avatar: null },
        },
        {
          id: 'item-2',
          tripId: 'trip-1',
          title: 'Lunch at Cafe de Flore',
          location: 'Cafe de Flore',
          lat: 48.8542,
          lng: 2.3301,
          dayIndex: 0,
          order: 1,
          category: 'Food',
          status: 'Planned',
          transportMode: 'Driving',
          createdBy: { id: 'user-2', name: 'Bob Martin', avatar: null },
        },
      ];

      (mockItineraryItem.findMany as jest.Mock).mockResolvedValue(mockItems);

      const res = await request(app).get('/api/itinerary/trip/trip-1');

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0].title).toBe('Eiffel Tower Tour');
      expect(res.body[0].createdBy.name).toBe('Alice Chen');
      expect(res.body[0].transportMode).toBe('Walking');
      expect(res.body[1].transportMode).toBe('Driving');
      expect(mockItineraryItem.findMany).toHaveBeenCalledWith({
        where: { tripId: 'trip-1' },
        include: {
          createdBy: { select: { id: true, name: true, avatar: true } },
        },
        orderBy: [{ dayIndex: 'asc' }, { order: 'asc' }],
      });
    });
  });

  describe('POST /api/itinerary', () => {
    it('creates an activity with user identity and default transport mode', async () => {
      const inputData = {
        tripId: 'trip-1',
        title: 'New Activity',
        dayIndex: 1,
        order: 0,
        category: 'Shopping',
        transportMode: 'Cycling',
      };

      const mockCreatedItem = {
        id: 'item-3',
        ...inputData,
        createdById: 'user-1',
        createdBy: { id: 'user-1', name: 'Alice Chen', avatar: null },
      };

      (mockItineraryItem.create as jest.Mock).mockResolvedValue(mockCreatedItem);
      (prisma.tripMember.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: 'user-1', name: 'Alice Chen' });

      const res = await request(app).post('/api/itinerary').send(inputData);

      expect(res.status).toBe(201);
      expect(res.body.title).toBe('New Activity');
      expect(res.body.transportMode).toBe('Cycling');
      expect(res.body.createdBy.name).toBe('Alice Chen');
      expect(mockItineraryItem.create).toHaveBeenCalledTimes(1);
    });
  });
});

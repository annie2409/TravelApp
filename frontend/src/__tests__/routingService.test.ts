// frontend/src/__tests__/routingService.test.ts
import { parseDurationMinutes, calculateTravelRoute } from '../lib/services/routingService';

describe('routingService', () => {
  describe('parseDurationMinutes', () => {
    it('parses duration text with minutes', () => {
      expect(parseDurationMinutes('≈ 30 min')).toBe(30);
      expect(parseDurationMinutes('42 mins')).toBe(42);
    });

    it('parses duration text with hours and minutes', () => {
      expect(parseDurationMinutes('1 hr 15 mins')).toBe(75);
      expect(parseDurationMinutes('2 hours 10 mins')).toBe(130);
    });

    it('returns null for empty or null text', () => {
      expect(parseDurationMinutes(null)).toBeNull();
      expect(parseDurationMinutes('')).toBeNull();
    });
  });

  describe('calculateTravelRoute', () => {
    it('returns fallback route structure when google maps is unavailable', async () => {
      const origin = { lat: 35.6762, lng: 139.6503 };
      const destination = { lat: 35.6586, lng: 139.7454 };

      const result = await calculateTravelRoute(origin, destination, 'Public Transport');

      expect(result.transportMode).toBe('Public Transport');
      expect(result.unavailable).toBe(true);
      expect(result.fallbackMessage).toContain('Public transport estimate is unavailable');
      expect(result.googleMapsUrl).toContain('travelmode=transit');
      expect(result.googleMapsUrl).toContain('origin=35.6762,139.6503');
    });

    it('generates correct google maps link for driving mode', async () => {
      const origin = { lat: 35.6762, lng: 139.6503 };
      const destination = { lat: 35.6586, lng: 139.7454 };

      const result = await calculateTravelRoute(origin, destination, 'Driving');

      expect(result.transportMode).toBe('Driving');
      expect(result.googleMapsUrl).toContain('travelmode=driving');
    });
  });
});

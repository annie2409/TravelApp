// src/__tests__/itineraryPersistence.test.tsx
import { act } from 'react';
import { useTripStore } from '../lib/stores/tripStore';
import { ItineraryItem } from '../types';

const sampleItems: ItineraryItem[] = [
  {
    id: 'item-1',
    tripId: 'trip-1',
    createdById: 'user-1',
    title: 'Visit Tokyo Tower',
    location: 'Tokyo Tower',
    lat: 35.6586,
    lng: 139.7454,
    order: 0,
    dayIndex: 0,
    category: 'Attraction',
    status: 'Planned',
    transportMode: 'Walking',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
    createdBy: { id: 'user-1', name: 'Alice Chen', email: 'alice@example.com', avatar: null }
  },
  {
    id: 'item-2',
    tripId: 'trip-1',
    createdById: 'user-2',
    title: 'Eat Sushi at Tsukiji',
    location: 'Tsukiji Market',
    lat: 35.6655,
    lng: 139.7702,
    order: 1,
    dayIndex: 0,
    category: 'Food',
    status: 'Planned',
    transportMode: 'Driving',
    createdAt: '2026-08-01T01:00:00Z',
    updatedAt: '2026-08-01T01:00:00Z',
    createdBy: { id: 'user-2', name: 'Bob Martin', email: 'bob@example.com', avatar: null }
  }
];

describe('Itinerary State & Persistence', () => {
  beforeEach(() => {
    act(() => {
      useTripStore.getState().reset();
    });
  });

  it('initially has empty items', () => {
    const state = useTripStore.getState();
    expect(state.items).toEqual([]);
  });

  it('correctly populates and stores activities via setItems', () => {
    act(() => {
      useTripStore.getState().setItems(sampleItems);
    });

    const state = useTripStore.getState();
    expect(state.items).toHaveLength(2);
    expect(state.items[0].title).toBe('Visit Tokyo Tower');
    expect(state.items[1].title).toBe('Eat Sushi at Tsukiji');
    expect(state.items[0].transportMode).toBe('Walking');
    expect(state.items[1].transportMode).toBe('Driving');
  });

  it('resets the store to empty lists when reset is called', () => {
    act(() => {
      useTripStore.getState().setItems(sampleItems);
    });

    expect(useTripStore.getState().items).toHaveLength(2);

    act(() => {
      useTripStore.getState().reset();
    });

    const state = useTripStore.getState();
    expect(state.items).toEqual([]);
    expect(state.messages).toEqual([]);
    expect(state.suggestions).toEqual([]);
  });

  it('allows updating a single activity transport mode without resetting other state data', () => {
    act(() => {
      useTripStore.getState().setItems(sampleItems);
    });

    const initialItems = useTripStore.getState().items;
    expect(initialItems[0].transportMode).toBe('Walking');

    act(() => {
      useTripStore.getState().updateItem({
        ...initialItems[0],
        transportMode: 'Cycling'
      });
    });

    const updatedItems = useTripStore.getState().items;
    expect(updatedItems).toHaveLength(2);
    expect(updatedItems[0].transportMode).toBe('Cycling');
    // Ensure second item is unmodified
    expect(updatedItems[1].transportMode).toBe('Driving');
  });
});

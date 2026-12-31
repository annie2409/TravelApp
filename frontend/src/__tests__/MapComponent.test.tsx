import React, { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MapComponent from '@/components/map/MapComponent';
import { itineraryApi, placesApi } from '@/lib/api';
import { useThemeStore } from '@/lib/stores/themeStore';
import { resetGoogleMapsAuthStateForTests } from '@/lib/maps';
import { DARK_MAP_STYLES, LIGHT_MAP_STYLES } from '@/lib/mapTheme';
import type { ItineraryItem } from '@/types';

const mockSetOptions = jest.fn();
const mockPanTo = jest.fn();
const mockSetZoom = jest.fn();
const mockGetZoom = jest.fn(() => 12);
const mockFitBounds = jest.fn();

let latestGoogleMapProps: Record<string, unknown> | null = null;
const renderedPolylines: Array<Record<string, unknown>> = [];

jest.mock('@/lib/api', () => ({
  itineraryApi: { list: jest.fn(), reorder: jest.fn() },
  placesApi: { list: jest.fn() },
}));

jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 'session' } } }) } }),
}));

jest.mock('@/lib/maps', () => {
  const actual = jest.requireActual('@/lib/maps');
  return {
    ...actual,
    googleMapsLoader: {
      load: jest.fn(() => Promise.resolve()),
    },
  };
});

jest.mock('@react-google-maps/api', () => ({
  GoogleMap: ({
    children,
    onLoad,
    ...props
  }: {
    children: React.ReactNode;
    onLoad?: (map: unknown) => void;
    options?: Record<string, unknown>;
  }) => {
    latestGoogleMapProps = props;
    React.useEffect(() => {
      onLoad?.({
        setOptions: mockSetOptions,
        panTo: mockPanTo,
        setZoom: mockSetZoom,
        getZoom: mockGetZoom,
        fitBounds: mockFitBounds,
      });
    }, [onLoad]);
    return <div data-testid="mock-google-map">{children}</div>;
  },
  Marker: ({
    title,
    onClick,
  }: {
    title?: string;
    onClick?: () => void;
  }) => (
    <button type="button" data-testid={`gmap-marker-${title}`} onClick={onClick}>
      {title}
    </button>
  ),
  Polyline: (props: Record<string, unknown>) => {
    renderedPolylines.push(props);
    return <div data-testid="gmap-polyline" />;
  },
}));

const TEST_USER = {
  id: 'u1',
  email: 'traveler@wandersync.test',
  name: 'Traveler',
  avatar: null,
};

const SAMPLE_ITEMS: ItineraryItem[] = [
  {
    id: 'stop-1',
    tripId: 'trip-1',
    title: 'Senso-ji Temple',
    category: 'Attraction',
    status: 'Planned',
    dayIndex: 0,
    order: 0,
    startTime: '09:00',
    endTime: '11:00',
    location: 'Asakusa, Tokyo',
    lat: 35.7148,
    lng: 139.7967,
    notes: 'Arrive before crowds',
    createdById: 'u1',
    createdAt: '2026-04-01T00:00:00Z',
    updatedAt: '2026-04-01T00:00:00Z',
    createdBy: TEST_USER,
  },
  {
    id: 'stop-2',
    tripId: 'trip-1',
    title: 'Ichiran Ramen',
    category: 'Food',
    status: 'Booked',
    dayIndex: 0,
    order: 1,
    startTime: '12:30',
    endTime: '13:30',
    location: 'Shibuya, Tokyo',
    lat: 35.6595,
    lng: 139.7004,
    notes: '',
    createdById: 'u1',
    createdAt: '2026-04-01T00:00:00Z',
    updatedAt: '2026-04-01T00:00:00Z',
    createdBy: TEST_USER,
  },
  {
    id: 'stop-3',
    tripId: 'trip-1',
    title: 'teamLab Planets',
    category: 'Attraction',
    status: 'Planned',
    dayIndex: 1,
    order: 0,
    startTime: '15:00',
    endTime: '17:00',
    location: 'Toyosu, Tokyo',
    lat: 35.649,
    lng: 139.7895,
    notes: '',
    createdById: 'u1',
    createdAt: '2026-04-01T00:00:00Z',
    updatedAt: '2026-04-01T00:00:00Z',
    createdBy: TEST_USER,
  },
];

describe('MapComponent — WanderSync 5-Layer Map Theme & Decluttered Chrome', () => {
  const originalKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  beforeEach(() => {
    jest.clearAllMocks();
    renderedPolylines.length = 0;
    latestGoogleMapProps = null;
    resetGoogleMapsAuthStateForTests();
    useThemeStore.setState({ mode: 'light', scheme: 'light', hydrated: true });

    (window as unknown as { google: unknown }).google = {
      maps: {
        Size: class {
          constructor(public width: number, public height: number) {}
        },
        Point: class {
          constructor(public x: number, public y: number) {}
        },
        LatLngBounds: class {
          extend = jest.fn();
        },
      },
    };
  });

  afterAll(() => {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = originalKey;
  });

  it('keeps shared previews read-only and hides sequencing on days with one pin', () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    const props = { items: SAMPLE_ITEMS, tripId: 'trip-1' };
    const { rerender } = render(<MapComponent {...props} />);
    expect(screen.queryByRole('button', { name: 'Smart sequence' })).toBeNull();
    rerender(<MapComponent {...props} onReorder={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Smart sequence' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Day 2' }));
    expect(screen.queryByRole('button', { name: 'Smart sequence' })).toBeNull();
  });

  it('checks the activity’s saved Google ID only on demand and preserves a closed day', async () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    const original = global.fetch;
    const items = [{ ...SAMPLE_ITEMS[0], placeId: 'ChIJTemple' }, SAMPLE_ITEMS[1]];
    jest.mocked(placesApi.list).mockResolvedValue({ data: [] });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true, json: async () => ({ hours: { ChIJTemple: { current: { '2026-04-01': [] } } } }),
    });
    try {
      render(<MapComponent items={items} tripId="trip-1" tripStartDate="2026-04-01" onReorder={jest.fn()} />);
      expect(global.fetch).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Smart sequence' }));
      await screen.findByText(/Senso-ji Temple is closed that day/);
      expect(global.fetch).toHaveBeenCalledWith('/api/places/hours', expect.objectContaining({
        body: JSON.stringify({ tripId: 'trip-1', placeIds: ['ChIJTemple'] }),
      }));
      expect(itineraryApi.reorder).not.toHaveBeenCalled();
    } finally {
      global.fetch = original;
    }
  });

  it('sequences by trip default unless an outgoing leg sets a mode', async () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    jest.mocked(placesApi.list).mockResolvedValue({ data: [] });
    const props = { tripId: 'trip-1', onReorder: jest.fn(), defaultMode: 'Cycling' as const };
    const { rerender } = render(<MapComponent {...props} items={SAMPLE_ITEMS} />);
    const button = screen.getByRole('button', { name: 'Smart sequence' });
    fireEvent.click(button);
    expect(await screen.findByText(/Cycling · about/)).toBeInTheDocument();

    const items = SAMPLE_ITEMS.map((item, i) => i ? item : { ...item, transportMode: 'Public Transport' });
    rerender(<MapComponent {...props} items={items} />);
    fireEvent.click(button);
    expect(await screen.findByText(/Public Transport · about/)).toBeInTheDocument();
    expect(itineraryApi.reorder).not.toHaveBeenCalled();
  });

  it('saves only the selected day in one click and can restore the previous order', async () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    const items = SAMPLE_ITEMS.map(item => item.dayIndex ? item : { ...item, order: 1 - item.order });
    const onReorder = jest.fn();
    jest.mocked(placesApi.list).mockResolvedValue({ data: [] });
    jest.mocked(itineraryApi.list).mockResolvedValueOnce({ data: items }).mockResolvedValueOnce({ data: SAMPLE_ITEMS });
    render(<MapComponent items={items} tripId="trip-1" onReorder={onReorder} />);
    fireEvent.click(screen.getByRole('button', { name: 'Day 1' }));
    const button = screen.getByRole('button', { name: 'Smart sequence' });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    const undo = await screen.findByRole('button', { name: 'Undo' });
    const expected = [{ id: 'stop-1', dayIndex: 0, order: 0 }, { id: 'stop-2', dayIndex: 0, order: 1 }];
    expect(itineraryApi.reorder).toHaveBeenCalledTimes(1);
    expect(itineraryApi.reorder).toHaveBeenCalledWith(expected);
    expect(onReorder).toHaveBeenCalledWith(expected);
    fireEvent.click(undo);
    await screen.findByText('Previous stop order restored.');
    expect(itineraryApi.reorder).toHaveBeenLastCalledWith([
      { id: 'stop-2', dayIndex: 0, order: 0 }, { id: 'stop-1', dayIndex: 0, order: 1 },
    ]);
  });

  it('does not publish failed saves or overwrite a concurrent reorder on retry', async () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    const items = SAMPLE_ITEMS.map(item => item.dayIndex ? item : { ...item, order: 1 - item.order });
    const onReorder = jest.fn();
    jest.mocked(placesApi.list).mockResolvedValue({ data: [] });
    jest.mocked(itineraryApi.list).mockResolvedValueOnce({ data: items }).mockResolvedValueOnce({ data: SAMPLE_ITEMS });
    jest.mocked(itineraryApi.reorder).mockRejectedValueOnce(new Error('write failed'));
    render(<MapComponent items={items} tripId="trip-1" onReorder={onReorder} />);
    const button = screen.getByRole('button', { name: 'Smart sequence' });
    fireEvent.click(button);
    await screen.findByText(/Could not save the stop order/);
    fireEvent.click(button);
    await screen.findByText(/itinerary changed/);
    expect(itineraryApi.reorder).toHaveBeenCalledTimes(1);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('wires Light & Dark JSON styles, decluttered options (no mapId), cased polylines, day filters, and custom controls into GoogleMap', async () => {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = 'test-browser-maps-key';

    const { rerender } = render(
      <MapComponent
        items={SAMPLE_ITEMS}
        tripId="trip-1"
        tripStartDate="2026-04-01"
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('mock-google-map')).toBeInTheDocument();
    });

    expect(screen.queryByText(/Warm Linen & Coastal Sage/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+ (?:activity )?locations? mapped/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All Days' })).toHaveAttribute('aria-pressed', 'true');

    const options = latestGoogleMapProps?.options as Record<string, unknown>;
    expect(options.disableDefaultUI).toBe(true);
    expect(options.keyboardShortcuts).toBe(false);
    expect(options.clickableIcons).toBe(false);
    expect(options.streetViewControl).toBe(false);
    expect(options.mapTypeControl).toBe(false);
    expect(options.fullscreenControl).toBe(false);
    expect(options.zoomControl).toBe(false);
    expect(options.mapId).toBeUndefined();
    expect(options.styles).toEqual(LIGHT_MAP_STYLES);

    // Dual-layer cased polyline (outer casing + inner primary stroke)
    expect(screen.getAllByTestId('gmap-polyline')).toHaveLength(2);

    // Switch live to Dark mode -> updates styles to Botanical Night Pine
    act(() => {
      useThemeStore.setState({ mode: 'dark', scheme: 'dark', hydrated: true });
    });
    rerender(
      <MapComponent
        items={SAMPLE_ITEMS}
        tripId="trip-1"
        tripStartDate="2026-04-01"
      />
    );

    expect(screen.queryByText(/Botanical Night Pine/)).not.toBeInTheDocument();
    const darkOptions = latestGoogleMapProps?.options as Record<string, unknown>;
    expect(darkOptions.styles).toEqual(DARK_MAP_STYLES);

    // Day filter pills isolate Day 2 stops
    fireEvent.click(screen.getByRole('button', { name: 'Day 2' }));
    expect(screen.getByRole('button', { name: 'Day 2' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/\d+ (?:activity )?locations? mapped/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('map-selected-stop-card')).toHaveTextContent(
      'teamLab Planets'
    );

    // Custom zoom & fit controls drive the Google Map instance
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(mockSetZoom).toHaveBeenCalledWith(13);
    fireEvent.click(screen.getByRole('button', { name: 'Fit trip to view' }));
    expect(mockFitBounds).toHaveBeenCalled();
  });

  it('renders the interactive WanderSync cartographic vector surface when browser Maps key is absent', () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

    render(
      <MapComponent
        items={SAMPLE_ITEMS}
        tripId="trip-1"
        tripStartDate="2026-04-01"
      />
    );

    expect(
      screen.getByTestId('wandersync-vector-map-surface')
    ).toBeInTheDocument();
    expect(screen.getByTestId('map-selected-stop-card')).toHaveTextContent(
      'Senso-ji Temple'
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Select stop 2: Ichiran Ramen' })
    );
    expect(screen.getByTestId('map-selected-stop-card')).toHaveTextContent(
      'Ichiran Ramen'
    );
  });
});

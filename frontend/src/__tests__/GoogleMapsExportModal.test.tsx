import { fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import ItineraryPanel from '../components/itinerary/ItineraryPanel';
import GoogleMapsExportModal from '../components/itinerary/GoogleMapsExportModal';
import { useTripStore } from '../lib/stores/tripStore';
import type { ItineraryItem, Trip } from '../types';

jest.mock('../components/itinerary/CalendarView', () => {
  return function MockCalendarView() {
    return <div data-testid="calendar-view" />;
  };
});

jest.mock('../components/trip/TripComments', () => () => null);

const owner = {
  id: 'u-1',
  name: 'Benny',
  email: 'benny@example.com',
  avatar: null,
};

const sampleTrip: Trip = {
  id: 'trip-1',
  name: 'Tokyo Spring',
  destination: 'Tokyo, Japan',
  startDate: '2026-04-01',
  endDate: '2026-04-04',
  inviteCode: 'TOK123',
  ownerId: owner.id,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  owner,
  members: [],
};

function makeItem(
  partial: Partial<ItineraryItem> & Pick<ItineraryItem, 'id' | 'title'>
): ItineraryItem {
  return {
    tripId: sampleTrip.id,
    createdById: owner.id,
    dayIndex: 0,
    order: 0,
    category: 'Attraction',
    status: 'Planned',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: owner,
    ...partial,
  };
}

describe('ItineraryPanel & GoogleMapsExportModal', () => {
  beforeEach(() => {
    act(() => {
      useTripStore.getState().reset();
    });
  });

  it('offers calendar and Maps together under Export and disables calendar for empty trips', () => {
    const create = jest.fn(() => 'blob:calendar');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: create });
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<ItineraryPanel tripId={sampleTrip.id} userId={owner.id} trip={sampleTrip} />);
    expect(screen.queryByRole('button', { name: /export itinerary to google calendar/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /export to google maps/i })).toBeNull();
    const trigger = screen.getByRole('button', { name: 'Export' });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: /export to google maps/i })).toBeEnabled();
    const button = screen.getByRole('button', { name: /export itinerary to google calendar/i });
    expect(button).toBeDisabled();
    act(() => useTripStore.getState().setItems([makeItem({ id: 'a', title: 'Tokyo Tower' })]));
    fireEvent.click(button);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(click).toHaveBeenCalledTimes(1);
    expect(click.mock.contexts[0]).toHaveProperty('download', 'Tokyo-Spring.ics');
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ type: 'text/calendar;charset=utf-8' }));
    expect(screen.getByRole('status')).toHaveTextContent('Import & export');
    click.mockRestore();
  });

  it('explains when dates are missing and keeps Maps available', () => {
    act(() => useTripStore.getState().setItems([makeItem({ id: 'a', title: 'Dinner' })]));
    render(<ItineraryPanel tripId={sampleTrip.id} userId={owner.id}
      trip={{ ...sampleTrip, startDate: null, endDate: null }} />);
    expect(screen.queryByRole('group', { name: 'Itinerary view' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('calendar-view')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dinner' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Day 2 (0)' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(screen.getByRole('button', { name: /export itinerary to google calendar/i })).toBeDisabled();
    expect(screen.getByText(/set trip dates in trip settings/i)).toBeVisible();
    expect(screen.getByRole('button', { name: /export to google maps/i })).toBeEnabled();
  });

  it('handles unlocated trips gracefully for Google Maps', () => {
    act(() => {
      useTripStore.getState().setItems([
        makeItem({
          id: 'no-loc',
          title: 'Pack camera gear',
          location: null,
          lat: null,
          lng: null,
        }),
      ]);
    });

    render(
      <ItineraryPanel tripId={sampleTrip.id} userId={owner.id} trip={sampleTrip} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    const exportBtn = screen.getByRole('button', {
      name: /export to google maps/i,
    });
    expect(exportBtn).toBeInTheDocument();

    fireEvent.click(exportBtn);

    expect(screen.getByTestId('gmaps-export-empty')).toBeInTheDocument();
    expect(
      screen.getByText(/add a location to export to google maps/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/add a place or address to at least one activity first/i)
    ).toBeInTheDocument();
  });

  it('renders multi-day route links and downloads .kml when activities have locations', () => {
    const createObjectURL = jest.fn(() => 'blob:test-kml');
    const revokeObjectURL = jest.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURL,
    });
    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    const items: ItineraryItem[] = [
      makeItem({
        id: 'i1',
        title: 'Senso-ji Temple',
        location: 'Asakusa, Tokyo',
        lat: 35.7148,
        lng: 139.7967,
        placeId: 'ChIJ_SENSOJI',
        dayIndex: 0,
        order: 0,
      }),
      makeItem({
        id: 'i2',
        title: 'Ichiran Ramen',
        location: 'Shibuya, Tokyo',
        lat: 35.6595,
        lng: 139.7004,
        placeId: 'ChIJ_ICHIRAN',
        dayIndex: 0,
        order: 1,
      }),
      makeItem({
        id: 'i3',
        title: 'TeamLab Planets',
        location: 'Toyosu, Tokyo',
        lat: 35.649,
        lng: 139.79,
        placeId: 'ChIJ_TEAMLAB',
        dayIndex: 1,
        order: 0,
      }),
    ];

    render(
      <GoogleMapsExportModal
        trip={sampleTrip}
        items={items}
        onClose={() => undefined}
      />
    );

    const primaryLink = screen.getByTestId(
      'gmaps-open-route-primary'
    ) as HTMLAnchorElement;
    expect(primaryLink).toHaveTextContent(/Open Route in Google Maps/i);
    expect(primaryLink.href).toContain('https://www.google.com/maps/dir/?api=1');
    expect(primaryLink.href).toContain('origin_place_id=ChIJ_SENSOJI');
    expect(primaryLink.href).toContain('waypoint_place_ids=ChIJ_ICHIRAN');
    expect(primaryLink.href).toContain('destination_place_id=ChIJ_TEAMLAB');

    expect(screen.getByTestId('gmaps-day-routes')).toBeInTheDocument();
    const day1Link = screen.getByRole('link', {
      name: /Open Day 1/i,
    }) as HTMLAnchorElement;
    const day2Link = screen.getByRole('link', {
      name: /Open Day 2/i,
    }) as HTMLAnchorElement;
    expect(day1Link.href).toContain('maps/dir/?api=1');
    expect(day2Link.href).toContain('maps/search/?api=1');

    fireEvent.click(
      screen.getByRole('button', {
        name: /Download for Google My Maps \(\.kml\)/i,
      })
    );
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Downloaded tokyo-spring-2026-04-01\.kml/i
    );

    clickSpy.mockRestore();
  });

  it('opens connected links using the trip mode and each outgoing override', () => {
    const items = [null, 'Walking', 'Public Transport', 'Public Transport', null].map(
      (transportMode, order) => makeItem({
        id: String(order), title: `Stop ${order}`, location: `Address ${order}`, order, transportMode,
      })
    );
    render(<GoogleMapsExportModal trip={{ ...sampleTrip, defaultTransportMode: 'Cycling' }}
      items={items} onClose={jest.fn()} />);
    const urls = screen.getAllByRole('link').map(link => new URL((link as HTMLAnchorElement).href))
      .filter(url => url.pathname === '/maps/dir/');
    expect(urls.map(url => url.searchParams.get('travelmode')))
      .toEqual(['bicycling', 'walking', 'transit', 'transit']);
    urls.forEach((url, index) => {
      expect(url.searchParams.get('origin')).toBe(`Address ${index}`);
      expect(url.searchParams.get('destination')).toBe(`Address ${index + 1}`);
    });
  });

  it('opens pins around a flight and preserves transit and walking on either side', () => {
    const items = ['Flight', 'Train', 'Bus', null, null].map((travelKind, order) =>
      makeItem({ id: String(order), order, title: `Stop ${order}`, location: `Address ${order}`,
        travelKind, travelToId: travelKind ? String(order + 1) : null, travelMinutes: travelKind ? 45 : null })
    );
    render(<GoogleMapsExportModal trip={{ ...sampleTrip, defaultTransportMode: 'Walking' }}
      items={items} onClose={jest.fn()} />);
    const link = (name: RegExp) => new URL(screen.getByRole('link', { name }).getAttribute('href')!);
    expect(link(/Departure pin/).searchParams.get('query')).toBe('Address 0');
    const flight = link(/Flight · 45 min · Arrival pin/);
    expect(flight.pathname).toBe('/maps/search/');
    expect(flight.searchParams.get('query')).toBe('Address 1');
    expect(link(/Train · 45 min/).searchParams.get('travelmode')).toBe('transit');
    expect(link(/Bus · 45 min/).searchParams.get('travelmode')).toBe('transit');
    expect(link(/Walking/).searchParams.get('travelmode')).toBe('walking');
  });

  it('splits >10 stops into connected Google Maps route legs', () => {
    const manyItems = Array.from({ length: 12 }, (_, idx) =>
      makeItem({
        id: `m-${idx}`,
        title: `Stop ${idx + 1}`,
        lat: 35 + idx * 0.01,
        lng: 139 + idx * 0.01,
        dayIndex: Math.floor(idx / 6),
        order: idx,
      })
    );

    render(
      <GoogleMapsExportModal
        trip={sampleTrip}
        items={manyItems}
        onClose={() => undefined}
      />
    );

    expect(screen.getByTestId('gmaps-trip-chunks')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Part 1 \(Stops 1–10\)/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Part 2 \(Stops 10–12\)/i })
    ).toBeInTheDocument();
  });
});

import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import ActivityDetailModal from '@/components/itinerary/ActivityDetailModal';
import AddItemModal from '@/components/itinerary/AddItemModal';
import EditItemModal from '@/components/itinerary/EditItemModal';
import CalendarAgenda from '@/components/itinerary/CalendarAgenda';
import {
  applyActivityDateTimeChange,
  applyActivityLocationChange,
  applyManualTimeZoneOverride,
  createActivityTimeZoneDraft,
  getSystemTimeZone,
  resetTimeZoneOverrideToAuto,
} from '@/lib/activityTimeZone';
import { itineraryApi } from '@/lib/api';
import { buildGoogleCalendarEventUrl, buildGoogleCalendarExport } from '@/lib/googleCalendar';
import {
  resolvePlaceFromInput,
  searchPlaceOptions,
  type PlaceOption,
} from '@/lib/placeOptions';
import { useTripStore } from '@/lib/stores/tripStore';
import type { ItineraryItem, Trip } from '@/types';

jest.mock('@/lib/placeOptions', () => ({
  searchPlaceOptions: jest.fn(),
  resolvePlaceFromInput: jest.fn(),
}));

jest.mock('@/lib/api', () => ({
  itineraryApi: {
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  fetchDayStopNotes: jest.fn(),
  getApiErrorMessage: (_e: unknown, fallback: string) => fallback,
}));

jest.mock('@/components/itinerary/useStopHearts', () => ({ useStopHearts: () => () => null }));
jest.mock('@/components/trip/TripComments', () => () => null);

const mockSearch = jest.mocked(searchPlaceOptions);
const mockResolve = jest.mocked(resolvePlaceFromInput);

const sensojiPlace = {
  placeId: 'ChIJ8T1GpMGOGGARYGSgpooDWw4',
  name: 'Senso-ji Temple',
  address: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
  lat: 35.7148,
  lng: 139.7967,
};

const sensojiOption: PlaceOption = {
  id: 'osm:sensoji',
  name: sensojiPlace.name,
  label: sensojiPlace.address,
  source: 'osm',
  resolve: async () => sensojiPlace,
};

const londonPlace = {
  placeId: 'ChIJdd4hrwug2EcRmSrV3Vo6llI',
  name: 'Borough Market',
  address: '8 Southwark St, London, United Kingdom',
  lat: 51.5055,
  lng: -0.091,
};

const londonOption: PlaceOption = {
  id: 'osm:borough',
  name: londonPlace.name,
  label: londonPlace.address,
  source: 'osm',
  resolve: async () => londonPlace,
};

const sampleOwner = {
  id: 'u1',
  name: 'Traveler',
  email: 'traveler@example.test',
  avatar: null,
};

const sampleTrip: Trip = {
  id: 'trip-tokyo',
  name: 'Tokyo Spring',
  destination: 'Tokyo, Japan',
  startDate: '2026-04-01',
  endDate: '2026-04-05',
  inviteCode: 'INVITE1',
  ownerId: sampleOwner.id,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  owner: sampleOwner,
  members: [],
};

describe('Activity location timezone resolution, override, and Google Calendar export (Web)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTripStore.getState().reset();
    mockSearch.mockResolvedValue([sensojiOption]);
    mockResolve.mockResolvedValue(sensojiPlace);
  });

  it('(a) picking date/time first uses browser/system timezone, then selecting Tokyo location updates timezone to Asia/Tokyo preserving wall-clock time', async () => {
    const browserTz = getSystemTimeZone();
    jest.mocked(itineraryApi.create).mockImplementation(async (payload) => ({
      data: {
        id: 'new-tokyo-item',
        ...(payload as Record<string, unknown>),
      } as never,
    }));

    render(
      <AddItemModal
        tripId="trip-tokyo"
        dayIndex={0}
        defaultOrder={0}
        onClose={jest.fn()}
      />
    );

    // Initially uses current browser/device default timezone
    expect(screen.getByTestId('activity-timezone-source')).toHaveTextContent(
      'Device default'
    );
    expect(screen.getByTestId('active-activity-timezone')).toHaveTextContent(
      browserTz
    );

    // 1. User picks date & start/end times FIRST
    const dateInput = screen.getByLabelText('Date');
    const startInput = screen.getByLabelText('Start');
    const endInput = screen.getByLabelText('End');

    fireEvent.change(dateInput, { target: { value: '2026-04-01' } });
    fireEvent.change(startInput, { target: { value: '09:00' } });
    fireEvent.change(endInput, { target: { value: '11:00' } });

    expect(dateInput).toHaveValue('2026-04-01');
    expect(startInput).toHaveValue('09:00');
    expect(endInput).toHaveValue('11:00');

    // 2. User now selects Senso-ji Temple in Tokyo
    const locInput = screen.getByRole('combobox', { name: 'Location' });
    fireEvent.focus(locInput);
    fireEvent.change(locInput, { target: { value: 'Senso-ji' } });
    fireEvent.click(
      await screen.findByRole('button', { name: sensojiPlace.address })
    );

    await waitFor(() =>
      expect(screen.getByTestId('active-activity-timezone')).toHaveTextContent(
        'Asia/Tokyo'
      )
    );
    expect(screen.getByTestId('activity-timezone-source')).toHaveTextContent(
      'Location auto'
    );

    // Local wall-clock date and times are strictly preserved!
    expect(dateInput).toHaveValue('2026-04-01');
    expect(startInput).toHaveValue('09:00');
    expect(endInput).toHaveValue('11:00');

    fireEvent.click(screen.getByRole('button', { name: 'Add Activity' }));
    await waitFor(() =>
      expect(itineraryApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Senso-ji Temple',
          date: '2026-04-01',
          startTime: '09:00',
          endTime: '11:00',
          timeZone: 'Asia/Tokyo',
          timeZoneManual: false,
        })
      )
    );
  });

  it('(b) manual timezone override is preserved even when location changes, and can be reset back to automatic location timezone', async () => {
    mockSearch.mockResolvedValue([londonOption]);
    jest.mocked(itineraryApi.update).mockImplementation(async (_id, payload) => ({
      data: {
        id: 'edit-1',
        ...(payload as Record<string, unknown>),
      } as never,
    }));

    const existingItem: ItineraryItem = {
      id: 'edit-1',
      tripId: 'trip-tokyo',
      createdById: 'u1',
      title: 'Team Sync',
      location: sensojiPlace.address,
      lat: sensojiPlace.lat,
      lng: sensojiPlace.lng,
      date: '2026-04-01',
      startTime: '09:00',
      endTime: '10:00',
      order: 0,
      dayIndex: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      createdBy: sampleOwner,
    };

    render(<EditItemModal item={existingItem} onClose={jest.fn()} />);

    // Starts at Asia/Tokyo (Location auto)
    expect(screen.getByTestId('active-activity-timezone')).toHaveTextContent(
      'Asia/Tokyo'
    );
    expect(screen.getByTestId('activity-timezone-source')).toHaveTextContent(
      'Location auto'
    );

    // Manually override to America/New_York
    fireEvent.click(
      screen.getByRole('button', { name: 'Change activity timezone' })
    );
    fireEvent.change(screen.getByLabelText('Search IANA timezone'), {
      target: { value: 'New York' },
    });
    fireEvent.click(
      screen.getByRole('option', { name: /America\/New_York/i })
    );

    expect(screen.getByTestId('active-activity-timezone')).toHaveTextContent(
      'America/New_York'
    );
    expect(screen.getByTestId('activity-timezone-source')).toHaveTextContent(
      'Manual override'
    );

    // Change location to Borough Market, London -> manual override must NOT be overwritten
    const locInput = screen.getByRole('combobox', { name: 'Location' });
    fireEvent.focus(locInput);
    fireEvent.change(locInput, { target: { value: 'Borough Market' } });
    fireEvent.click(
      await screen.findByRole('button', { name: londonPlace.address })
    );

    await waitFor(() => expect(locInput).toHaveValue(londonPlace.address));
    expect(screen.getByTestId('active-activity-timezone')).toHaveTextContent(
      'America/New_York'
    );
    expect(screen.getByTestId('activity-timezone-source')).toHaveTextContent(
      'Manual override'
    );
    expect(screen.getByLabelText('Start')).toHaveValue('09:00');
    expect(screen.getByLabelText('End')).toHaveValue('10:00');

    // Save -> persists manual override
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(itineraryApi.update).toHaveBeenCalledWith(
        'edit-1',
        expect.objectContaining({
          location: londonPlace.address,
          timeZone: 'America/New_York',
          timeZoneManual: true,
        })
      )
    );
  });

  it('allows resetting a manual override back to automatic location timezone', () => {
    let draft = createActivityTimeZoneDraft(
      {
        date: '2026-04-01',
        startTime: '09:00',
        endTime: '11:00',
      },
      'Australia/Sydney'
    );
    draft = applyActivityDateTimeChange(draft, { startTime: '09:30' });
    draft = applyManualTimeZoneOverride(draft, 'America/Chicago');
    draft = applyActivityLocationChange(
      draft,
      { location: sensojiPlace.address, lat: sensojiPlace.lat, lng: sensojiPlace.lng },
      'Australia/Sydney'
    );
    expect(draft.timeZone).toBe('America/Chicago');
    expect(draft.timeZoneManual).toBe(true);

    draft = resetTimeZoneOverrideToAuto(draft, 'Australia/Sydney');
    expect(draft.timeZone).toBe('Asia/Tokyo');
    expect(draft.timeZoneManual).toBe(false);
    expect(draft.startTime).toBe('09:30');
  });

  it('(c) exports Google Calendar URLs with location ctz, browser/device fallback ctz, and manual override ctz across helpers and UI', () => {
    const browserTz = getSystemTimeZone();

    const tokyoItem: ItineraryItem = {
      id: 'item-loc',
      tripId: sampleTrip.id,
      createdById: sampleOwner.id,
      title: 'Senso-ji Morning Visit',
      location: sensojiPlace.address,
      lat: sensojiPlace.lat,
      lng: sensojiPlace.lng,
      date: '2026-04-01',
      startTime: '09:00',
      endTime: '11:00',
      order: 0,
      dayIndex: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      createdBy: sampleOwner,
    };

    const noLocationItem: ItineraryItem = {
      id: 'item-noloc',
      tripId: sampleTrip.id,
      createdById: sampleOwner.id,
      title: 'Pack Daypack',
      date: '2026-04-01',
      startTime: '08:00',
      endTime: '08:30',
      order: 1,
      dayIndex: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      createdBy: sampleOwner,
    };

    const overriddenItem: ItineraryItem = {
      id: 'item-override',
      tripId: sampleTrip.id,
      createdById: sampleOwner.id,
      title: 'Call Home Office',
      location: sensojiPlace.address,
      lat: sensojiPlace.lat,
      lng: sensojiPlace.lng,
      date: '2026-04-01',
      startTime: '17:00',
      endTime: '17:45',
      timeZone: 'Europe/London',
      timeZoneManual: true,
      order: 2,
      dayIndex: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      createdBy: sampleOwner,
    };

    // Direct helper verification across mismatched host timezones
    const exportedTokyo = buildGoogleCalendarExport(tokyoItem, {
      tripName: sampleTrip.name,
      systemTimeZone: 'America/Los_Angeles',
    });
    expect(exportedTokyo.ctz).toBe('Asia/Tokyo');
    expect(exportedTokyo.dates).toBe('20260401T090000/20260401T110000');

    const exportedNoLoc = buildGoogleCalendarExport(noLocationItem, {
      systemTimeZone: 'Australia/Sydney',
    });
    expect(exportedNoLoc.ctz).toBe('Australia/Sydney');
    expect(exportedNoLoc.dates).toBe('20260401T080000/20260401T083000');

    const exportedOverride = new URL(
      buildGoogleCalendarEventUrl(overriddenItem, {
        systemTimeZone: 'Australia/Sydney',
      })
    );
    expect(exportedOverride.searchParams.get('ctz')).toBe('Europe/London');
    expect(exportedOverride.searchParams.get('dates')).toBe(
      '20260401T170000/20260401T174500'
    );

    // Render CalendarAgenda and verify anchor hrefs
    useTripStore.getState().setItems([tokyoItem, noLocationItem, overriddenItem]);
    render(
      <CalendarAgenda
        trip={sampleTrip}
        userId={sampleOwner.id}
        onEditItem={jest.fn()}
        onDeleteItem={jest.fn()}
        onAddItem={jest.fn()}
      />
    );

    const locLink = screen.getByTestId('gcal-export-item-loc');
    const locUrl = new URL(locLink.getAttribute('href')!);
    expect(locUrl.searchParams.get('ctz')).toBe('Asia/Tokyo');
    expect(locUrl.searchParams.get('dates')).toBe(
      '20260401T090000/20260401T110000'
    );

    const noLocLink = screen.getByTestId('gcal-export-item-noloc');
    const noLocUrl = new URL(noLocLink.getAttribute('href')!);
    expect(noLocUrl.searchParams.get('ctz')).toBe(browserTz);

    const overrideLink = screen.getByTestId('gcal-export-item-override');
    const overrideUrl = new URL(overrideLink.getAttribute('href')!);
    expect(overrideUrl.searchParams.get('ctz')).toBe('Europe/London');

    // Render ActivityDetailModal and verify Google Calendar export button
    render(
      <ActivityDetailModal
        item={tokyoItem}
        tripStartDate={new Date('2026-04-01T00:00:00')}
        tripName={sampleTrip.name}
        tripStartDateStr="2026-04-01"
        onClose={jest.fn()}
        onEdit={jest.fn()}
        onDelete={jest.fn()}
      />
    );
    const detailLink = screen.getByTestId('detail-gcal-export');
    expect(new URL(detailLink.getAttribute('href')!).searchParams.get('ctz')).toBe(
      'Asia/Tokyo'
    );
  });
});

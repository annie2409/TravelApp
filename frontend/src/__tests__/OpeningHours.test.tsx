import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { OpeningHoursSection as AddHours } from '@/components/itinerary/AddItemModal';
import { OpeningHoursSection as EditHours } from '@/components/itinerary/EditItemModal';

jest.mock('@/lib/api', () => ({ itineraryApi: {} }));
jest.mock('@/components/map/PlaceSearch', () => () => null);

const getDetails = jest.fn();

beforeEach(() => {
  window.google = {
    maps: {
      places: {
        PlacesService: jest.fn(() => ({ getDetails })),
        PlacesServiceStatus: { OK: 'OK' },
      },
    },
  } as unknown as typeof window.google;
});
afterEach(cleanup);

it.each([
  ['add', AddHours],
  ['edit', EditHours],
] as const)('renders correct open, closed and unknown states in %s activity', async (name, Section) => {
  for (const [result, label] of [[true, '🟢 Open Now'], [false, '🔴 Closed Now'], [undefined, 'Current status unavailable']] as const) {
    const isOpen = jest.fn(() => result);
    getDetails.mockImplementation((request, callback) => {
      // Google's isOpen() needs the requested offset as well as opening hours.
      expect(request.fields).toEqual(expect.arrayContaining(['opening_hours', 'utc_offset_minutes']));
      callback({ utc_offset_minutes: 420, opening_hours: { isOpen, weekday_text: ['Monday: 8:00 AM – 10:00 PM'] } }, 'OK');
    });
    const view = render(<Section placeId={`${name}-${String(result)}`} locationName="Ba Na Hills" title="Visit" />);
    await waitFor(() => expect(screen.getByText(label)).toBeInTheDocument());
    expect(isOpen).toHaveBeenCalled();
    expect(screen.getByText('View Weekly Opening Hours', { exact: false })).toBeInTheDocument();
    if (result === undefined) expect(screen.queryByText('🔴 Closed Now')).not.toBeInTheDocument();
    view.unmount();
  }
});

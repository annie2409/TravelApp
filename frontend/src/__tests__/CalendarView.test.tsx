import { render, screen } from '@testing-library/react';
import CalendarView from '../components/itinerary/CalendarView';
import { useTripStore } from '../lib/stores/tripStore';
import type { ItineraryItem, Trip } from '../types';

jest.mock('@fullcalendar/react', () => {
  return function MockFullCalendar(props: { events?: Array<{ title: string }> }) {
    return (
      <div data-testid="fullcalendar">
        {(props.events || []).map((e, i) => (
          <div key={i}>{e.title}</div>
        ))}
      </div>
    );
  };
});

jest.mock('@fullcalendar/daygrid', () => ({}));
jest.mock('@fullcalendar/timegrid', () => ({}));
jest.mock('@fullcalendar/interaction', () => ({}));
jest.mock('../components/itinerary/ActivityDetailModal', () => () => null);

const owner = {
  id: 'user-1',
  name: 'Alice',
  email: 'alice@example.com',
  avatar: null,
};

const trip: Trip = {
  id: 'trip-1',
  name: 'Tokyo',
  inviteCode: 'ABC',
  ownerId: 'user-1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  owner,
  members: [],
  startDate: '2026-04-01',
  endDate: '2026-04-03',
};

const item: ItineraryItem = {
  id: 'item-1',
  tripId: 'trip-1',
  createdById: 'user-1',
  title: 'Senso-ji',
  order: 0,
  dayIndex: 0,
  startTime: '10:00',
  endTime: '11:30',
  category: 'Attraction',
  status: 'Planned',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  createdBy: owner,
};

describe('CalendarView', () => {
  beforeEach(() => {
    useTripStore.getState().reset();
    useTripStore.getState().setItems([item]);
  });

  it('renders calendar shell and itinerary events', () => {
    render(
      <CalendarView
        trip={trip}
        userId="user-1"
        onEditItem={jest.fn()}
        onDeleteItem={jest.fn()}
        onAddItem={jest.fn()}
      />
    );

    expect(screen.getByTestId('fullcalendar')).toBeInTheDocument();
    expect(screen.getByText('Senso-ji')).toBeInTheDocument();
  });

  it('shows empty hint when there are no activities', () => {
    useTripStore.getState().setItems([]);
    render(
      <CalendarView
        trip={trip}
        userId="user-1"
        onEditItem={jest.fn()}
        onDeleteItem={jest.fn()}
        onAddItem={jest.fn()}
      />
    );
    expect(
      screen.getByText(/No activities yet — click or drag on the calendar/i)
    ).toBeInTheDocument();
  });
});

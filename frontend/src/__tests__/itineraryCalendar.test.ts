import { buildItineraryCalendar, routeKey } from '../lib/itineraryCalendar';

const trip = { id: 'jp', name: 'Hokkaido', startDate: '2027-02-01' };
const falls = {
  id: 'falls', title: 'Shirahige Waterfall', dayIndex: 0, order: 0,
  timeZone: 'Asia/Tokyo', timeZoneManual: true, transportMode: 'Driving',
  startTime: '14:00', endTime: '14:45',
};
const pond = { ...falls, id: 'pond', title: 'Shirogane Blue Pond', order: 1,
  startTime: '15:00', endTime: '16:00' };

it('alternates stays and travel in itinerary order, leaving spare minutes free', () => {
  const dinner = { ...pond, id: 'food', order: 2, title: 'Mutton BBQ', startTime: '17:15', endTime: '19:00' };
  const { content, legs, gaps } = buildItineraryCalendar(trip, [dinner, falls, pond],
    new Map([[routeKey(pond, dinner), 65]]));
  expect(legs).toBe(2);
  expect(gaps).toBe(1);
  expect(content.match(/BEGIN:VEVENT/g)).toHaveLength(5);
  expect(content).toContain('SUMMARY:Shirahige Waterfall\r\nDTSTART:20270201T050000Z\r\nDTEND:20270201T054500Z');
  expect(content).toContain('SUMMARY:Drive from Shirahige Waterfall to Shirogane Blue Pond\r\nDTSTART:20270201T054500Z\r\nDTEND:20270201T060000Z');
  expect(content).toContain('DTSTART:20270201T070000Z\r\nDTEND:20270201T080500Z');
  expect(content).toContain('DTSTART:20270201T081500Z');
});

it('avoids travel across days, overlapping times and untimed stops', () => {
  const { content, legs } = buildItineraryCalendar(trip, [
    falls, { ...pond, startTime: '14:30' },
    { ...pond, id: 'hotel', dayIndex: 1, startTime: '23:00', endTime: '10:00' },
    { ...pond, id: 'free', dayIndex: 1, order: 2, startTime: null },
  ]);
  expect(legs).toBe(0);
  expect(content).toContain('DTSTART:20270202T140000Z\r\nDTEND:20270203T010000Z');
  expect(content).toContain('DTSTART;VALUE=DATE:20270202\r\nDTEND;VALUE=DATE:20270203');
  expect(() => buildItineraryCalendar({ ...trip, startDate: null }, [falls])).toThrow();
});

it('escapes text, folds Unicode by byte length and accounts for a daylight saving transition', () => {
  const title = '東京🎉'.repeat(20);
  const { content } = buildItineraryCalendar(trip, [{ ...falls, title, date: '2027-03-14',
    startTime: '01:30', endTime: '03:30', timeZone: 'America/New_York',
    notes: 'x,y;z\r\nBEGIN:VEVENT' }]);
  expect(content).toContain('DTSTART:20270314T063000Z\r\nDTEND:20270314T073000Z');
  expect(content).toContain('DESCRIPTION:x\\,y\\;z\\nBEGIN:VEVENT');
  expect(content.replace(/\r\n /g, '')).toContain(title);
  expect(content.split('\r\n').every(line => Buffer.byteLength(line) <= 75)).toBe(true);
});

it('matches the timeline mode and distance estimate, with Google estimates taking priority', () => {
  const start = { ...falls, title: 'A', transportMode: null, lat: 0, lng: 0 };
  const end = { ...pond, title: 'B', lat: 0, lng: 0.01 };
  const cycling = { ...trip, defaultTransportMode: 'Cycling' as const };
  const local = buildItineraryCalendar(cycling, [start, end]);
  expect(local.gaps).toBe(0);
  expect(local.content).toContain('SUMMARY:Cycle from A to B\r\nDTSTART:20270201T054500Z\r\nDTEND:20270201T054900Z');
  const estimates = new Map([[routeKey({ ...start, transportMode: 'Cycling' }, end), 7]]);
  expect(buildItineraryCalendar(cycling, [start, end], estimates).content)
    .toContain('SUMMARY:Cycle from A to B\r\nDTSTART:20270201T054500Z\r\nDTEND:20270201T055200Z');
  const walking = { ...start, transportMode: 'Walking' };
  expect(buildItineraryCalendar(cycling, [walking, end], estimates).content)
    .toContain('SUMMARY:Walk from A to B\r\nDTSTART:20270201T054500Z\r\nDTEND:20270201T055900Z');
});

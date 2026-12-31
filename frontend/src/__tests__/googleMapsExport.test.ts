import {
  GOOGLE_MY_MAPS_URL,
  MAX_GOOGLE_MAPS_STOPS,
  buildGoogleMapsRouteUrl,
  buildGoogleMapsSingleStopUrl,
  buildTripGoogleMapsExportPlan,
  buildTripGoogleMyMapsKml,
  chunkStopsForGoogleMaps,
  downloadTripGoogleMyMapsKml,
  escapeKmlXml,
  hasValidCoordinates,
  isGooglePlaceId,
  mapTransportModeToGoogleTravelMode,
  toExportableStops,
  tripKmlFilename,
  type GoogleMapsItemInput,
  type GoogleMapsTripInput,
} from '../lib/googleMapsExport';

const sampleTrip: GoogleMapsTripInput = {
  id: 'trip-tokyo',
  name: 'Tokyo & Kyoto <Spring> "2026"',
  destination: 'Japan & Kansai',
  startDate: '2026-04-01',
  endDate: '2026-04-05',
};

describe('googleMapsExport utilities', () => {
  describe('placeId & coordinate guards', () => {
    it('accepts real Google Place IDs and rejects internal UUIDs or synthetic prefixes', () => {
      expect(isGooglePlaceId('ChIJ8T1GpMGOGGARYGSgpooDWw4')).toBe(
        'ChIJ8T1GpMGOGGARYGSgpooDWw4'
      );
      expect(isGooglePlaceId('  ChIJ3S-JXmauEmsRUcIaWtf4MzE  ')).toBe(
        'ChIJ3S-JXmauEmsRUcIaWtf4MzE'
      );
      expect(isGooglePlaceId('11111111-1111-4111-8111-111111111111')).toBeNull();
      expect(isGooglePlaceId('osm:W:99')).toBeNull();
      expect(isGooglePlaceId('query:Shibuya')).toBeNull();
      expect(isGooglePlaceId('')).toBeNull();
      expect(isGooglePlaceId(null)).toBeNull();
    });

    it('accepts (0, 0) and valid bounds while rejecting NaN or out-of-range coordinates', () => {
      expect(hasValidCoordinates(0, 0)).toBe(true);
      expect(hasValidCoordinates(35.7148, 139.7967)).toBe(true);
      expect(hasValidCoordinates(91, 139.7)).toBe(false);
      expect(hasValidCoordinates(35.7, 181)).toBe(false);
      expect(hasValidCoordinates(Number.NaN, 139.7)).toBe(false);
      expect(hasValidCoordinates(35.7, null)).toBe(false);
    });
  });

  describe('single-stop and multi-stop Google Maps URLs', () => {
    it('builds a search/?api=1 URL with query_place_id for a single Place-ID stop', () => {
      const [stop] = toExportableStops([
        {
          id: 's1',
          title: 'Senso-ji Temple',
          location: 'Asakusa, Tokyo',
          lat: 35.7148,
          lng: 139.7967,
          placeId: 'ChIJ8T1GpMGOGGARYGSgpooDWw4',
          dayIndex: 0,
          order: 0,
        },
      ]);

      const url = new URL(buildGoogleMapsSingleStopUrl(stop));
      expect(`${url.origin}${url.pathname}`).toBe(
        'https://www.google.com/maps/search/'
      );
      expect(url.searchParams.get('api')).toBe('1');
      expect(url.searchParams.get('query')).toBe('Asakusa, Tokyo');
      expect(url.searchParams.get('query_place_id')).toBe(
        'ChIJ8T1GpMGOGGARYGSgpooDWw4'
      );
      expect(buildGoogleMapsRouteUrl([stop])).toBe(url.toString());
    });

    it('uses exact coordinates for single-stop search when no Google Place ID is present', () => {
      const [stop] = toExportableStops([
        {
          id: 's1',
          title: 'Ichiran',
          location: 'Shibuya',
          lat: 35.6595,
          lng: 139.7004,
          placeId: null,
          dayIndex: 0,
          order: 0,
        },
      ]);

      const url = new URL(buildGoogleMapsSingleStopUrl(stop));
      expect(url.searchParams.get('query')).toBe('35.6595,139.7004');
      expect(url.searchParams.get('query_place_id')).toBeNull();
    });

    it('builds a dir/?api=1 route URL with origin_place_id, destination_place_id, and waypoint_place_ids', () => {
      const stops = toExportableStops([
        {
          id: 's1',
          title: 'Senso-ji',
          location: 'Asakusa, Tokyo',
          lat: 35.7148,
          lng: 139.7967,
          placeId: 'ChIJ_ORIGIN',
          dayIndex: 0,
          order: 0,
          transportMode: 'Walking',
        },
        {
          id: 's2',
          title: 'Tokyo Skytree',
          location: 'Sumida, Tokyo',
          lat: 35.7101,
          lng: 139.8107,
          placeId: 'ChIJ_MID_1',
          dayIndex: 0,
          order: 1,
        },
        {
          id: 's3',
          title: 'Tsukiji Outer Market',
          location: 'Chuo, Tokyo',
          lat: 35.6655,
          lng: 139.7707,
          placeId: 'ChIJ_MID_2',
          dayIndex: 0,
          order: 2,
        },
        {
          id: 's4',
          title: 'TeamLab Planets',
          location: 'Toyosu, Tokyo',
          lat: 35.6491,
          lng: 139.7898,
          placeId: 'ChIJ_DEST',
          dayIndex: 0,
          order: 3,
        },
      ]);

      const rawUrl = buildGoogleMapsRouteUrl(stops);
      expect(rawUrl).not.toBeNull();
      const url = new URL(rawUrl!);
      expect(`${url.origin}${url.pathname}`).toBe(
        'https://www.google.com/maps/dir/'
      );
      expect(url.searchParams.get('api')).toBe('1');
      expect(url.searchParams.get('origin')).toBe('Asakusa, Tokyo');
      expect(url.searchParams.get('origin_place_id')).toBe('ChIJ_ORIGIN');
      expect(url.searchParams.get('destination')).toBe('Toyosu, Tokyo');
      expect(url.searchParams.get('destination_place_id')).toBe('ChIJ_DEST');
      expect(url.searchParams.get('waypoints')).toBe(
        'Sumida, Tokyo|Chuo, Tokyo'
      );
      expect(url.searchParams.get('waypoint_place_ids')).toBe(
        'ChIJ_MID_1|ChIJ_MID_2'
      );
      expect(url.searchParams.get('travelmode')).toBe('walking');
    });

    it('omits waypoint_place_ids when only a subset of waypoints has Place IDs and falls back to coordinates/addresses', () => {
      const stops = toExportableStops([
        {
          id: 's1',
          title: 'Start',
          location: 'Tokyo Station',
          placeId: null,
          dayIndex: 0,
          order: 0,
        },
        {
          id: 's2',
          title: 'Mid Coords',
          location: 'Ginza',
          lat: 35.6717,
          lng: 139.7649,
          placeId: 'ChIJ_GINZA',
          dayIndex: 0,
          order: 1,
        },
        {
          id: 's3',
          title: 'Mid Address Only',
          location: 'Roppongi Hills, Tokyo',
          placeId: null,
          dayIndex: 0,
          order: 2,
        },
        {
          id: 's4',
          title: 'End',
          lat: 35.6586,
          lng: 139.7454,
          placeId: null,
          dayIndex: 0,
          order: 3,
        },
      ]);

      const url = new URL(buildGoogleMapsRouteUrl(stops)!);
      expect(url.searchParams.get('origin')).toBe('Tokyo Station');
      expect(url.searchParams.get('destination')).toBe('35.6586,139.7454');
      expect(url.searchParams.get('waypoints')).toBe(
        '35.6717,139.7649|Roppongi Hills, Tokyo'
      );
      expect(url.searchParams.get('waypoint_place_ids')).toBeNull();
    });

    it('includes travelmode=transit for 2 stops but omits it when waypoints exist', () => {
      expect(mapTransportModeToGoogleTravelMode('Public Transport', 2)).toBe(
        'transit'
      );
      expect(mapTransportModeToGoogleTravelMode('Public Transport', 3)).toBeNull();
      expect(mapTransportModeToGoogleTravelMode('Taxi / Ride Share', 4)).toBe(
        'driving'
      );
      expect(mapTransportModeToGoogleTravelMode('Cycling', 3)).toBe('bicycling');
    });
  });

  describe('saved transfers', () => {
    const stops = ['a', 'b', 'c', 'd'].map((id, order) => ({
      id, order, dayIndex: 0, title: id, location: id, transportMode: 'Driving',
    }));

    it.each(['Flight', 'Ferry', 'Custom'])('separates %s pins from ordinary routes', travelKind => {
      const items = [stops[0], { ...stops[1], travelKind, travelMinutes: 0, travelToId: 'c' }, ...stops.slice(2)];
      const plan = buildTripGoogleMapsExportPlan(sampleTrip, items);
      for (const chunks of [plan.tripChunks, plan.days[0].chunks]) {
        const urls = chunks.map(chunk => new URL(chunk.url));
        expect(urls.map(url => url.searchParams.get('travelmode'))).toEqual(['driving', null, 'driving']);
        expect(urls[0].searchParams.get('destination')).toBe('b');
        expect(urls[1].pathname).toBe('/maps/search/');
        expect(urls[1].searchParams.get('query')).toBe('c');
        expect(urls[2].searchParams.get('origin')).toBe('c');
        expect(chunks[1].label).toContain(`${travelKind} · 0 min · Arrival pin`);
      }
    });

    it('ignores a transfer after a different stop is inserted before its destination', () => {
      const items = [{ ...stops[0], travelKind: 'Flight', travelMinutes: 15, travelToId: 'd' }, ...stops.slice(1)];
      const plan = buildTripGoogleMapsExportPlan(sampleTrip, items);
      expect(plan.tripChunks).toHaveLength(1);
      expect(new URL(plan.primaryUrl!).searchParams.get('travelmode')).toBe('driving');
    });
  });

  describe('>10 stop chunking and multi-day grouping', () => {
    it('chunks 11 and 20 stops into connected <=10-stop route legs with handoff overlap', () => {
      const makeStops = (count: number) =>
        toExportableStops(
          Array.from({ length: count }, (_, idx) => ({
            id: `stop-${idx + 1}`,
            title: `Stop ${idx + 1}`,
            lat: 35 + idx * 0.01,
            lng: 139 + idx * 0.01,
            dayIndex: Math.floor(idx / 6),
            order: idx,
          }))
        );

      const elevenChunks = chunkStopsForGoogleMaps(makeStops(11));
      expect(elevenChunks).toHaveLength(2);
      expect(elevenChunks[0].stops).toHaveLength(MAX_GOOGLE_MAPS_STOPS);
      expect(elevenChunks[0].startStopNumber).toBe(1);
      expect(elevenChunks[0].endStopNumber).toBe(10);
      expect(elevenChunks[1].stops).toHaveLength(2);
      expect(elevenChunks[1].startStopNumber).toBe(10);
      expect(elevenChunks[1].endStopNumber).toBe(11);
      // Handoff overlap: leg 2 starts at leg 1's destination
      expect(elevenChunks[1].stops[0].id).toBe(elevenChunks[0].stops[9].id);

      const twentyChunks = chunkStopsForGoogleMaps(makeStops(20));
      expect(twentyChunks).toHaveLength(3);
      expect(twentyChunks.map((c) => [c.startStopNumber, c.endStopNumber])).toEqual([
        [1, 10],
        [10, 19],
        [19, 20],
      ]);
      for (const chunk of twentyChunks) {
        expect(chunk.stops.length).toBeGreaterThanOrEqual(2);
        expect(chunk.stops.length).toBeLessThanOrEqual(10);
        expect(chunk.url).toContain('https://www.google.com/maps/dir/?api=1');
      }
    });

    it('groups multi-day itineraries into per-day routes and counts unlocated activities', () => {
      const items: GoogleMapsItemInput[] = [
        {
          id: 'd1-a',
          title: 'Fushimi Inari',
          location: 'Kyoto',
          lat: 34.9671,
          lng: 135.7727,
          dayIndex: 0,
          order: 0,
        },
        {
          id: 'd1-b',
          title: 'Pack luggage (no location)',
          location: '',
          lat: null,
          lng: null,
          dayIndex: 0,
          order: 1,
        },
        {
          id: 'd2-a',
          title: 'Arashiyama Bamboo Grove',
          location: 'Arashiyama, Kyoto',
          dayIndex: 1,
          order: 0,
        },
        {
          id: 'd2-b',
          title: 'Kinkaku-ji',
          location: 'Kita Ward, Kyoto',
          dayIndex: 1,
          order: 1,
        },
      ];

      const plan = buildTripGoogleMapsExportPlan(sampleTrip, items);
      expect(plan.totalItems).toBe(4);
      expect(plan.totalStops).toBe(3);
      expect(plan.skippedWithoutLocation).toBe(1);
      expect(plan.exceedsSingleRouteLimit).toBe(false);
      expect(plan.showPerDayRoutes).toBe(true);
      expect(plan.days).toHaveLength(2);
      expect(plan.days[0].dayNumber).toBe(1);
      expect(plan.days[0].isoDate).toBe('2026-04-01');
      expect(plan.days[0].primaryUrl).toContain('maps/search/?api=1');
      expect(plan.days[1].dayNumber).toBe(2);
      expect(plan.days[1].isoDate).toBe('2026-04-02');
      expect(plan.days[1].primaryUrl).toContain('maps/dir/?api=1');
    });

    it('returns an empty plan safely when no activities have locations', () => {
      const plan = buildTripGoogleMapsExportPlan(sampleTrip, [
        { id: 'n1', title: 'Rest morning', dayIndex: 0, order: 0 },
      ]);
      expect(plan.totalItems).toBe(1);
      expect(plan.totalStops).toBe(0);
      expect(plan.skippedWithoutLocation).toBe(1);
      expect(plan.primaryUrl).toBeNull();
      expect(plan.days).toEqual([]);
    });
  });

  describe('Google My Maps KML generation and download', () => {
    it('generates valid XML-escaped KML 2.2 with Day folders, lng,lat,0 coordinates, and <address> fallbacks', () => {
      expect(escapeKmlXml(`A & B <C> "D" 'E'\u0007`)).toBe(
        'A &amp; B &lt;C&gt; &quot;D&quot; &apos;E&apos;'
      );
      expect(tripKmlFilename(sampleTrip)).toBe(
        'tokyo-kyoto-spring-2026-2026-04-01.kml'
      );
      expect(GOOGLE_MY_MAPS_URL).toBe('https://www.google.com/maps/d/');

      const kml = buildTripGoogleMyMapsKml(sampleTrip, [
        {
          id: 'k1',
          title: 'Ramen & Gyoza <Night>',
          location: 'Dotonbori, "Osaka"',
          lat: 34.6687,
          lng: 135.5013,
          placeId: 'ChIJ_DOTONBORI',
          dayIndex: 0,
          order: 0,
          startTime: '19:00',
          endTime: '20:30',
          category: 'Food',
          status: 'Booked',
          notes: `Try takoyaki & okonomiyaki 'first'`,
        },
        {
          id: 'k2',
          title: 'Nara Deer Park',
          location: 'Nara Park, Nara',
          lat: null,
          lng: null,
          dayIndex: 1,
          order: 0,
          category: 'Attraction',
          status: 'Planned',
        },
      ]);

      // Parse with real browser DOMParser in XML mode to prove zero XML syntax errors
      const parser = new DOMParser();
      const xml = parser.parseFromString(kml, 'application/xml');
      expect(xml.querySelector('parsererror')).toBeNull();

      const folders = Array.from(xml.getElementsByTagName('Folder'));
      expect(folders).toHaveLength(2);
      expect(folders[0].getElementsByTagName('name')[0]?.textContent).toContain(
        'Day 1'
      );
      expect(folders[1].getElementsByTagName('name')[0]?.textContent).toContain(
        'Day 2'
      );

      const placemarks = Array.from(xml.getElementsByTagName('Placemark'));
      expect(placemarks).toHaveLength(2);
      expect(placemarks[0].getElementsByTagName('name')[0]?.textContent).toBe(
        '19:00 · Ramen & Gyoza <Night>'
      );
      // Verify KML lng,lat,0 order
      expect(
        placemarks[0].getElementsByTagName('coordinates')[0]?.textContent
      ).toBe('135.5013,34.6687,0');

      // Address-only placemark includes <address> for Google My Maps geocoding
      expect(
        placemarks[1].getElementsByTagName('coordinates')
      ).toHaveLength(0);
      expect(placemarks[1].getElementsByTagName('address')[0]?.textContent).toBe(
        'Nara Park, Nara'
      );
    });

    it('triggers browser Blob download via downloadTripGoogleMyMapsKml', () => {
      const createObjectURL = jest.fn(() => 'blob:mock-kml-url');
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

      const filename = downloadTripGoogleMyMapsKml(sampleTrip, [
        {
          id: 'k1',
          title: 'Senso-ji',
          lat: 35.7148,
          lng: 139.7967,
          dayIndex: 0,
          order: 0,
        },
      ]);

      expect(filename).toBe('tokyo-kyoto-spring-2026-2026-04-01.kml');
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-kml-url');

      clickSpy.mockRestore();
    });
  });
});

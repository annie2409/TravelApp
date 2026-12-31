// src/__tests__/placeParser.test.ts
import {
  dedupeKey,
  extractPrimaryLocationName,
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
  resolveActivityTitle,
} from '../lib/placeParser';

describe('parseGoogleMapsUrl', () => {
  it('keeps the destination ID for directions and decodes embedded place ID queries', () => {
    const id = 'ChIJ3S-JXmauEmsRUcIaWtf4MzE';
    const trip = 'https://www.google.com/maps/dir/?origin_place_id=ChIJN1t_tDeuEmsRUsoyG83frY4' +
      '&destination=Opera+House&destination_place_id=' + id;
    expect(parseGoogleMapsUrl(trip)).toMatchObject({ googlePlaceId: id, name: 'Opera House' });
    const pin = 'Opera House\nhttps://maps.google.com/?q=place_id%3A' + id + '&ll=-33.85,151.21';
    expect(parseGoogleMapsUrl(pin)).toMatchObject({ googlePlaceId: id, name: 'Opera House', lat: -33.85 });
  });

  it('recognises a bare ChIJ Place ID', () => {
    const result = parseGoogleMapsUrl('ChIJN1t_tDeuEmsRUsoyG83frY4');
    expect(result.kind).toBe('placeId');
    expect(result.googlePlaceId).toBe('ChIJN1t_tDeuEmsRUsoyG83frY4');
    expect(result.raw).toBe('ChIJN1t_tDeuEmsRUsoyG83frY4');
  });

  it('extracts Place ID from place_id= and query_place_id= query params alongside query name', () => {
    const url =
      'https://www.google.com/maps/search/?api=1&query=Sydney+Opera+House&query_place_id=ChIJ3S-JXmauEmsRUcIaWtf4MzE';
    const result = parseGoogleMapsUrl(url);
    expect(result.kind).toBe('placeId');
    expect(result.googlePlaceId).toBe('ChIJ3S-JXmauEmsRUcIaWtf4MzE');
    expect(result.name).toBe('Sydney Opera House');
  });

  it('extracts Place ID, name, and coordinates together from !1s data pattern URLs', () => {
    const url =
      'https://www.google.com/maps/place/Opera+House/@-33.8567844,151.2152967,15z/data=!4m2!3m1!1sChIJ3S-JXmauEmsRUcIaWtf4MzE';
    const result = parseGoogleMapsUrl(url);
    expect(result.kind).toBe('placeId');
    expect(result.googlePlaceId).toBe('ChIJ3S-JXmauEmsRUcIaWtf4MzE');
    expect(result.name).toBe('Opera House');
    expect(result.lat).toBeCloseTo(-33.8567844);
    expect(result.lng).toBeCloseTo(151.2152967);
  });

  it('prefers exact !3d!4d pin coordinates over shifted @ camera center', () => {
    const url =
      'https://www.google.com/maps/place/Sydney+Opera+House/@-33.8567844,151.213108,17z/data=!3m1!4b1!4m6!3m5!1s0x6b12ae665e892fdd:0x3133f8d75a1ac251!8m2!3d-33.8567844!4d151.2152967';
    const result = parseGoogleMapsUrl(url);
    expect(result.kind).toBe('coords');
    expect(result.name).toBe('Sydney Opera House');
    expect(result.lat).toBeCloseTo(-33.8567844);
    expect(result.lng).toBeCloseTo(151.2152967);
  });

  it('extracts name, lat, lng from a full maps place URL and regional domains', () => {
    const url =
      'https://www.google.com.au/maps/place/Eiffel+Tower/@48.8583701,2.2944813,17z';
    const result = parseGoogleMapsUrl(url);
    expect(result.kind).toBe('coords');
    expect(result.name).toBe('Eiffel Tower');
    expect(result.lat).toBeCloseTo(48.8583701);
    expect(result.lng).toBeCloseTo(2.2944813);
  });

  it('parses @lat,lng viewport URLs and ?q=lat,lng URLs', () => {
    const viewport = parseGoogleMapsUrl(
      'https://www.google.com/maps/@35.6585805,139.7454329,17z'
    );
    expect(viewport.kind).toBe('coords');
    expect(viewport.lat).toBeCloseTo(35.6585805);
    expect(viewport.lng).toBeCloseTo(139.7454329);

    const qCoords = parseGoogleMapsUrl(
      'https://maps.google.com/?q=-33.8568,151.2153'
    );
    expect(qCoords.kind).toBe('coords');
    expect(qCoords.lat).toBeCloseTo(-33.8568);
    expect(qCoords.lng).toBeCloseTo(151.2153);
  });

  it('parses query-only Maps URLs', () => {
    const result = parseGoogleMapsUrl(
      'https://maps.google.com/?q=Louvre+Museum,+Paris'
    );
    expect(result.kind).toBe('query');
    expect(result.name).toBe('Louvre Museum, Paris');
  });

  it('returns short for maps.app.goo.gl and goo.gl/maps links including share-sheet titles', () => {
    const short1 = parseGoogleMapsUrl('https://maps.app.goo.gl/abc123XYZ');
    expect(short1.kind).toBe('short');
    expect(short1.shortUrl).toBe('https://maps.app.goo.gl/abc123XYZ');

    const short2 = parseGoogleMapsUrl(
      'Bennelong Restaurant\nhttps://goo.gl/maps/xyz987?g_st=ic'
    );
    expect(short2.kind).toBe('short');
    expect(short2.name).toBe('Bennelong Restaurant');
    expect(short2.shortUrl).toBe('https://goo.gl/maps/xyz987?g_st=ic');
  });

  it('returns unknown for unrecognised input and detects Google Maps URLs accurately', () => {
    expect(parseGoogleMapsUrl('https://example.com/some-place').kind).toBe(
      'unknown'
    );
    expect(isGoogleMapsUrlInput('https://maps.app.goo.gl/abc123')).toBe(true);
    expect(isGoogleMapsUrlInput('https://goo.gl/maps/abc123')).toBe(true);
    expect(
      isGoogleMapsUrlInput('https://www.google.com/maps/place/Tokyo/@35.68,139.76,12z')
    ).toBe(true);
    expect(isGoogleMapsUrlInput('Sydney Opera House')).toBe(false);
    expect(isGoogleMapsUrlInput('https://example.com/maps/place')).toBe(false);
  });

  it('trims whitespace before parsing', () => {
    const result = parseGoogleMapsUrl('  ChIJN1t_tDeuEmsRUsoyG83frY4  ');
    expect(result.kind).toBe('placeId');
    expect(result.googlePlaceId).toBe('ChIJN1t_tDeuEmsRUsoyG83frY4');
  });
});

describe('dedupeKey', () => {
  it('uses gpid prefix when googlePlaceId is present', () => {
    const key = dedupeKey({
      googlePlaceId: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
      name: 'Somewhere',
    });
    expect(key).toBe('gpid:ChIJN1t_tDeuEmsRUsoyG83frY4');
  });

  it('builds name+coords key when no googlePlaceId', () => {
    const key = dedupeKey({
      name: 'Eiffel Tower',
      lat: 48.8583701,
      lng: 2.2944813,
    });
    expect(key).toBe('n:eiffel tower|48.858,2.294');
  });

  it('uses noll when coords are missing', () => {
    const key = dedupeKey({ name: 'Mystery Place' });
    expect(key).toBe('n:mystery place|noll');
  });

  it('normalises extra spaces in name', () => {
    const key = dedupeKey({ name: '  Eiffel   Tower  ' });
    expect(key).toBe('n:eiffel tower|noll');
  });

  it('ignores googlePlaceId when null', () => {
    const key = dedupeKey({
      googlePlaceId: null,
      name: 'Test',
      lat: 1.0,
      lng: 2.0,
    });
    expect(key).toBe('n:test|1.000,2.000');
  });
});

describe('extractPrimaryLocationName & resolveActivityTitle', () => {
  it('extracts concise primary names from manual places and multi-part addresses', () => {
    expect(extractPrimaryLocationName('Shibuya Sky')).toBe('Shibuya Sky');
    expect(
      extractPrimaryLocationName('Tsukiji Outer Market, Chuo City, Tokyo')
    ).toBe('Tsukiji Outer Market');
    expect(extractPrimaryLocationName('123, Main St')).toBe('123 Main St');
    expect(extractPrimaryLocationName('123, Main St, Melbourne')).toBe(
      '123 Main St'
    );
    expect(extractPrimaryLocationName('2-3-1, Asakusa, Taito City, Tokyo')).toBe(
      '2-3-1 Asakusa'
    );
    expect(extractPrimaryLocationName('7-Eleven, Shibuya, Tokyo')).toBe(
      '7-Eleven'
    );
    expect(extractPrimaryLocationName('Pier 39, San Francisco')).toBe('Pier 39');
    expect(extractPrimaryLocationName('48.8584, 2.2945 (Eiffel Tower)')).toBe(
      'Eiffel Tower'
    );
    expect(extractPrimaryLocationName('-33.8568, 151.2153')).toBe(
      '-33.8568, 151.2153'
    );
    expect(
      extractPrimaryLocationName(
        'https://www.google.com/maps/place/Senso-ji+Temple/@35.7148,139.7967,17z'
      )
    ).toBe('Senso-ji Temple');
    expect(extractPrimaryLocationName('   ')).toBe('');
    expect(extractPrimaryLocationName(', , ')).toBe('');
  });

  it('resolves activity title from explicit input, structured place, or manual location', () => {
    expect(
      resolveActivityTitle({
        title: '  Morning Matcha  ',
        location: 'Uji, Kyoto',
      })
    ).toBe('Morning Matcha');

    expect(
      resolveActivityTitle({
        title: '   ',
        location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
        selectedPlace: {
          name: 'Senso-ji Temple',
          location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
        },
      })
    ).toBe('Senso-ji Temple');

    // Manual edit after selection derives from current location string
    expect(
      resolveActivityTitle({
        title: '',
        location: 'Ichiran Shibuya, Jinnan, Shibuya, Tokyo',
        selectedPlace: {
          name: 'Senso-ji Temple',
          location: '2-3-1 Asakusa, Taito City, Tokyo, Japan',
        },
      })
    ).toBe('Ichiran Shibuya');

    expect(
      resolveActivityTitle({
        title: '',
        location: 'https://maps.app.goo.gl/xyz',
        resolvedLinkName: 'Senso-ji Temple',
      })
    ).toBe('Senso-ji Temple');

    expect(resolveActivityTitle({ title: '  ', location: '  ' })).toBe('');
  });
});

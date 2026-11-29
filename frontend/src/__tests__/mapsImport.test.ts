import {
  classifyMapsListUrl,
  myMapsKmlUrl,
  parseMapsImportText,
} from '../lib/mapsImport';

const takeoutSample = `{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [2.2944813, 48.8583701] },
      "properties": {
        "date": "2024-01-01T00:00:00Z",
        "google_maps_url": "https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2944813,17z/data=!1sChIJLU7jZClu5kcR4PcOOO6p3I0",
        "location": {
          "name": "Eiffel Tower",
          "address": "Champ de Mars, Paris"
        }
      }
    },
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [151.2153, -33.8568] },
      "properties": {
        "Location": {
          "Name": "Sydney Opera House",
          "Address": "Bennelong Point",
          "Google Maps URL": "https://www.google.com/maps/search/?api=1&place_id=ChIJ3S-JXmauEmsRUcIaWtf4MzE"
        }
      }
    }
  ]
}`;

const kmlSample = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>Blue Bottle Coffee</name>
      <description>123 Main St</description>
      <Point><coordinates>-122.4194,37.7749,0</coordinates></Point>
    </Placemark>
  </Document>
</kml>`;

describe('parseMapsImportText', () => {
  it('parses Takeout Saved Places GeoJSON', () => {
    const result = parseMapsImportText(takeoutSample, 'Saved Places.json');
    expect(result.source).toBe('takeout-json');
    expect(result.candidates).toHaveLength(2);
    expect(result.candidates[0].name).toBe('Eiffel Tower');
    expect(result.candidates[0].lat).toBeCloseTo(48.8583701);
    expect(result.candidates[0].lng).toBeCloseTo(2.2944813);
    expect(result.candidates[1].googlePlaceId).toBe('ChIJ3S-JXmauEmsRUcIaWtf4MzE');
  });

  it('parses KML placemarks', () => {
    const result = parseMapsImportText(kmlSample, 'mymap.kml');
    expect(result.source).toBe('kml');
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].name).toBe('Blue Bottle Coffee');
    expect(result.candidates[0].lng).toBeCloseTo(-122.4194);
    expect(result.candidates[0].lat).toBeCloseTo(37.7749);
  });

  it('parses CSV Takeout-style exports', () => {
    const csv = [
      'Title,Note,URL,Comment',
      'Louvre,,"https://www.google.com/maps/place/Louvre/@48.8606,2.3376,17z",',
    ].join('\n');
    const result = parseMapsImportText(csv, 'saved.csv');
    expect(result.source).toBe('csv');
    expect(result.candidates[0].name).toBe('Louvre');
    expect(result.candidates[0].lat).toBeCloseTo(48.8606);
  });

  it('dedupes identical rows within one file', () => {
    const feature = `{
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [2.2944813, 48.8583701] },
      "properties": {
        "google_maps_url": "https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2944813,17z/data=!1sChIJLU7jZClu5kcR4PcOOO6p3I0",
        "location": { "name": "Eiffel Tower", "address": "Champ de Mars, Paris" }
      }
    }`;
    const doubled = `{"type":"FeatureCollection","features":[${feature},${feature}]}`;
    const result = parseMapsImportText(doubled, 'Saved Places.json');
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].name).toBe('Eiffel Tower');
  });
});

describe('classifyMapsListUrl', () => {
  it('detects My Maps mid', () => {
    const info = classifyMapsListUrl(
      'https://www.google.com/maps/d/viewer?mid=1AbCdEfGhIjKlMnOp&ll=0,0'
    );
    expect(info.kind).toBe('my-maps');
    expect(info.mid).toBe('1AbCdEfGhIjKlMnOp');
    expect(myMapsKmlUrl(info.mid!)).toContain('mid=1AbCdEfGhIjKlMnOp');
  });

  it('detects short share links', () => {
    expect(classifyMapsListUrl('https://maps.app.goo.gl/abc123').kind).toBe('short');
  });

  it('rejects plain place URLs as list imports', () => {
    expect(
      classifyMapsListUrl(
        'https://www.google.com/maps/place/Eiffel+Tower/@48.8583701,2.2944813,17z'
      ).kind
    ).toBe('unknown');
  });
});

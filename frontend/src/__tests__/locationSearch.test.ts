import { parseLocationResults, searchLocations } from '@/lib/locationSearch';

const feature = {
  geometry: { coordinates: [108.224, 16.0685] },
  properties: {
    name: 'Da Nang',
    city: 'Da Nang',
    country: 'Vietnam',
    osm_id: 1,
    osm_type: 'R',
  },
};
it('normalizes addresses and coordinates without inventing a Google Place ID', () => {
  expect(
    parseLocationResults({
      features: [
        feature,
        feature,
        { ...feature, geometry: { coordinates: [200, NaN] } },
      ],
    }),
  ).toEqual([
    {
      id: 'R:1',
      name: 'Da Nang',
      address: 'Da Nang, Vietnam',
      lat: 16.0685,
      lng: 108.224,
      placeId: '',
    },
  ]);
});
it('keeps zero coordinates valid and skips incomplete locations', () => {
  expect(
    parseLocationResults({
      features: [{ ...feature, geometry: { coordinates: [0, 0] } }, {}],
    })[0],
  ).toMatchObject({ lat: 0, lng: 0 });
});
it('encodes worldwide queries, caches results and does not search Maps URLs', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({ features: [feature] }),
    });
  await searchLocations('Đà Nẵng');
  await searchLocations('Đà Nẵng');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(jest.mocked(fetch).mock.calls[0][0]).toContain(
    encodeURIComponent('Đà Nẵng'),
  );
  expect(await searchLocations('https://maps.google.com/?q=DaNang')).toEqual(
    [],
  );
  expect(fetch).toHaveBeenCalledTimes(1);
});

/**
 * Dynamic Expo config: injects Android Google Maps API key into the
 * react-native-maps config plugin when EXPO_PUBLIC_GOOGLE_MAPS_API_KEY is set.
 * Never commit the key — it comes from mobile/.env (env:pull / Secret Manager).
 */
const appJson = require('./app.json');

const mapsApiKey = String(
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || ''
).trim();

const plugins = (appJson.expo.plugins || []).map((plugin) => {
  if (plugin === 'react-native-maps') {
    return mapsApiKey
      ? ['react-native-maps', { androidGoogleMapsApiKey: mapsApiKey }]
      : 'react-native-maps';
  }
  if (Array.isArray(plugin) && plugin[0] === 'react-native-maps') {
    const existing =
      plugin[1] && typeof plugin[1] === 'object' ? plugin[1] : {};
    return mapsApiKey
      ? ['react-native-maps', { ...existing, androidGoogleMapsApiKey: mapsApiKey }]
      : ['react-native-maps', { ...existing }];
  }
  return plugin;
});

module.exports = {
  ...appJson,
  expo: {
    ...appJson.expo,
    plugins,
    extra: {
      ...(appJson.expo.extra || {}),
      androidGoogleMapsApiKeyConfigured: Boolean(mapsApiKey),
    },
  },
};

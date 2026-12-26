const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const environment = {
  production: false,
  apiUrl: isLocalhost ? `http://${window.location.hostname}:3000/api` : '/api',
  openApiUrl: isLocalhost
    ? `http://${window.location.hostname}:3000/api/openapi.json`
    : '/api/openapi.json',
  logLevel: 'debug',
  enableMockData: false,
  enableGooglePlaceReviewsFetch: true,
  maintenanceMode: false,
  social: {
    instagramUrl: 'https://www.instagram.com/mineli.ink/'
  }
};

/* S111 – site configuration
   Only the PUBLIC Google client ID belongs here. Never put the client_secret in front-end code. */
window.S111_CONFIG = {
  GOOGLE_CLIENT_ID: '137744013023-2uvqgmcq2u0so4bres9slip93v6139on.apps.googleusercontent.com',
  VIDEO_ID: 'lnry8j', // Streamable video for the 🎬 button

  // bbox = [west, south, east, north] of each map image
  COUNTRIES: {
    AU: { name: 'Australia', flag: 'https://flagcdn.com/au.svg', dial: '+61',
          phoneRe: /^(\+?61|0)4\d{8}$/, phoneHint: '04xx xxx xxx',
          cities: ['SY', 'MB'] },
    UK: { name: 'United Kingdom', flag: 'https://flagcdn.com/gb.svg', dial: '+44',
          phoneRe: /^(\+?44|0)7\d{9}$/, phoneHint: '07xxx xxxxxx',
          cities: ['LN', 'LV'] },
    US: { name: 'United States', flag: 'https://flagcdn.com/us.svg', dial: '+1',
          phoneRe: /^(\+?1)?[2-9]\d{9}$/, phoneHint: '(xxx) xxx-xxxx',
          cities: ['NY', 'LA'] }
  },

  CITIES: {
    SY: { name: 'Sydney',        region: 'New South Wales', country: 'AU',
          bbox: [151.1033, -33.9722, 151.3197, -33.7913] /* centred on -33.881733, 151.211524 (20 x 20 km) */,
          map: 'https://i.ibb.co/NdF8SY04/au-sy.jpg' },
    MB: { name: 'Melbourne',     region: 'Victoria',        country: 'AU',
          bbox: [144.8903, -37.9180, 145.0684, -37.7380],
          map: 'https://i.ibb.co/FL60Q2xz/au-mb.jpg' },
    LN: { name: 'London',        region: 'England',         country: 'UK',
          bbox: [-0.4856, 51.1956, 0.2256, 51.7189],
          map: 'https://i.ibb.co/0yNDCvSw/uk-ln.jpg' },
    LV: { name: 'Liverpool',     region: 'England',         country: 'UK',
          bbox: [-3.3681, 53.1834, -2.6151, 53.6334],
          map: 'https://i.ibb.co/xq2JBg7c/uk-lv-BRISI.jpg' }, // NOTE: this upload currently shows London – replace when you have the Liverpool map
    NY: { name: 'New York City', region: 'New York',        country: 'US',
          bbox: [-74.2832, 40.4290, -73.6905, 40.8788],
          map: 'https://i.ibb.co/671NN7Xj/us-ny.jpg' },
    LA: { name: 'Los Angeles',   region: 'California',      country: 'US',
          bbox: [-118.5400, 33.8250, -117.9960, 34.2750],
          map: 'https://i.ibb.co/5hd2k2F0/us-la.jpg' }
  }
};

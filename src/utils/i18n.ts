import type { Language } from '../types/telemetry';

export interface Translations {
  brand: string;
  navGlobe: string;
  navFlat: string;
  navMeasure: string;
  navReset: string;
  locateMe: string;
  searchPlaceholder: string;
  searching: string;
  noResults: string;
  controlsTitle: string;
  motionFilterTitle: string;
  filterAll: string;
  filterMoving: string;
  filterStationary: string;
  movingSummary: string;
  stationarySummary: string;
  layersTitle: string;
  layerFlights: string;
  layerFlightsDesc: string;
  layerSatellites: string;
  layerSatellitesDesc: string;
  layerEarthquakes: string;
  layerEarthquakesDesc: string;
  layerHubs: string;
  layerHubsDesc: string;
  layerRadar: string;
  layerRadarDesc: string;
  layerTerminator: string;
  layerTerminatorDesc: string;
  basemapTitle: string;
  baseSatellite: string;
  baseHybrid: string;
  baseTopo: string;
  baseDark: string;
  bookmarksTitle: string;
  radarOpacity: string;
  refreshData: string;
  updatedAt: string;
  statusMoving: string;
  statusStationary: string;
  statusActiveQuake: string;
  statusSettledQuake: string;
  inspectTitle: string;
  flightTitle: string;
  satTitle: string;
  quakeTitle: string;
  hubTitle: string;
  coordinates: string;
  altitude: string;
  speed: string;
  heading: string;
  verticalRate: string;
  registration: string;
  aircraftType: string;
  footprint: string;
  noradId: string;
  magnitude: string;
  depth: string;
  age: string;
  minutesAgo: string;
  hoursAgo: string;
  weatherTitle: string;
  temperature: string;
  wind: string;
  clouds: string;
  humidity: string;
  precipitation: string;
  elevation: string;
  daytime: string;
  nighttime: string;
  follow: string;
  following: string;
  stopFollow: string;
  centerHere: string;
  measureActive: string;
  measureDistance: string;
  measurePoints: string;
  clearMeasure: string;
  legendMoving: string;
  legendSeismic: string;
  legendStationary: string;
  cursorLabel: string;
  zoomLabel: string;
  sourceLabel: string;
  clickMapTip: string;
  showPanel: string;
  hidePanel: string;
  loadingLive: string;
  feedError: string;
  tsunamiFlag: string;
  yes: string;
  no: string;
  openUsgs: string;
  utcTime: string;
  bstTime: string;
  groundedNote: string;
  inFlightNote: string;
  orbitNote: string;
  stationaryNote: string;
}

const BN: Translations = {
  brand: 'মহাকাশ দৃষ্টি',
  navGlobe: '৩ডি গ্লোব',
  navFlat: 'সমতল ম্যাপ',
  navMeasure: 'দূরত্ব মাপুন',
  navReset: 'রিসেট',
  locateMe: 'আমার অবস্থান',
  searchPlaceholder: 'শহর, দেশ বা স্থান খুঁজুন (যেমন: ঢাকা)...',
  searching: 'খোঁজা হচ্ছে...',
  noResults: 'কোনো স্থান পাওয়া যায়নি',
  controlsTitle: 'নিয়ন্ত্রণ প্যানেল',
  motionFilterTitle: 'চলাচলের অবস্থা',
  filterAll: 'সব দেখুন',
  filterMoving: 'চলমান',
  filterStationary: 'স্থির',
  movingSummary: 'চলমান বস্তু',
  stationarySummary: 'স্থির বস্তু ও কেন্দ্র',
  layersTitle: 'স্যাটেলাইট ও লাইভ লেয়ার',
  layerFlights: 'বিমান চলাচল',
  layerFlightsDesc: 'উড়ন্ত (চলমান) ও রানওয়েতে থাকা (স্থির) বিমান',
  layerSatellites: 'স্যাটেলাইট ও ISS',
  layerSatellitesDesc: 'কক্ষপথে ঘূর্ণায়মান বাস্তব স্যাটেলাইট (SGP4)',
  layerEarthquakes: 'ভূমিকম্প পর্যবেক্ষণ',
  layerEarthquakesDesc: 'USGS গত ২৪ ঘণ্টার M2.5+ ভূকম্পন',
  layerHubs: 'বন্দর ও স্থির কেন্দ্র',
  layerHubsDesc: 'সমুদ্রবন্দর, খাল, বিমানবন্দর ও স্পেসপোর্ট',
  layerRadar: 'বৃষ্টি ও মেঘ রাডার',
  layerRadarDesc: 'RainViewer বাস্তব বৈশ্বিক আবহাওয়া রাডার',
  layerTerminator: 'দিন ও রাতের ছায়া',
  layerTerminatorDesc: 'বর্তমান সূর্যালোক অনুযায়ী পৃথিবীর রাতের অংশ',
  basemapTitle: 'মানচিত্রের ধরন',
  baseSatellite: 'স্যাটেলাইট',
  baseHybrid: 'নামসহ স্যাটেলাইট',
  baseTopo: 'টপোগ্রাফিক',
  baseDark: 'রাতের ম্যাপ',
  bookmarksTitle: 'দ্রুত গন্তব্য',
  radarOpacity: 'রাডারের স্বচ্ছতা',
  refreshData: 'তথ্য হালনাগাদ',
  updatedAt: 'আপডেট',
  statusMoving: 'চলমান',
  statusStationary: 'স্থির',
  statusActiveQuake: 'সাম্প্রতিক সক্রিয় কম্পন',
  statusSettledQuake: 'পূর্ববর্তী স্থিতিশীল ভূকম্পন',
  inspectTitle: 'স্থানের তথ্য ও আবহাওয়া',
  flightTitle: 'বিমানের লাইভ তথ্য',
  satTitle: 'স্যাটেলাইট টেলিমেট্রি',
  quakeTitle: 'ভূমিকম্পের বিবরণ',
  hubTitle: 'স্থির স্থাপনা ও কেন্দ্র',
  coordinates: 'অক্ষাংশ / দ্রাঘিমাংশ',
  altitude: 'উচ্চতা',
  speed: 'গতিবেগ',
  heading: 'দিকনির্দেশ',
  verticalRate: 'ওঠানামার হার',
  registration: 'নিবন্ধন নম্বর',
  aircraftType: 'বিমানের ধরন',
  footprint: 'কভারেজ ব্যাসার্ধ',
  noradId: 'NORAD আইডি',
  magnitude: 'মাত্রা (Magnitude)',
  depth: 'গভীরতা',
  age: 'সময়কাল',
  minutesAgo: 'মিনিট আগে',
  hoursAgo: 'ঘণ্টা আগে',
  weatherTitle: 'বর্তমান আবহাওয়া',
  temperature: 'তাপমাত্রা',
  wind: 'বাতাসের গতি',
  clouds: 'মেঘাচ্ছন্নতা',
  humidity: 'আর্দ্রতা',
  precipitation: 'বৃষ্টিপাত',
  elevation: 'ভূমির উচ্চতা',
  daytime: 'দিন',
  nighttime: 'রাত',
  follow: 'অনুসরণ করুন',
  following: 'অনুসরণ চলছে',
  stopFollow: 'অনুসরণ থামান',
  centerHere: 'কেন্দ্রে আনুন',
  measureActive: 'ম্যাপে দুটি বা ততোধিক স্থানে ক্লিক করুন',
  measureDistance: 'মোট দূরত্ব',
  measurePoints: 'বিন্দু',
  clearMeasure: 'মুছে ফেলুন',
  legendMoving: 'চলমান (বিমান / স্যাটেলাইট)',
  legendSeismic: 'ভূমিকম্প (USGS)',
  legendStationary: 'স্থির (বন্দর / ভূমিতে বিমান)',
  cursorLabel: 'কার্সর',
  zoomLabel: 'জুম',
  sourceLabel: 'উৎস',
  clickMapTip: 'যেকোনো স্থানে ক্লিক করে আবহাওয়া ও স্থানাঙ্ক দেখুন',
  showPanel: 'নিয়ন্ত্রণ',
  hidePanel: 'লুকান',
  loadingLive: 'লাইভ স্যাটেলাইট ও বিমানের তথ্য আনা হচ্ছে...',
  feedError: 'কিছু লাইভ ফিড সাময়িকভাবে পাওয়া যায়নি',
  tsunamiFlag: 'সুনামি সতর্কতা',
  yes: 'হ্যাঁ',
  no: 'না',
  openUsgs: 'USGS বিস্তারিত দেখুন',
  utcTime: 'UTC',
  bstTime: 'বাংলাদেশ',
  groundedNote: 'এই বিমানটি বর্তমানে ভূমিতে/রানওয়েতে স্থির অবস্থায় আছে।',
  inFlightNote: 'এই বিমানটি বর্তমানে আকাশে চলমান অবস্থায় আছে।',
  orbitNote: 'এই স্যাটেলাইটটি পৃথিবীর কক্ষপথে প্রতিনিয়ত ঘুরছে।',
  stationaryNote: 'এটি একটি স্থির ভৌগোলিক স্থাপনা বা বন্দর।',
};

const EN: Translations = {
  brand: 'Orbital View',
  navGlobe: '3D Globe',
  navFlat: 'Flat Map',
  navMeasure: 'Measure',
  navReset: 'Reset',
  locateMe: 'My Location',
  searchPlaceholder: 'Search city, country, or place...',
  searching: 'Searching...',
  noResults: 'No locations found',
  controlsTitle: 'Control Console',
  motionFilterTitle: 'Movement Filter',
  filterAll: 'All',
  filterMoving: 'Moving',
  filterStationary: 'Stationary',
  movingSummary: 'Moving Objects',
  stationarySummary: 'Stationary / Ground',
  layersTitle: 'Satellite & Live Layers',
  layerFlights: 'Live Aircraft',
  layerFlightsDesc: 'Airborne (moving) & grounded (stationary) flights',
  layerSatellites: 'Satellites & ISS',
  layerSatellitesDesc: 'Real-time SGP4 orbital positions from CelesTrak',
  layerEarthquakes: 'Seismic Activity',
  layerEarthquakesDesc: 'USGS M2.5+ earthquakes in the last 24 hours',
  layerHubs: 'Ports & Fixed Hubs',
  layerHubsDesc: 'Major seaports, canals, airports, and spaceports',
  layerRadar: 'Weather Radar',
  layerRadarDesc: 'RainViewer global precipitation overlay',
  layerTerminator: 'Day / Night Shadow',
  layerTerminatorDesc: 'Real-time solar terminator across Earth',
  basemapTitle: 'Base Imagery',
  baseSatellite: 'Satellite',
  baseHybrid: 'With Labels',
  baseTopo: 'Topographic',
  baseDark: 'Dark Map',
  bookmarksTitle: 'Quick Destinations',
  radarOpacity: 'Radar Opacity',
  refreshData: 'Refresh Live Feeds',
  updatedAt: 'Updated',
  statusMoving: 'Moving',
  statusStationary: 'Stationary',
  statusActiveQuake: 'Recent Active Quake',
  statusSettledQuake: 'Past Settled Quake',
  inspectTitle: 'Location & Weather',
  flightTitle: 'Aircraft Telemetry',
  satTitle: 'Satellite Telemetry',
  quakeTitle: 'Seismic Event',
  hubTitle: 'Stationary Infrastructure',
  coordinates: 'Coordinates',
  altitude: 'Altitude',
  speed: 'Speed',
  heading: 'Heading',
  verticalRate: 'Vertical Rate',
  registration: 'Registration',
  aircraftType: 'Aircraft Type',
  footprint: 'Footprint Radius',
  noradId: 'NORAD ID',
  magnitude: 'Magnitude',
  depth: 'Depth',
  age: 'Elapsed Time',
  minutesAgo: 'min ago',
  hoursAgo: 'hr ago',
  weatherTitle: 'Live Weather',
  temperature: 'Temperature',
  wind: 'Wind Speed',
  clouds: 'Cloud Cover',
  humidity: 'Humidity',
  precipitation: 'Precipitation',
  elevation: 'Elevation',
  daytime: 'Daylight',
  nighttime: 'Night',
  follow: 'Follow Target',
  following: 'Following',
  stopFollow: 'Stop Following',
  centerHere: 'Center Map',
  measureActive: 'Click two or more points on the map to measure',
  measureDistance: 'Total Distance',
  measurePoints: 'pts',
  clearMeasure: 'Clear',
  legendMoving: 'Moving (Flights / Satellites)',
  legendSeismic: 'Seismic (USGS)',
  legendStationary: 'Stationary (Ports / Grounded)',
  cursorLabel: 'Cursor',
  zoomLabel: 'Zoom',
  sourceLabel: 'Source',
  clickMapTip: 'Click anywhere on Earth to inspect coordinates and live weather',
  showPanel: 'Controls',
  hidePanel: 'Hide',
  loadingLive: 'Fetching live satellite & aircraft feeds...',
  feedError: 'Some live feeds are temporarily unavailable',
  tsunamiFlag: 'Tsunami Alert',
  yes: 'Yes',
  no: 'No',
  openUsgs: 'Open USGS Report',
  utcTime: 'UTC',
  bstTime: 'Dhaka',
  groundedNote: 'This aircraft is currently stationary on the ground.',
  inFlightNote: 'This aircraft is actively moving in flight.',
  orbitNote: 'This satellite is continuously orbiting Earth.',
  stationaryNote: 'This is a fixed ground facility or maritime port.',
};

export function getT(lang: Language): Translations {
  return lang === 'bn' ? BN : EN;
}

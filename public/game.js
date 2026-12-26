import * as THREE from 'three';

/* ============================================================
   SKYDIVING — 3D Precision Landing Game
   Pure Three.js + Vanilla JS, Cloudflare Pages ready.
   ============================================================ */

const STORAGE_BEST = 'flare_best_score_v1';
const STORAGE_MUTE = 'flare_muted_v1';
const STORAGE_NAME = 'skydiving_player_name_v1';
const STORAGE_PLAYER_ID = 'skydiving_player_id_v1';
const STORAGE_TRIES = 'skydiving_tries_v1';
const FIREBASE_DB_URL = 'https://skydive-dc0d3-default-rtdb.asia-southeast1.firebasedatabase.app';
const LEADERBOARD_API = `${FIREBASE_DB_URL}/leaderboard.json`;

// Easy-to-edit promo banner copy (hillside billboard beyond the runway)
// Exact proportion requested: line 1 font = 20, line 2 font = 5 (4:1 ratio!)
const PROMO_BANNER = {
  line1: 'YOUR PROMOTION HERE',
  line2: '@ladlagames',
};

// World & Gameplay Constants
const TARGET_X = 0;
const TARGET_Z = 0;
const TARGET_RADIUS = 44; // Outer ring of scoring target zone (meters)
const RUNWAY_WIDTH = 24;
const RUNWAY_LENGTH = 176;
const PAD_HEIGHT = 0.06;

const PILOT_FEET_OFFSET = 2.86; // Distance from canopy origin to pilot boots
const START_ALT = 118;
const START_Z = 345;

// Glide Physics Tuning
const TRIM_SPEED = 14.8;
const STALL_SPEED = 6.9;
const MAX_SPEED = 25.0;
const TRIM_SINK = 4.65;
const MAX_BANK_RAD = 0.76; // ~43.5 deg
const TURN_RATE = 1.32;

// DOM References
const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const hudAlt = document.getElementById('hud-alt');
const hudSpd = document.getElementById('hud-spd');
const hudVsi = document.getElementById('hud-vsi');
const hudVsiWrap = document.getElementById('hud-vsi-wrap');
const hudDist = document.getElementById('hud-dist');
const hudTry = document.getElementById('hud-try');
const hudWindSpd = document.getElementById('hud-wind-spd');
const windArrowEl = document.getElementById('wind-arrow');
const flareCueEl = document.getElementById('flare-cue');

const touchControlsEl = document.getElementById('touch-controls');
const btnTouchLeft = document.getElementById('touch-left');
const btnTouchRight = document.getElementById('touch-right');
const btnTouchDive = document.getElementById('touch-dive');
const btnTouchFlare = document.getElementById('touch-flare');
const steerPadEl = document.getElementById('steer-pad');

const startOverlay = document.getElementById('start-overlay');
const ticketDateEl = document.getElementById('ticket-date');
const ticketNumEl = document.getElementById('ticket-num');
const ticketFooterEl = document.getElementById('ticket-footer');
const plateRegionEl = document.getElementById('plate-region');
const routeDestCodeEl = document.getElementById('route-dest-code');
const routeDestSubEl = document.getElementById('route-dest-sub');
const passBarcodeTextEl = document.getElementById('pass-barcode-text');
const plateFieldEl = document.getElementById('plate-field');
const startForm = document.getElementById('start-form');
const playerNameInput = document.getElementById('player-name');
const nameErrorEl = document.getElementById('name-error');
const btnControlsTip = document.getElementById('btn-controls-tip');
const controlsTipBox = document.getElementById('controls-tip-box');

const resultOverlay = document.getElementById('result-overlay');
const resultRating = document.getElementById('result-rating');
const newBestBadge = document.getElementById('new-best-badge');
const resultScore = document.getElementById('result-score');
const resultBreakdown = document.getElementById('result-breakdown');
const resultDist = document.getElementById('result-dist');
const resultSpeed = document.getElementById('result-speed');
const resultAirspeed = document.getElementById('result-airspeed');
const resultTries = document.getElementById('result-tries');
const resultRankSub = document.getElementById('result-rank-sub');
const btnAgain = document.getElementById('btn-again');

const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnRestartHud = document.getElementById('btn-restart-hud');

const btnLeaderboardHud = document.getElementById('btn-leaderboard-hud');
const btnLeaderboardStart = document.getElementById('btn-leaderboard-start');
const btnLeaderboardResult = document.getElementById('btn-leaderboard-result');
const lbOverlay = document.getElementById('leaderboard-overlay');
const lbModePill = document.getElementById('lb-mode-pill');
const lbStatPilots = document.getElementById('lb-stat-pilots');
const lbStatAttempts = document.getElementById('lb-stat-attempts');
const lbStatPerfect = document.getElementById('lb-stat-perfect');
const lbList = document.getElementById('lb-list');
const lbMyRankNum = document.getElementById('lb-my-rank-num');
const lbPlayerNote = document.getElementById('lb-player-note');
const btnLbClose = document.getElementById('btn-lb-close');
const btnChangeName = document.getElementById('btn-change-name');

/* ============================================================
   Persistence
   ============================================================ */
function loadBestScore() {
  try {
    const val = parseInt(localStorage.getItem(STORAGE_BEST) || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    localStorage.setItem(STORAGE_BEST, String(score));
  } catch {
    // ignore storage errors
  }
}

function loadMuted() {
  try {
    return localStorage.getItem(STORAGE_MUTE) === '1';
  } catch {
    return false;
  }
}

function saveMuted(muted) {
  try {
    localStorage.setItem(STORAGE_MUTE, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

let bestScore = loadBestScore();
let isMuted = loadMuted();

function loadPlayerName() {
  try {
    return (localStorage.getItem(STORAGE_NAME) || '').trim().slice(0, 20);
  } catch {
    return '';
  }
}

function savePlayerName(name) {
  try {
    localStorage.setItem(STORAGE_NAME, name);
  } catch {}
}

function getOrCreatePlayerId() {
  try {
    let id = localStorage.getItem(STORAGE_PLAYER_ID);
    if (!id) {
      id = (crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(STORAGE_PLAYER_ID, id);
    }
    return id;
  } catch {
    return `tmp_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function loadTotalTries() {
  try {
    const val = parseInt(localStorage.getItem(STORAGE_TRIES) || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveTotalTries(n) {
  try {
    localStorage.setItem(STORAGE_TRIES, String(n));
  } catch {}
}

let playerName = loadPlayerName();
let totalTries = loadTotalTries();
const playerId = getOrCreatePlayerId();
if (playerName) {
  playerNameInput.value = playerName;
}

// Crisp Indian-style comma formatting (e.g. 1,57,752 / 1,00,000)
const numFmt = new Intl.NumberFormat('en-IN');
function fmtNum(n) {
  return numFmt.format(Math.max(0, Math.round(Number(n) || 0)));
}

// Set live date & default badge on the boarding pass (avoid false "US" for en-US in India!)
function updateTicketHeader() {
  try {
    const now = new Date();
    ticketDateEl.textContent = now.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
  } catch {}
  const nextJump = totalTries + 1;
  ticketNumEl.textContent = `FLT ${String(nextJump).padStart(3, '0')}`;
}
updateTicketHeader();

// Nearest Indian + Global Airport IATA mapping (Odisha -> BBS, Delhi -> DEL, Mumbai -> BOM, Kolkata -> CCU...)
const DROPZONE_AIRPORTS = [
  { code: 'BBS', city: 'Bhubaneswar', country: 'IN', lat: 20.2444, lon: 85.8178 },
  { code: 'DEL', city: 'Delhi', country: 'IN', lat: 28.5562, lon: 77.1000 },
  { code: 'BOM', city: 'Mumbai', country: 'IN', lat: 19.0896, lon: 72.8656 },
  { code: 'CCU', city: 'Kolkata', country: 'IN', lat: 22.6547, lon: 88.4467 },
  { code: 'BLR', city: 'Bengaluru', country: 'IN', lat: 13.1986, lon: 77.7066 },
  { code: 'MAA', city: 'Chennai', country: 'IN', lat: 12.9941, lon: 80.1709 },
  { code: 'HYD', city: 'Hyderabad', country: 'IN', lat: 17.2403, lon: 78.4294 },
  { code: 'PNQ', city: 'Pune', country: 'IN', lat: 18.5822, lon: 73.9197 },
  { code: 'AMD', city: 'Ahmedabad', country: 'IN', lat: 23.0772, lon: 72.6347 },
  { code: 'JAI', city: 'Jaipur', country: 'IN', lat: 26.8242, lon: 75.8122 },
  { code: 'LKO', city: 'Lucknow', country: 'IN', lat: 26.7606, lon: 80.8893 },
  { code: 'COK', city: 'Kochi', country: 'IN', lat: 10.1520, lon: 76.4019 },
  { code: 'TRV', city: 'Trivandrum', country: 'IN', lat: 8.4821, lon: 76.9201 },
  { code: 'GAU', city: 'Guwahati', country: 'IN', lat: 26.1061, lon: 91.5859 },
  { code: 'GOI', city: 'Goa', country: 'IN', lat: 15.3808, lon: 73.8314 },
  { code: 'IXC', city: 'Chandigarh', country: 'IN', lat: 30.6735, lon: 76.7885 },
  { code: 'PAT', city: 'Patna', country: 'IN', lat: 25.5913, lon: 85.0880 },
  { code: 'IXR', city: 'Ranchi', country: 'IN', lat: 23.3143, lon: 85.3217 },
  { code: 'RPR', city: 'Raipur', country: 'IN', lat: 21.1804, lon: 81.7388 },
  { code: 'VTZ', city: 'Visakhapatnam', country: 'IN', lat: 17.7212, lon: 83.2245 },
  { code: 'VNS', city: 'Varanasi', country: 'IN', lat: 25.4524, lon: 82.8593 },
  { code: 'IDR', city: 'Indore', country: 'IN', lat: 22.7218, lon: 75.8011 },
  { code: 'NAG', city: 'Nagpur', country: 'IN', lat: 21.0922, lon: 79.0472 },
  { code: 'BPL', city: 'Bhopal', country: 'IN', lat: 23.2875, lon: 77.3374 },
  { code: 'SXR', city: 'Srinagar', country: 'IN', lat: 33.9871, lon: 74.7742 },
  { code: 'IXB', city: 'Bagdogra', country: 'IN', lat: 26.6812, lon: 88.3286 },
  { code: 'IXM', city: 'Madurai', country: 'IN', lat: 9.8345, lon: 78.0934 },
  { code: 'STV', city: 'Surat', country: 'IN', lat: 21.1141, lon: 72.7418 },
  { code: 'JRG', city: 'Jharsuguda', country: 'IN', lat: 21.9135, lon: 84.0504 },
  { code: 'DXB', city: 'Dubai', country: 'AE', lat: 25.2532, lon: 55.3657 },
  { code: 'DOH', city: 'Doha', country: 'QA', lat: 25.2731, lon: 51.6081 },
  { code: 'SIN', city: 'Singapore', country: 'SG', lat: 1.3644, lon: 103.9915 },
  { code: 'BKK', city: 'Bangkok', country: 'TH', lat: 13.6900, lon: 100.7501 },
  { code: 'KUL', city: 'Kuala Lumpur', country: 'MY', lat: 2.7456, lon: 101.7072 },
  { code: 'DAC', city: 'Dhaka', country: 'BD', lat: 23.8433, lon: 90.3978 },
  { code: 'KTM', city: 'Kathmandu', country: 'NP', lat: 27.6966, lon: 85.3591 },
  { code: 'CMB', city: 'Colombo', country: 'LK', lat: 7.1808, lon: 79.8841 },
  { code: 'HKG', city: 'Hong Kong', country: 'HK', lat: 22.3080, lon: 113.9185 },
  { code: 'HND', city: 'Tokyo', country: 'JP', lat: 35.5494, lon: 139.7798 },
  { code: 'ICN', city: 'Seoul', country: 'KR', lat: 37.4602, lon: 126.4407 },
  { code: 'SYD', city: 'Sydney', country: 'AU', lat: -33.9399, lon: 151.1753 },
  { code: 'MEL', city: 'Melbourne', country: 'AU', lat: -37.6690, lon: 144.8410 },
  { code: 'LHR', city: 'London', country: 'GB', lat: 51.4700, lon: -0.4543 },
  { code: 'CDG', city: 'Paris', country: 'FR', lat: 49.0097, lon: 2.5479 },
  { code: 'FRA', city: 'Frankfurt', country: 'DE', lat: 50.0379, lon: 8.5622 },
  { code: 'AMS', city: 'Amsterdam', country: 'NL', lat: 52.3105, lon: 4.7683 },
  { code: 'ZRH', city: 'Zurich', country: 'CH', lat: 47.4582, lon: 8.5555 },
  { code: 'FCO', city: 'Rome', country: 'IT', lat: 41.8003, lon: 12.2389 },
  { code: 'MAD', city: 'Madrid', country: 'ES', lat: 40.4983, lon: -3.5676 },
  { code: 'JFK', city: 'New York', country: 'US', lat: 40.6413, lon: -73.7781 },
  { code: 'LAX', city: 'Los Angeles', country: 'US', lat: 33.9416, lon: -118.4085 },
  { code: 'SFO', city: 'San Francisco', country: 'US', lat: 37.6213, lon: -122.3790 },
  { code: 'ORD', city: 'Chicago', country: 'US', lat: 41.9742, lon: -87.9073 },
  { code: 'YYZ', city: 'Toronto', country: 'CA', lat: 43.6777, lon: -79.6248 },
];

let detectedCountry = '';

function findNearestDropzone(lat, lon) {
  const toRad = (d) => (d * Math.PI) / 180;
  let best = DROPZONE_AIRPORTS[0];
  let bestDist = Infinity;
  for (const ap of DROPZONE_AIRPORTS) {
    const dLat = toRad(ap.lat - lat);
    const dLon = toRad(ap.lon - lon);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat)) * Math.cos(toRad(ap.lat)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (km < bestDist) {
      bestDist = km;
      best = ap;
    }
  }
  return best;
}

function applyLocationToPass(geo) {
  if (!geo) return;
  const code = (geo.iata || 'XDZ').toUpperCase().slice(0, 3);
  const sub = (geo.airportCity || geo.city || 'CROSS PAD').toUpperCase().slice(0, 14);
  const rawCountry = String(geo.country || '').toUpperCase().trim();

  if (rawCountry.length === 2) {
    detectedCountry = rawCountry;
    plateRegionEl.textContent = rawCountry;
  } else {
    detectedCountry = '';
    plateRegionEl.textContent = rawCountry ? rawCountry.slice(0, 3) : 'FLY';
  }
  if (routeDestCodeEl) routeDestCodeEl.textContent = code;
  if (routeDestSubEl) routeDestSubEl.textContent = sub;
  if (passBarcodeTextEl) {
    passBarcodeTextEl.textContent = `SKY-${code} · LOWEST TRIES WINS · 1000 MAX`;
  }
}

function timezoneFallbackGeo() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') {
      return { country: 'IN', iata: 'BBS', airportCity: 'INDIA DZ' };
    }
    if (tz === 'Asia/Dubai') return { country: 'AE', iata: 'DXB', airportCity: 'DUBAI' };
    if (tz === 'Asia/Singapore') return { country: 'SG', iata: 'SIN', airportCity: 'SINGAPORE' };
    if (tz === 'Europe/London') return { country: 'GB', iata: 'LHR', airportCity: 'LONDON' };
    if (tz === 'Asia/Tokyo') return { country: 'JP', iata: 'HND', airportCity: 'TOKYO' };
    if (tz === 'Australia/Sydney') return { country: 'AU', iata: 'SYD', airportCity: 'SYDNEY' };
  } catch {}
  return { country: 'FLY', iata: 'XDZ', airportCity: 'CROSS PAD' };
}

async function detectNearestDropzone() {
  // Apply instant timezone default first so UI never flashes wrong "US"
  applyLocationToPass(timezoneFallbackGeo());

  try {
    const cached = sessionStorage.getItem('skydiving_geo_v1');
    if (cached) {
      applyLocationToPass(JSON.parse(cached));
      return;
    }
  } catch {}

  const h = window.location.hostname;
  const isLocal = h === 'localhost' || h === '127.0.0.1' || h === '';

  // 1. On Cloudflare Pages, use instant zero-limit edge geolocation (/api/location)
  if (!isLocal) {
    try {
      const res = await fetch('/api/location', { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        if (data && data.iata) {
          applyLocationToPass(data);
          try { sessionStorage.setItem('skydiving_geo_v1', JSON.stringify(data)); } catch {}
          return;
        }
      }
    } catch {}
  }

  // 2. Local/static fallback via free HTTPS CORS IP-geolocation (no raw IP saved)
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
    if (res.ok) {
      const d = await res.json();
      const country = String(d.country_code || '').toUpperCase();
      const region = String(d.region || '');
      const lat = Number(d.latitude);
      const lon = Number(d.longitude);
      let ap = null;
      if (country === 'IN' && /odisha|orissa/i.test(region)) {
        ap = DROPZONE_AIRPORTS[0]; // BBS (Bhubaneswar)
      } else if (Number.isFinite(lat) && Number.isFinite(lon)) {
        ap = findNearestDropzone(lat, lon);
      }
      const geo = {
        country: country || (ap ? ap.country : ''),
        region,
        city: d.city || (ap ? ap.city : ''),
        iata: ap ? ap.code : 'XDZ',
        airportCity: ap ? ap.city : (d.city || 'CROSS PAD'),
      };
      applyLocationToPass(geo);
      try { sessionStorage.setItem('skydiving_geo_v1', JSON.stringify(geo)); } catch {}
    }
  } catch {
    // Keep clean timezone fallback silently
  }
}

detectNearestDropzone();

/* ============================================================
   Global Live Leaderboard Client (Firebase RTDB REST API)
   Ranking rule: Highest Score -> LOWEST Tries -> Closest Distance
   localStorage is used ONLY for player name, id, tries & personal best.
   ============================================================ */
const leaderboard = {
  entries: [],
  stats: null,
  myRank: null,
  myEntry: null,
  status: 'loading', // 'loading' | 'live' | 'error'
  errorMessage: '',
  pollTimer: 0,

  // Highest score -> LOWEST tries -> Closest distance
  compareEntries(a, b) {
    if (b.score !== a.score) return b.score - a.score;
    const at = Math.max(1, Number(a.tries) || 1);
    const bt = Math.max(1, Number(b.tries) || 1);
    if (at !== bt) return at - bt;
    return (Number(a.distance) || 0) - (Number(b.distance) || 0);
  },

  // Aggregate raw Firebase records into unique skydivers, total attempts & perfect 1000s
  processRecords(rawData) {
    if (!rawData || typeof rawData !== 'object') {
      return {
        topEntries: [],
        stats: { pilots: 0, attempts: 0, perfects: 0 },
        myRank: null,
        myEntry: null,
      };
    }

    const records = Object.values(rawData).filter((r) => r && typeof r === 'object' && Number.isFinite(Number(r.score)));
    const attempts = records.length;
    const byPlayer = new Map();

    for (const r of records) {
      const cleanName = String(r.name || 'PILOT').trim().toUpperCase().slice(0, 16) || 'PILOT';
      const key = r.id ? String(r.id) : `name:${cleanName}`;
      const score = Math.round(clamp(Number(r.score) || 0, 0, 1000));
      const distance = Number(Number(r.distance || 0).toFixed(1));
      const speed = Number(Number(r.speed ?? r.sinkSpeed ?? 0).toFixed(1));
      const recTries = Math.max(1, Math.round(Number(r.tries) || 1));
      const country = typeof r.country === 'string' ? r.country.toUpperCase().slice(0, 2) : '';
      const timestamp = Number(r.timestamp) || 0;

      const normalized = {
        id: key,
        name: cleanName,
        score,
        distance,
        speed,
        tries: recTries,
        country,
        timestamp,
        count: 1,
      };

      const prev = byPlayer.get(key);
      if (!prev) {
        byPlayer.set(key, normalized);
      } else {
        const nextCount = prev.count + 1;
        const nextCountry = prev.country || country;
        if (this.compareEntries(normalized, prev) < 0) {
          byPlayer.set(key, {
            ...normalized,
            country: nextCountry,
            count: nextCount,
          });
        } else {
          prev.count = nextCount;
          if (!prev.country && country) prev.country = country;
        }
      }
    }

    const allPlayers = Array.from(byPlayer.values());
    const perfects = allPlayers.filter((p) => p.score >= 1000).length;
    allPlayers.sort((a, b) => this.compareEntries(a, b));

    const myIdx = allPlayers.findIndex((p) => p.id === playerId || (p.id === `name:${(playerName || '').toUpperCase()}`));
    const myRank = myIdx >= 0 ? myIdx + 1 : null;
    const myEntry = myIdx >= 0 ? allPlayers[myIdx] : null;

    return {
      topEntries: allPlayers.slice(0, 100),
      stats: {
        pilots: allPlayers.length,
        attempts,
        perfects,
      },
      myRank,
      myEntry,
    };
  },

  updateTicketFooter() {
    const bestPart = bestScore > 0 ? `Your best: ${bestScore}` : 'No landing yet';
    if (this.status === 'live' && this.stats) {
      const s = this.stats;
      ticketFooterEl.textContent = `${fmtNum(s.pilots)} ${s.pilots === 1 ? 'skydiver' : 'skydivers'} · ${fmtNum(s.attempts)} ${s.attempts === 1 ? 'jump' : 'jumps'} · ${bestPart}`;
    } else if (this.status === 'error') {
      ticketFooterEl.textContent = `Live board offline · ${bestPart}`;
    } else {
      ticketFooterEl.textContent = `Loading live stats… · ${bestPart}`;
    }
  },

  startPolling() {
    this.stopPolling();
    this.pollTimer = window.setInterval(() => {
      if (!lbOverlay.classList.contains('hidden')) {
        this.fetchBoard({ silent: true });
      } else {
        this.stopPolling();
      }
    }, 8000);
  },

  stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = 0;
    }
  },

  async fetchBoard({ silent = false } = {}) {
    if (!silent && this.status !== 'live') {
      this.status = 'loading';
      this.errorMessage = '';
      this.render();
    }

    try {
      const res = await fetch(`${LEADERBOARD_API}?_t=${Date.now()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error('Firebase Database permission denied. Set Realtime Database read/write rules for /leaderboard.');
        }
        throw new Error(`Firebase returned HTTP ${res.status}.`);
      }

      const raw = await res.json();
      const processed = this.processRecords(raw);

      this.status = 'live';
      this.errorMessage = '';
      this.entries = processed.topEntries;
      this.stats = processed.stats;
      this.myRank = processed.myRank;
      this.myEntry = processed.myEntry;
      this.render();
      this.updateTicketFooter();
    } catch (err) {
      this.status = 'error';
      this.entries = [];
      this.stats = null;
      this.errorMessage = (err && err.message) ? err.message : 'Unable to reach Firebase Realtime Database.';
      this.render();
      this.updateTicketFooter();
    }
  },

  async submitScore(score, distance, sinkSpeed, triesAtLanding) {
    const cleanName = (playerName || 'PILOT').trim().toUpperCase().slice(0, 16);
    const triesVal = Math.max(1, Math.round(triesAtLanding));
    const cleanDist = Number(distance.toFixed(1));
    const cleanSpeed = Number(sinkSpeed.toFixed(1));

    try {
      const res = await fetch(LEADERBOARD_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          id: playerId,
          name: cleanName,
          score,
          distance: cleanDist,
          speed: cleanSpeed,
          tries: triesVal,
          country: detectedCountry || '',
          timestamp: Date.now(),
        }),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error('Firebase write denied. Enable write rules for /leaderboard.');
        }
        throw new Error(`Could not save score (HTTP ${res.status}).`);
      }

      // Immediately refresh full live leaderboard & exact rank
      await this.fetchBoard({ silent: true });
      return { ok: true, rank: this.myRank };
    } catch (err) {
      this.status = 'error';
      this.errorMessage = (err && err.message) ? err.message : 'Unable to save score to Firebase.';
      this.updateTicketFooter();
      if (!lbOverlay.classList.contains('hidden')) {
        this.render();
      }
      return { ok: false, error: this.errorMessage };
    }
  },

  countryToFlag(code) {
    if (!code || code.length !== 2) return '';
    const upper = code.toUpperCase();
    return String.fromCodePoint(
      127397 + upper.charCodeAt(0),
      127397 + upper.charCodeAt(1)
    );
  },

  render() {
    lbModePill.classList.remove('live', 'offline');
    if (this.status === 'live') {
      lbModePill.textContent = 'LIVE • TOP 100';
      lbModePill.classList.add('live');
    } else if (this.status === 'error') {
      lbModePill.textContent = 'OFFLINE';
      lbModePill.classList.add('offline');
    } else {
      lbModePill.textContent = 'SYNCING…';
    }

    if (this.status === 'live' && this.stats) {
      lbStatPilots.textContent = fmtNum(this.stats.pilots);
      lbStatAttempts.textContent = fmtNum(this.stats.attempts);
      lbStatPerfect.textContent = fmtNum(this.stats.perfects);
    } else {
      lbStatPilots.textContent = '—';
      lbStatAttempts.textContent = '—';
      lbStatPerfect.textContent = '—';
    }

    lbList.innerHTML = '';

    if (this.status === 'loading') {
      const loading = document.createElement('div');
      loading.className = 'lb-empty';
      loading.textContent = 'Fetching live global rankings…';
      lbList.appendChild(loading);
      lbMyRankNum.textContent = '#—';
      lbPlayerNote.textContent = playerName ? `Syncing ${playerName}…` : 'Connecting…';
      return;
    }

    if (this.status === 'error') {
      const box = document.createElement('div');
      box.className = 'lb-error-box';

      const title = document.createElement('div');
      title.className = 'lb-error-title';
      title.textContent = 'Live Leaderboard Unavailable';

      const msg = document.createElement('div');
      msg.className = 'lb-error-msg';
      msg.textContent = this.errorMessage || 'Could not connect to the shared leaderboard database. Please check your connection and try again.';

      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'lb-retry-btn';
      retry.textContent = 'Retry';
      retry.addEventListener('click', () => this.fetchBoard());

      box.append(title, msg, retry);
      lbList.appendChild(box);
      lbMyRankNum.textContent = '#—';
      lbPlayerNote.textContent = bestScore > 0 ? `Your local best: ${bestScore} pts` : 'Waiting for connection';
      return;
    }

    if (!this.entries.length) {
      const empty = document.createElement('div');
      empty.className = 'lb-empty';
      empty.textContent = 'No live landings yet. Jump and nail the cross to claim #1!';
      lbList.appendChild(empty);
      lbMyRankNum.textContent = '#—';
      lbPlayerNote.textContent = playerName ? `Flying as ${playerName}` : 'Enter your name to rank';
      return;
    }

    this.entries.forEach((item, idx) => {
      const rank = idx + 1;
      const isMe = item.id === playerId;
      const row = document.createElement('div');
      const topClass = rank <= 3 ? ` top-${rank}` : '';
      row.className = `lb-row${topClass}${isMe ? ' me' : ''}`;

      const rankEl = document.createElement('span');
      rankEl.className = `lb-rank${topClass}`;
      rankEl.textContent = String(rank);

      const nameWrap = document.createElement('span');
      nameWrap.className = 'lb-name-wrap';

      const pill = document.createElement('span');
      pill.className = 'lb-name-pill';
      const flag = this.countryToFlag(item.country);
      if (flag) {
        const flagEl = document.createElement('span');
        flagEl.className = 'lb-flag';
        flagEl.textContent = flag;
        pill.appendChild(flagEl);
      }
      const nameText = document.createElement('span');
      nameText.className = 'lb-name-text';
      nameText.textContent = (item.name || 'PILOT').toUpperCase();
      pill.appendChild(nameText);
      nameWrap.appendChild(pill);

      const triesNum = Math.max(1, Number(item.tries) || 1);
      const metaEl = document.createElement('span');
      metaEl.className = 'lb-meta';
      metaEl.textContent = `${triesNum} ${triesNum === 1 ? 'try' : 'tries'} · ${Number(item.distance).toFixed(1)}m`;

      const scoreEl = document.createElement('span');
      scoreEl.className = 'lb-score';
      scoreEl.textContent = String(item.score);

      row.append(rankEl, nameWrap, metaEl, scoreEl);
      lbList.appendChild(row);
    });

    // Always show player's exact rank at bottom (works even outside Top 100 out of 1,00,000+!)
    if (this.myRank && this.myEntry) {
      lbMyRankNum.textContent = `#${fmtNum(this.myRank)}`;
      const mt = Math.max(1, Number(this.myEntry.tries) || 1);
      lbPlayerNote.textContent = `${this.myEntry.name} · ${mt} ${mt === 1 ? 'try' : 'tries'} · ${this.myEntry.score} pts`;
    } else {
      lbMyRankNum.textContent = '#—';
      lbPlayerNote.textContent = playerName ? `Flying as ${playerName} · jump to rank` : 'Jump to claim your rank';
    }
  },
};

function openLeaderboard() {
  lbOverlay.classList.remove('hidden');
  leaderboard.render();
  leaderboard.fetchBoard();
  leaderboard.startPolling();
}

function closeLeaderboard() {
  lbOverlay.classList.add('hidden');
  leaderboard.stopPolling();
}

function validateAndStartFlight() {
  const entered = playerNameInput.value.trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 16);
  if (!entered) {
    nameErrorEl.classList.remove('hidden');
    plateFieldEl.classList.remove('invalid');
    void plateFieldEl.offsetWidth;
    plateFieldEl.classList.add('invalid');
    playerNameInput.focus();
    return false;
  }
  nameErrorEl.classList.add('hidden');
  plateFieldEl.classList.remove('invalid');
  playerName = entered;
  playerNameInput.value = entered;
  savePlayerName(playerName);
  audio.unlock();
  resetFlight('flying');
  return true;
}

function updateBestDisplay() {
  updateTicketHeader();
  leaderboard.updateTicketFooter();
}

function updateMuteIcons() {
  iconSoundOn.classList.toggle('hidden', isMuted);
  iconSoundOff.classList.toggle('hidden', !isMuted);
  btnMute.classList.toggle('is-muted', isMuted);
  btnMute.setAttribute('aria-label', isMuted ? 'Unmute sound' : 'Mute sound');
  btnMute.setAttribute('title', isMuted ? 'Unmute sound' : 'Mute sound');
}

updateBestDisplay();
updateMuteIcons();

/* ============================================================
   Louder Mobile-Friendly Web Audio Engine
   Master Gain (1.85x) -> DynamicsCompressor -> Destination
   Clearly audible even at 50% phone speaker volume on iOS & Android.
   ============================================================ */
const MASTER_AUDIO_GAIN = 1.85;

class FlightAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.windGain = null;
    this.windFilter = null;
    this.rumbleGain = null;
    this.rumbleFilter = null;
    this.ready = false;
    this.wasFlaring = false;
  }

  unlock() {
    if (this.ready) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.playSilentTick();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      // Dynamics compressor acts as a clean loudness maximizer / limiter for phone speakers
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = isMuted ? 0 : MASTER_AUDIO_GAIN;
      this.masterGain.connect(this.compressor);

      // Rich reusable pink-ish noise buffer (2.5 s)
      const bufferSize = Math.floor(this.ctx.sampleRate * 2.5);
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.032;
        b1 = 0.985 * b1 + white * 0.038;
        b2 = 0.950 * b2 + white * 0.058;
        data[i] = clamp((b0 + b1 + b2 + white * 0.24) * 0.85, -1, 1);
      }

      // Layer 1: crisp mid-frequency wind rush (cuts through tiny mobile speakers)
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 520;
      this.windFilter.Q.value = 0.65;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      // Layer 2: warm lower canopy airflow rumble
      const rumbleSrc = this.ctx.createBufferSource();
      rumbleSrc.buffer = this.noiseBuffer;
      rumbleSrc.loop = true;

      this.rumbleFilter = this.ctx.createBiquadFilter();
      this.rumbleFilter.type = 'lowpass';
      this.rumbleFilter.frequency.value = 260;

      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0;

      rumbleSrc.connect(this.rumbleFilter);
      this.rumbleFilter.connect(this.rumbleGain);
      this.rumbleGain.connect(this.masterGain);
      rumbleSrc.start();

      this.ready = true;
      this.playSilentTick();
    } catch {
      // gracefully ignore unsupported audio environments
    }
  }

  // 1-sample silent tick forces iOS Safari to unlock hardware audio playback immediately
  playSilentTick() {
    if (!this.ctx) return;
    try {
      const buf = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {}
  }

  setMuted(muted) {
    if (!this.ready || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : MASTER_AUDIO_GAIN, now, 0.03);
  }

  updateWind(speed, flaring, active) {
    if (!this.ready || !this.windGain) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.windGain.gain.setTargetAtTime(0, now, 0.1);
      this.rumbleGain.gain.setTargetAtTime(0, now, 0.1);
      this.wasFlaring = false;
      return;
    }

    // Trigger crisp flare canopy whoosh on the leading edge of flaring
    if (flaring && !this.wasFlaring) {
      this.playFlare();
    }
    this.wasFlaring = flaring;

    const norm = clamp((speed - 6) / 19, 0, 1);
    const windVol = 0.20 + norm * 0.30 + (flaring ? 0.10 : 0);
    const windFreq = 360 + norm * 780 + (flaring ? 220 : 0);
    const rumbleVol = 0.18 + norm * 0.22;

    this.windGain.gain.setTargetAtTime(windVol, now, 0.07);
    this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.07);
    this.rumbleGain.gain.setTargetAtTime(rumbleVol, now, 0.08);
    this.rumbleFilter.frequency.setTargetAtTime(220 + norm * 180, now, 0.08);
  }

  // Crisp parachute deploy pop + rushing canopy inflation whoosh!
  playDeploy() {
    if (!this.ready || isMuted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Air rush inflation
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.52);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.58, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.58);

    // Subtle fabric snap/pop
    const popOsc = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(185, now + 0.02);
    popOsc.frequency.exponentialRampToValueAtTime(62, now + 0.16);
    popGain.gain.setValueAtTime(0.45, now + 0.02);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    popOsc.connect(popGain);
    popGain.connect(this.masterGain);
    popOsc.start(now + 0.02);
    popOsc.stop(now + 0.2);
  }

  // Distinct crisp whoosh burst when pulling the flare brakes
  playFlare() {
    if (!this.ready || isMuted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(980, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(360, now + 0.34);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.38);
  }

  playLanding(score, isHardCrash) {
    if (!this.ready || isMuted) return;
    const now = this.ctx.currentTime;

    // Punchy touchdown thud (audible on mobile speakers!)
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(isHardCrash ? 140 : 122, now);
    thudOsc.frequency.exponentialRampToValueAtTime(44, now + (isHardCrash ? 0.3 : 0.18));
    thudGain.gain.setValueAtTime(isHardCrash ? 0.85 : 0.56, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + (isHardCrash ? 0.34 : 0.22));
    thudOsc.connect(thudGain);
    thudGain.connect(this.masterGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.36);

    // Crisp turf/pad crunch burst
    if (this.noiseBuffer) {
      const crunch = this.ctx.createBufferSource();
      crunch.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.value = isHardCrash ? 620 : 880;
      cf.Q.value = 0.8;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(isHardCrash ? 0.65 : 0.36, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + (isHardCrash ? 0.26 : 0.14));
      crunch.connect(cf);
      cf.connect(cg);
      cg.connect(this.masterGain);
      crunch.start(now);
      crunch.stop(now + 0.28);
    }

    // Bright reward chime audible at 50% phone volume
    if (!isHardCrash && score >= 400) {
      const notes = score >= 900 ? [523.25, 659.25, 783.99, 1046.5]
        : score >= 700 ? [440, 554.37, 659.25]
        : [392, 523.25];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + 0.05 + i * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.26, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.7);
      });
    } else if (isHardCrash) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now + 0.02);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.32);
      gain.gain.setValueAtTime(0.24, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + 0.02);
      osc.stop(now + 0.36);
    }
  }
}

const audio = new FlightAudio();

// Unlock & resume Web Audio reliably on the very first interaction (iOS Safari + Android Chrome)
const unlockAudioOnce = () => {
  audio.unlock();
};
['touchstart', 'pointerdown', 'click', 'keydown'].forEach((evt) => {
  document.addEventListener(evt, unlockAudioOnce, { capture: true, passive: true });
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && audio.ready && audio.ctx && audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
});

/* ============================================================
   Utilities
   ============================================================ */
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Lightweight deterministic hash noise for rolling terrain
function hash2(ix, iz) {
  let n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

function fbm(x, z) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    v += valueNoise(x * freq, z * freq) * amp;
    freq *= 2.04;
    amp *= 0.48;
  }
  return v;
}

/**
 * Terrain elevation at world (x, z).
 * Perfectly flat y = 0 inside the valley basin around the runway & landing pad.
 */
function getTerrainHeight(x, z) {
  // Elliptical distance keeping the approach corridor & landing basin clean
  const dx = x / 108;
  const dz = z / 138;
  const dPad = Math.hypot(dx, dz);
  const basinMask = smoothstep(0.95, 2.15, dPad);
  if (basinMask <= 0.001) return 0;

  // Keep player's straight approach lane relatively low & scenic
  const distFromCenter = Math.hypot(x, z);
  const ringMask = smoothstep(230, 620, distFromCenter);

  const rolling = (fbm(x * 0.0042 + 12.7, z * 0.0042 + 4.3) - 0.35) * 38;
  const alpine = Math.pow(fbm(x * 0.0024 - 7.1, z * 0.0024 + 9.2), 1.45) * 145;

  // Keep an open valley notch near +Z launch corridor (x near 0, z 120..420)
  const corridorClear = 1 - smoothstep(140, 20, Math.abs(x)) * smoothstep(460, 280, z) * smoothstep(60, 180, z) * 0.72;

  return Math.max(0, (rolling * basinMask + alpine * ringMask) * corridorClear);
}

/* ============================================================
   Three.js Scene Setup
   ============================================================ */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9ad0f8');
scene.fog = new THREE.Fog('#c8e5fb', 340, 1080);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.5, 1600);

// Sunlit Lighting Rig
const hemiLight = new THREE.HemisphereLight('#d9f0ff', '#6da155', 0.92);
hemiLight.position.set(0, 250, 0);
scene.add(hemiLight);

const sunDir = new THREE.Vector3(160, 210, 120);
const sunLight = new THREE.DirectionalLight('#fff5dc', 1.85);
sunLight.position.copy(sunDir);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 40;
sunLight.shadow.camera.far = 650;
const shadowBound = 160;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Soft cool rim light from opposite side for crisp low-poly separation
const fillLight = new THREE.DirectionalLight('#93c5fd', 0.42);
fillLight.position.set(-140, 80, -180);
scene.add(fillLight);

/* ============================================================
   Sky Dome & Sun Disc
   ============================================================ */
function buildSky() {
  const skyGeo = new THREE.SphereGeometry(1200, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color('#3580d4') },
      midColor: { value: new THREE.Color('#77bdf6') },
      horizonColor: { value: new THREE.Color('#dcf1ff') },
      groundColor: { value: new THREE.Color('#a4d4a0') },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, max(h, 0.0)));
        col = mix(col, topColor, smoothstep(0.24, 0.85, max(h, 0.0)));
        col = mix(groundColor, col, smoothstep(-0.12, 0.02, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Crisp sunlit disc & soft halo
  const sunPos = sunDir.clone().normalize().multiplyScalar(980);
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(38, 28),
    new THREE.MeshBasicMaterial({ color: '#fffbe6', fog: false })
  );
  sunDisc.position.copy(sunPos);
  sunDisc.lookAt(0, 0, 0);
  scene.add(sunDisc);

  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(78, 28),
    new THREE.MeshBasicMaterial({
      color: '#fff4c2',
      transparent: true,
      opacity: 0.25,
      fog: false,
      depthWrite: false,
    })
  );
  halo.position.copy(sunPos).multiplyScalar(0.99);
  halo.lookAt(0, 0, 0);
  scene.add(halo);
}

buildSky();

/* ============================================================
   Sunlit Low-Poly Terrain
   ============================================================ */
function buildTerrain() {
  const size = 1520;
  const segs = 104;
  const rawGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  rawGeo.rotateX(-Math.PI / 2);

  // Subtle jitter in XZ for crisp organic low-poly facets (outside inner pad)
  const pos = rawGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist > 115 && dist < size * 0.48) {
      const jitter = 4.2 * smoothstep(115, 190, dist);
      x += (hash2(i * 1.13, 3.7) - 0.5) * jitter;
      z += (hash2(i * 2.41, 8.9) - 0.5) * jitter;
      pos.setX(i, x);
      pos.setZ(i, z);
    }
    pos.setY(i, getTerrainHeight(x, z));
  }

  // Convert to non-indexed so every triangle gets crisp flat shading & per-face color
  const geo = rawGeo.toNonIndexed();
  geo.computeVertexNormals();

  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const colors = new Float32Array(p.count * 3);

  const cMeadowA = new THREE.Color('#74b956');
  const cMeadowB = new THREE.Color('#66ad4c');
  const cHill = new THREE.Color('#5f9f52');
  const cSlope = new THREE.Color('#86997a');
  const cPeak = new THREE.Color('#9fb2ba');
  const cSnow = new THREE.Color('#eef5fa');
  const temp = new THREE.Color();

  for (let i = 0; i < p.count; i += 3) {
    const avgY = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const avgX = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
    const avgZ = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const ny = n.getY(i);
    const patch = hash2(Math.floor(avgX / 24), Math.floor(avgZ / 24));

    if (avgY < 3) {
      temp.copy(patch > 0.5 ? cMeadowA : cMeadowB);
    } else if (avgY < 28) {
      temp.copy(cMeadowB).lerp(cHill, smoothstep(3, 28, avgY));
    } else if (avgY < 72) {
      temp.copy(cHill).lerp(cSlope, smoothstep(28, 72, avgY));
    } else {
      temp.copy(cSlope).lerp(cPeak, smoothstep(72, 108, avgY));
      if (avgY > 102 && ny > 0.72) {
        temp.lerp(cSnow, smoothstep(102, 128, avgY));
      }
    }

    // Subtle sunlit micro-variation for rich low-poly facets
    const tint = (hash2(i * 0.37, avgY * 0.19) - 0.5) * 0.06;
    temp.offsetHSL(0, 0, tint);

    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = temp.r;
      colors[(i + k) * 3 + 1] = temp.g;
      colors[(i + k) * 3 + 2] = temp.b;
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Subtle geometric mowing/farm stripes near the basin for extra speed perception
  const stripeGeo = new THREE.RingGeometry(48, 88, 32);
  stripeGeo.rotateX(-Math.PI / 2);
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#80c45e',
    roughness: 0.95,
    flatShading: true,
    transparent: true,
    opacity: 0.48,
  });
  const apronGrass = new THREE.Mesh(stripeGeo, stripeMat);
  apronGrass.position.y = 0.015;
  apronGrass.receiveShadow = true;
  scene.add(apronGrass);
}

buildTerrain();

/* ============================================================
   Runway & Precision Target Bullseye with Bold Cross (X)
   ============================================================ */
let targetPulseRing = null;

function createRunwayTexture() {
  const w = 512;
  const h = 2048;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Crisp slate-asphalt base
  ctx.fillStyle = '#364152';
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer crisp white edge stripes
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(22, 20, 14, h - 40);
  ctx.fillRect(w - 36, 20, 14, h - 40);

  // Threshold piano keys at both ends
  const barCount = 6;
  const barW = 28;
  const barH = 120;
  const gap = (w - 110 - barCount * barW) / (barCount - 1);
  for (let i = 0; i < barCount; i++) {
    const bx = 55 + i * (barW + gap);
    ctx.fillRect(bx, 46, barW, barH);
    ctx.fillRect(bx, h - 46 - barH, barW, barH);
  }

  // Dashed centerline
  for (let y = 240; y < h - 240; y += 92) {
    ctx.fillRect(w / 2 - 7, y, 14, 48);
  }

  // Approach chevrons on south end (+Z, facing incoming pilot) pointing up toward center
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [h - 330, h - 430, h - 530]) {
    ctx.beginPath();
    ctx.moveTo(w / 2 - 64, cy + 44);
    ctx.lineTo(w / 2, cy - 16);
    ctx.lineTo(w / 2 + 64, cy + 44);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function createBullseyeTexture() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2; // Maps to TARGET_RADIUS + 2m rim (46m)

  // Clear transparent outer edge
  ctx.clearRect(0, 0, size, size);

  const ring = (radiusMeters, color) => {
    const r = (radiusMeters / 46) * maxR;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  // Concentric high-contrast bullseye bands
  ring(46, '#273244');     // Crisp dark outer rim
  ring(44, '#f8fafc');     // Outer white zone (44m scoring limit!)
  ring(35, '#ef4444');     // Coral-red band
  ring(26, '#f8fafc');     // White band
  ring(17, '#f59e0b');     // Warm amber-gold band
  ring(9.5, '#ef4444');    // Inner crimson band
  ring(4.8, '#111827');    // Dark slate center target for max X pop

  // Crisp subtle meter ticks at 15m / 30m for visual range cues
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, (30 / 46) * maxR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle crosshairs along cardinal axes outside the center
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 5;
  const innerGap = (10 / 46) * maxR;
  const outerEnd = (44 / 46) * maxR;
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * innerGap, cy + Math.sin(ang) * innerGap);
    ctx.lineTo(cx + Math.cos(ang) * outerEnd, cy + Math.sin(ang) * outerEnd);
    ctx.stroke();
  }

  // BOLD CENTER CROSS (X) — unmistakable from 120m altitude!
  const armLen = (8.8 / 46) * maxR;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);

  // Dark outline behind X for crisp pop
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 52;
  ctx.beginPath();
  ctx.moveTo(-armLen, 0);
  ctx.lineTo(armLen, 0);
  ctx.moveTo(0, -armLen);
  ctx.lineTo(0, armLen);
  ctx.stroke();

  // Bright pure ivory/white bold X
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(-armLen, 0);
  ctx.lineTo(armLen, 0);
  ctx.moveTo(0, -armLen);
  ctx.lineTo(0, armLen);
  ctx.stroke();

  // Crisp gold center pin
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function buildRunwayAndTarget() {
  // Subtle dirt/gravel apron border beneath runway
  const apronGeo = new THREE.PlaneGeometry(RUNWAY_WIDTH + 6, RUNWAY_LENGTH + 6);
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = new THREE.MeshStandardMaterial({
    color: '#d6cfa8',
    roughness: 0.96,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.y = 0.02;
  apron.receiveShadow = true;
  scene.add(apron);

  // Main asphalt runway strip
  const rwyGeo = new THREE.PlaneGeometry(RUNWAY_WIDTH, RUNWAY_LENGTH);
  rwyGeo.rotateX(-Math.PI / 2);
  const rwyMat = new THREE.MeshStandardMaterial({
    map: createRunwayTexture(),
    roughness: 0.88,
    metalness: 0.02,
  });
  const runway = new THREE.Mesh(rwyGeo, rwyMat);
  runway.position.y = 0.04;
  runway.receiveShadow = true;
  scene.add(runway);

  // Circular landing pad bullseye with bold center X
  const padGeo = new THREE.CircleGeometry(46, 64);
  padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshStandardMaterial({
    map: createBullseyeTexture(),
    roughness: 0.82,
    metalness: 0.0,
    transparent: true,
    alphaTest: 0.05,
  });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.set(TARGET_X, PAD_HEIGHT, TARGET_Z);
  pad.receiveShadow = true;
  scene.add(pad);

  // Subtle animated target beacon ring right around the bullseye X
  const pulseGeo = new THREE.RingGeometry(4.4, 5.4, 48);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  targetPulseRing = new THREE.Mesh(pulseGeo, pulseMat);
  targetPulseRing.position.set(TARGET_X, PAD_HEIGHT + 0.03, TARGET_Z);
  scene.add(targetPulseRing);

  // Crisp low-poly runway edge cones
  const coneGeo = new THREE.ConeGeometry(0.55, 1.35, 6);
  coneGeo.translate(0, 0.675, 0);
  const coneMatOrange = new THREE.MeshStandardMaterial({ color: '#f97316', flatShading: true, roughness: 0.7 });
  const coneMatWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', flatShading: true, roughness: 0.7 });

  const conePositions = [];
  for (let z = -RUNWAY_LENGTH / 2 + 8; z <= RUNWAY_LENGTH / 2 - 8; z += 22) {
    if (Math.abs(z) < 42) continue; // Keep bullseye pad clean
    conePositions.push([-RUNWAY_WIDTH / 2 - 2.1, z]);
    conePositions.push([RUNWAY_WIDTH / 2 + 2.1, z]);
  }
  conePositions.forEach(([x, z], idx) => {
    const cone = new THREE.Mesh(coneGeo, idx % 2 === 0 ? coneMatOrange : coneMatWhite);
    cone.position.set(x, 0, z);
    cone.castShadow = true;
    scene.add(cone);
  });

  // 3D approach light poles at the threshold end (+Z)
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6);
  poleGeo.translate(0, 1.1, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', flatShading: true });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
  const bulbGeo = new THREE.OctahedronGeometry(0.42, 0);
  for (const sx of [-15, 15]) {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(sx, 0, RUNWAY_LENGTH / 2 + 2);
    pole.castShadow = true;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.y = 2.4;
    pole.add(bulb);
    scene.add(pole);
  }
}

buildRunwayAndTarget();

/* ============================================================
   Animated 3D Windsocks (react live to wind vector!)
   ============================================================ */
const windsocks = [];

function createWindsock(x, z) {
  const group = new THREE.Group();
  group.position.set(x, getTerrainHeight(x, z), z);

  // Pole
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.19, 9.5, 6),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6, flatShading: true })
  );
  pole.position.y = 4.75;
  pole.castShadow = true;
  group.add(pole);

  // Swivel pivot at top
  const pivot = new THREE.Group();
  pivot.position.y = 9.35;
  group.add(pivot);

  const segments = [];
  const segCount = 5;
  const matOrange = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.72, flatShading: true, side: THREE.DoubleSide });
  const matWhite = new THREE.MeshStandardMaterial({ color: '#fffdf7', roughness: 0.72, flatShading: true, side: THREE.DoubleSide });

  let parent = pivot;
  for (let i = 0; i < segCount; i++) {
    const r0 = lerp(0.85, 0.36, i / segCount);
    const r1 = lerp(0.85, 0.36, (i + 1) / segCount);
    const segLen = 1.05;
    const segGeo = new THREE.CylinderGeometry(r1, r0, segLen, 8, 1, true);
    // Point along +Z axis
    segGeo.rotateX(Math.PI / 2);
    segGeo.translate(0, 0, segLen / 2);

    const segPivot = new THREE.Group();
    if (i > 0) segPivot.position.set(0, 0, segLen * 0.96);
    else segPivot.position.set(0, 0, 0.35);

    const mesh = new THREE.Mesh(segGeo, i % 2 === 0 ? matOrange : matWhite);
    mesh.castShadow = true;
    segPivot.add(mesh);
    parent.add(segPivot);
    segments.push(segPivot);
    parent = segPivot;
  }

  scene.add(group);
  windsocks.push({ pivot, segments, phase: Math.random() * Math.PI * 2 });
}

createWindsock(-32, 46);
createWindsock(32, -46);

/* ============================================================
   Low-Poly Trees, Clubhouse & Drifting Clouds
   ============================================================ */
function buildScenery() {
  // Instanced low-poly pine trees for 1-draw-call crisp foliage
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.72, 3.2, 6);
  trunkGeo.translate(0, 1.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#78553a', roughness: 0.95, flatShading: true });

  const crownGeo = new THREE.ConeGeometry(3.2, 9.5, 6);
  crownGeo.translate(0, 6.9, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true });

  const treeTransforms = [];
  const treeColors = [];
  const palette = [
    new THREE.Color('#2f8549'),
    new THREE.Color('#3c9956'),
    new THREE.Color('#4ca85d'),
    new THREE.Color('#62b55b'),
  ];

  let attempts = 0;
  while (treeTransforms.length < 210 && attempts < 1400) {
    attempts++;
    const angle = hash2(attempts * 1.9, 2.3) * Math.PI * 2;
    const radius = 78 + Math.pow(hash2(attempts * 3.1, 7.1), 0.78) * 340;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    // Keep runway corridor & bullseye apron clear
    if (Math.abs(x) < 42 && Math.abs(z) < 118) continue;
    // Keep promo billboard viewing zone clear on the north hillside (enlarged banner!)
    if (Math.abs(x) < 82 && z < -80 && z > -205) continue;
    // Keep clubhouse lot clear
    if (x > 46 && x < 84 && z > -24 && z < 34) continue;
    // Keep launch approach lane nicely framed (no trees right in front of landing threshold)
    if (Math.abs(x) < 28 && z > 80 && z < 260) continue;

    const y = getTerrainHeight(x, z);
    if (y > 58) continue;

    const scale = 0.72 + hash2(attempts * 4.7, 1.3) * 1.15;
    const rotY = hash2(attempts * 5.3, 9.7) * Math.PI * 2;
    treeTransforms.push({ x, y: y - 0.15, z, scale, rotY });
    treeColors.push(palette[attempts % palette.length]);
  }

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTransforms.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeTransforms.length);
  const dummy = new THREE.Object3D();

  treeTransforms.forEach((t, i) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);
    crowns.setColorAt(i, treeColors[i]);
  });
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  scene.add(trunks);
  scene.add(crowns);

  // Minimalist low-poly landing zone clubhouse / wind tower
  const house = new THREE.Group();
  house.position.set(62, getTerrainHeight(62, 6), 6);
  house.rotation.y = -0.2;

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(11, 5.2, 8),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', flatShading: true, roughness: 0.85 })
  );
  walls.position.y = 2.6;
  walls.castShadow = true;
  walls.receiveShadow = true;
  house.add(walls);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(8.8, 3.6, 4),
    new THREE.MeshStandardMaterial({ color: '#ea580c', flatShading: true, roughness: 0.78 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 7.0;
  roof.castShadow = true;
  house.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 2.8, 0.25),
    new THREE.MeshStandardMaterial({ color: '#334155', flatShading: true })
  );
  door.position.set(-1.5, 1.4, -4.05);
  house.add(door);

  const windowBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.6, 0.25),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', flatShading: true, roughness: 0.2 })
  );
  windowBox.position.set(2.2, 2.8, -4.05);
  house.add(windowBox);

  // Wooden deck beside clubhouse
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(13, 0.45, 5),
    new THREE.MeshStandardMaterial({ color: '#b48a64', flatShading: true, roughness: 0.9 })
  );
  deck.position.set(0, 0.22, -6.2);
  deck.receiveShadow = true;
  house.add(deck);

  scene.add(house);

  // Tiny cheerful parked yellow utility van for scale
  const van = new THREE.Group();
  van.position.set(57, 0, -14);
  van.rotation.y = 0.65;
  const vanBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 2.1, 4.8),
    new THREE.MeshStandardMaterial({ color: '#facc15', flatShading: true, roughness: 0.55 })
  );
  vanBody.position.y = 1.45;
  vanBody.castShadow = true;
  van.add(vanBody);
  const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', flatShading: true });
  for (const [wx, wz] of [[-1.12, -1.4], [1.12, -1.4], [-1.12, 1.4], [1.12, 1.4]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.45, wz);
    van.add(w);
  }
  scene.add(van);
}

buildScenery();

/* ============================================================
   Hillside Promo Billboard (Yellow Banner matching reference)
   ============================================================ */
function createPromoBannerTexture() {
  const w = 2048;
  const h = 640;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Sunlit bright yellow background matching reference
  ctx.fillStyle = '#f7d626';
  ctx.fillRect(0, 0, w, h);

  // Subtle top-to-bottom sunlit gradient for crisp depth
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1, 'rgba(180, 130, 0, 0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Crisp inset dark border matching reference billboard
  ctx.strokeStyle = '#3b3212';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Line 1 — bold headline
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 202px "Arial Narrow", Impact, system-ui, -apple-system, sans-serif';
  ctx.fillText(PROMO_BANNER.line1.toUpperCase(), w / 2, h * 0.35, w - 120);

  // Subtle divider line between headline and handle
  ctx.strokeStyle = 'rgba(17, 17, 17, 0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.56);
  ctx.lineTo(w * 0.78, h * 0.56);
  ctx.stroke();

  // Line 2 — bold, clearly readable @ladlagames handle!
  ctx.fillStyle = '#111111';
  ctx.font = '900 112px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
  ctx.fillText(PROMO_BANNER.line2, w / 2, h * 0.74, w - 140);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function buildPromoBanner() {
  const bx = 0;
  const bz = -138;
  const groundY = getTerrainHeight(bx, bz);

  // Big crisp billboard matching 2048x640 aspect ratio (3.2:1)
  const bannerW = 112;
  const bannerH = 35;
  const boardCenterY = groundY + 21.5;

  const group = new THREE.Group();
  group.position.set(bx, 0, bz);

  const backMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78, flatShading: true });
  const frontMat = new THREE.MeshStandardMaterial({
    map: createPromoBannerTexture(),
    roughness: 0.56,
    metalness: 0.02,
  });

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(bannerW, bannerH, 1.8),
    [backMat, backMat, backMat, backMat, frontMat, backMat]
  );
  board.position.set(0, boardCenterY, 0);
  board.rotation.x = -0.10;
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);

  // Sturdy steel support legs anchored cleanly into the hillside
  const postMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72, flatShading: true });
  const postGeo = new THREE.BoxGeometry(2.1, boardCenterY + 8, 2.1);
  for (const px of [-40, 0, 40]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, (boardCenterY - 2) / 2, -1.4);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  }

  scene.add(group);
}

buildPromoBanner();

// Fluffy Low-Poly Drifting Clouds
const clouds = [];

function buildClouds() {
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.95,
    flatShading: true,
    transparent: true,
    opacity: 0.94,
  });

  for (let i = 0; i < 20; i++) {
    const g = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let j = 0; j < puffs; j++) {
      const r = 7 + hash2(i * 5 + j, 3.1) * 9;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat);
      puff.position.set((j - (puffs - 1) / 2) * 10, (hash2(i, j * 7) - 0.5) * 3.5, (hash2(j, i * 3) - 0.5) * 6);
      puff.scale.set(1.25, 0.62, 1.0);
      g.add(puff);
    }
    const cx = (hash2(i * 2.1, 4.4) - 0.5) * 980;
    const cy = 148 + hash2(i * 6.3, 1.7) * 78;
    const cz = (hash2(i * 8.9, 5.2) - 0.5) * 980;
    g.position.set(cx, cy, cz);
    scene.add(g);
    clouds.push({ group: g, speedScale: 0.8 + (i % 5) * 0.14 });
  }
}

buildClouds();

/* ============================================================
   Paraglider Model (Elliptical Ram-Air Canopy + Lines + Pilot)
   ============================================================ */
function buildParaglider() {
  const root = new THREE.Group();
  const canopyGroup = new THREE.Group();
  root.add(canopyGroup);

  // Curved ram-air wing made of 11 arched low-poly cells
  const cellCount = 11;
  const halfSpan = 5.1;
  const arcDrop = 1.48;

  const matCoral = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.55, flatShading: true, side: THREE.DoubleSide });
  const matIvory = new THREE.MeshStandardMaterial({ color: '#fffdf5', roughness: 0.58, flatShading: true, side: THREE.DoubleSide });
  const matTeal = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.55, flatShading: true, side: THREE.DoubleSide });

  const spanX = (u) => u * halfSpan;
  const arcY = (u) => -u * u * arcDrop;
  const chordAt = (u) => lerp(2.7, 1.08, Math.pow(Math.abs(u), 1.65));

  const lineVertices = [];
  const leftRiserTop = new THREE.Vector3(-0.42, -1.65, 0.08);
  const rightRiserTop = new THREE.Vector3(0.42, -1.65, 0.08);

  for (let i = 0; i < cellCount; i++) {
    const u0 = -1 + (2 * i) / cellCount;
    const u1 = -1 + (2 * (i + 1)) / cellCount;
    const x0 = spanX(u0);
    const x1 = spanX(u1);
    const y0 = arcY(u0);
    const y1 = arcY(u1);
    const c0 = chordAt(u0);
    const c1 = chordAt(u1);
    const thick0 = lerp(0.48, 0.19, Math.abs(u0));
    const thick1 = lerp(0.48, 0.19, Math.abs(u1));

    // Leading edge forward (-Z), trailing edge back (+Z)
    const leZ0 = -c0 * 0.48;
    const teZ0 = c0 * 0.52;
    const leZ1 = -c1 * 0.48;
    const teZ1 = c1 * 0.52;

    // Slight airfoil camber using mid ridge
    const midZ0 = -c0 * 0.08;
    const midZ1 = -c1 * 0.08;

    const verts = new Float32Array([
      // Front upper
      x0, y0, leZ0,   x1, y1, leZ1,   x1, y1 + thick1, midZ1,
      x0, y0, leZ0,   x1, y1 + thick1, midZ1,   x0, y0 + thick0, midZ0,
      // Rear upper
      x0, y0 + thick0, midZ0,   x1, y1 + thick1, midZ1,   x1, y1 - 0.04, teZ1,
      x0, y0 + thick0, midZ0,   x1, y1 - 0.04, teZ1,   x0, y0 - 0.04, teZ0,
      // Lower surface
      x0, y0, leZ0,   x1, y1 - 0.04, teZ1,   x1, y1, leZ1,
      x0, y0, leZ0,   x0, y0 - 0.04, teZ0,   x1, y1 - 0.04, teZ1,
    ]);

    const cellGeo = new THREE.BufferGeometry();
    cellGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    cellGeo.computeVertexNormals();

    let mat = matIvory;
    if (i === 0 || i === cellCount - 1) mat = matTeal;
    else if (i === 1 || i === cellCount - 2 || i === 5) mat = matCoral;

    const cellMesh = new THREE.Mesh(cellGeo, mat);
    cellMesh.castShadow = true;
    canopyGroup.add(cellMesh);

    // Subtle suspension lines from every other rib to respective riser
    if (i % 2 === 0 || i === cellCount - 1) {
      const sideU = i <= 5 ? u0 : u1;
      const sx = spanX(sideU);
      const sy = arcY(sideU);
      const sc = chordAt(sideU);
      const riser = sideU <= 0 ? leftRiserTop : rightRiserTop;

      // Front (A) line and mid (B) line
      lineVertices.push(sx, sy, -sc * 0.25, riser.x, riser.y, riser.z);
      lineVertices.push(sx, sy - 0.02, sc * 0.22, riser.x, riser.y, riser.z);
    }
  }

  // Wingtip stabilizer fins
  const tipGeo = new THREE.BoxGeometry(0.12, 0.56, 1.0);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(tipGeo, matTeal);
    fin.position.set(side * halfSpan, -arcDrop - 0.16, 0.05);
    fin.rotation.z = side * 0.22;
    fin.castShadow = true;
    canopyGroup.add(fin);
  }

  // Lines geometry
  const linesGeo = new THREE.BufferGeometry();
  linesGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVertices, 3));
  const linesMat = new THREE.LineBasicMaterial({ color: '#334155', transparent: true, opacity: 0.65 });
  canopyGroup.add(new THREE.LineSegments(linesGeo, linesMat));

  // Pilot & Harness (upgraded fuller low-poly human body + arms gripping risers!)
  const pilotGroup = new THREE.Group();
  pilotGroup.position.set(0, -1.92, 0.14);
  root.add(pilotGroup);

  const jacketMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72, flatShading: true });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.62, flatShading: true });
  const packMat = new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.62, flatShading: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c27d', roughness: 0.78, flatShading: true });
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.65, flatShading: true });
  const helmetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, flatShading: true });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.4, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85, flatShading: true });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 0.8, flatShading: true });

  // Harness/backpack pod + lower seat cushion + reserve chute pack
  const pod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.72), packMat);
  pod.position.set(0, 0.02, 0.18);
  pod.castShadow = true;
  pilotGroup.add(pod);

  const podTrim = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.56), stripeMat);
  podTrim.position.set(0, -0.22, 0.22);
  pilotGroup.add(podTrim);

  // Sculpted wider athletic torso & shoulders
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.66, 0.40), jacketMat);
  torso.position.set(0, 0.22, -0.06);
  torso.rotation.x = 0.22;
  torso.castShadow = true;
  pilotGroup.add(torso);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.20, 0.36), jacketMat);
  shoulders.position.set(0, 0.48, -0.09);
  shoulders.rotation.x = 0.18;
  shoulders.castShadow = true;
  pilotGroup.add(shoulders);

  // Bright jacket chest/back accent stripe
  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.11, 0.42), stripeMat);
  chestStripe.position.set(0, 0.30, -0.06);
  chestStripe.rotation.x = 0.22;
  pilotGroup.add(chestStripe);

  // Neck + sculpted helmet + dark visor
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 6), skinMat);
  neck.position.set(0, 0.58, -0.11);
  pilotGroup.add(neck);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.25, 1), helmetMat);
  head.position.set(0, 0.74, -0.14);
  head.scale.set(0.95, 1.04, 1.08);
  head.castShadow = true;
  pilotGroup.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.20), visorMat);
  visor.position.set(0, 0.72, -0.32);
  pilotGroup.add(visor);

  // Articulated arms reaching up to brake toggles!
  const armPivots = { left: null, right: null };
  for (const side of [-1, 1]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.39, 0.48, -0.08);
    pilotGroup.add(armPivot);

    const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.16), jacketMat);
    upperArm.position.set(side * 0.04, 0.16, -0.04);
    upperArm.rotation.z = -side * 0.22;
    upperArm.rotation.x = -0.25;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.14), stripeMat);
    forearm.position.set(side * 0.08, 0.44, -0.10);
    forearm.rotation.z = side * 0.08;
    forearm.rotation.x = 0.08;
    forearm.castShadow = true;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.15), gloveMat);
    hand.position.set(side * 0.07, 0.62, -0.09);
    armPivot.add(hand);

    if (side === -1) armPivots.left = armPivot;
    else armPivots.right = armPivot;
  }

  // Hips + articulated sculpted legs (thighs + lower legs + boots)
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.22, 0.38), pantsMat);
  hips.position.set(0, -0.10, -0.06);
  pilotGroup.add(hips);

  const legsPivot = new THREE.Group();
  legsPivot.position.set(0, -0.14, -0.12);
  pilotGroup.add(legsPivot);

  for (const side of [-1, 1]) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.16, 0, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.42, 0.22), pantsMat);
    thigh.position.set(0, -0.19, -0.03);
    thigh.rotation.x = 0.16;
    thigh.castShadow = true;
    legGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.40, 0.19), pantsMat);
    shin.position.set(0, -0.52, -0.06);
    shin.rotation.x = -0.18;
    shin.castShadow = true;
    legGroup.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.30), bootMat);
    boot.position.set(0, -0.70, -0.11);
    boot.castShadow = true;
    legGroup.add(boot);

    legsPivot.add(legGroup);
  }

  // Ground shadow blob projected directly under pilot for crystal-clear depth perception
  const shadowGeo = new THREE.CircleGeometry(1, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#0f172a',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const groundShadow = new THREE.Mesh(shadowGeo, shadowMat);
  scene.add(groundShadow);

  scene.add(root);

  return {
    root,
    canopyGroup,
    pilotGroup,
    legsPivot,
    armPivots,
    groundShadow,
    shadowMat,
  };
}

const glider = buildParaglider();

/* ============================================================
   Wingtip Contrails, Wind Motes & Landing Dust Particles
   ============================================================ */
function createTrail(maxPoints = 28) {
  const positions = new Float32Array(maxPoints * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.42,
  });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  scene.add(line);
  return { line, positions, maxPoints, count: 0, initialized: false };
}

const leftTrail = createTrail(26);
const rightTrail = createTrail(26);

function resetTrail(t) {
  t.count = 0;
  t.initialized = false;
  t.line.geometry.setDrawRange(0, 0);
}

function pushTrailPoint(t, pt) {
  if (!t.initialized) {
    for (let i = 0; i < t.maxPoints; i++) {
      t.positions[i * 3] = pt.x;
      t.positions[i * 3 + 1] = pt.y;
      t.positions[i * 3 + 2] = pt.z;
    }
    t.count = t.maxPoints;
    t.initialized = true;
  } else {
    for (let i = t.maxPoints - 1; i > 0; i--) {
      t.positions[i * 3] = t.positions[(i - 1) * 3];
      t.positions[i * 3 + 1] = t.positions[(i - 1) * 3 + 1];
      t.positions[i * 3 + 2] = t.positions[(i - 1) * 3 + 2];
    }
    t.positions[0] = pt.x;
    t.positions[1] = pt.y;
    t.positions[2] = pt.z;
  }
  t.line.geometry.attributes.position.needsUpdate = true;
  t.line.geometry.setDrawRange(0, t.count);
}

// Crisp floating wind particles around glider
const moteCount = 90;
const motePositions = new Float32Array(moteCount * 3);
for (let i = 0; i < moteCount; i++) {
  motePositions[i * 3] = (Math.random() - 0.5) * 90;
  motePositions[i * 3 + 1] = Math.random() * 140;
  motePositions[i * 3 + 2] = (Math.random() - 0.5) * 90 + 260;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
const moteMat = new THREE.PointsMaterial({
  color: '#ffffff',
  size: 0.42,
  transparent: true,
  opacity: 0.58,
  depthWrite: false,
});
const windMotes = new THREE.Points(moteGeo, moteMat);
windMotes.frustumCulled = false;
scene.add(windMotes);

// Landing impact ring + dust puff particles
const dustGroup = new THREE.Group();
scene.add(dustGroup);
const dustParticles = [];

const landingRing = new THREE.Mesh(
  new THREE.RingGeometry(0.6, 1.35, 36).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })
);
landingRing.visible = false;
scene.add(landingRing);

// Crisp permanent touchdown spot marker shown during summary screen
const touchdownPin = new THREE.Group();
const pinRing = new THREE.Mesh(
  new THREE.RingGeometry(0.55, 0.92, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#facc15', depthWrite: false })
);
pinRing.position.y = 0.08;
touchdownPin.add(pinRing);
touchdownPin.visible = false;
scene.add(touchdownPin);

function spawnLandingBurst(x, y, z, intensity) {
  landingRing.visible = true;
  landingRing.position.set(x, y + 0.14, z);
  landingRing.scale.set(0.5, 0.5, 0.5);
  landingRing.material.opacity = 0.85;

  const count = Math.round(10 + intensity * 16);
  const puffGeo = new THREE.DodecahedronGeometry(0.35 + intensity * 0.25, 0);
  const puffMat = new THREE.MeshStandardMaterial({
    color: '#e5e7eb',
    roughness: 1,
    flatShading: true,
    transparent: true,
    opacity: 0.8,
  });

  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(puffGeo, puffMat.clone());
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
    const spd = (1.8 + Math.random() * 3.8) * (0.6 + intensity * 0.9);
    mesh.position.set(x, y + 0.35, z);
    dustGroup.add(mesh);
    dustParticles.push({
      mesh,
      vx: Math.cos(ang) * spd,
      vy: 1.4 + Math.random() * 3.2 * (0.5 + intensity * 0.7),
      vz: Math.sin(ang) * spd,
      life: 0,
      maxLife: 0.7 + Math.random() * 0.65,
    });
  }
}

/* ============================================================
   Game State & Input
   ============================================================ */
const input = {
  left: false,
  right: false,
  dive: false,
  flare: false,
};

const state = {
  mode: 'title', // 'title' | 'flying' | 'landed'
  x: 0,
  y: START_ALT + PILOT_FEET_OFFSET,
  z: START_Z,
  yaw: 0,        // 0 faces -Z toward target Cross (X)
  bank: 0,       // + right wing down -> turns right
  pitch: -0.09,  // radians; negative nose down
  airspeed: TRIM_SPEED,
  vy: -TRIM_SINK,
  groundSpeed: TRIM_SPEED,
  windX: 2.0,
  windZ: 0.0,
  windSpeed: 2.0,
  windAngle: 0,
  flareEnergy: 0, // tracks temporary dynamic flare float
  flareTime: 0,
  time: 0,
  camPos: new THREE.Vector3(0, START_ALT + 10, START_Z + 18),
  camLook: new THREE.Vector3(0, START_ALT - 5, START_Z - 35),
  shakeTimer: 0,
  shakeStrength: 0,
  landedTimer: 0,
  lastLanding: null,
  resultAnimId: 0,
  orbitAngle: 0,
};

function randomizeWind() {
  // Mostly gentle crosswind with small headwind/tailwind variation so the pad is always reachable
  const side = Math.random() < 0.5 ? -1 : 1;
  const cross = side * (1.0 + Math.random() * 3.2); // 1.0 .. 4.2 m/s crosswind
  const headTail = (Math.random() - 0.5) * 3.0;    // -1.5 .. +1.5 m/s along runway
  state.windX = cross;
  state.windZ = headTail;
  state.windSpeed = Math.hypot(cross, headTail);
  state.windAngle = Math.atan2(cross, -headTail); // direction wind travels toward
}

function resetFlight(toMode = 'flying') {
  randomizeWind();

  if (toMode === 'flying') {
    totalTries += 1;
    saveTotalTries(totalTries);
    updateTicketHeader();
    if (hudTry) hudTry.textContent = `TRY ${totalTries}`;
    audio.unlock();
    audio.playDeploy();
  }

  const offsetX = toMode === 'title' ? 0 : (Math.random() - 0.5) * 34;
  state.mode = toMode;
  state.x = offsetX;
  state.y = START_ALT + PILOT_FEET_OFFSET;
  state.z = START_Z;
  state.yaw = Math.atan2(offsetX - TARGET_X, state.z - TARGET_Z); // gently aimed toward Cross (X)
  state.bank = 0;
  state.pitch = -0.09;
  state.airspeed = TRIM_SPEED;
  state.vy = -TRIM_SINK;
  state.groundSpeed = TRIM_SPEED;
  state.flareEnergy = 0;
  state.flareTime = 0;
  state.shakeTimer = 0;
  state.shakeStrength = 0;
  state.landedTimer = 0;
  state.lastLanding = null;
  state.orbitAngle = 0.5;

  // Reset held inputs so a key from the previous flight never carries over
  input.left = false;
  input.right = false;
  input.dive = false;
  input.flare = false;
  clearTouchActive();

  // Reset glider visual pose
  glider.canopyGroup.position.set(0, 0, 0);
  glider.canopyGroup.rotation.set(0, 0, 0);
  glider.pilotGroup.rotation.set(0, 0, 0);
  glider.legsPivot.rotation.set(0.32, 0, 0);

  resetTrail(leftTrail);
  resetTrail(rightTrail);
  landingRing.visible = false;
  touchdownPin.visible = false;
  while (dustParticles.length > 0) {
    const p = dustParticles.pop();
    dustGroup.remove(p.mesh);
    p.mesh.material.dispose();
  }

  // Place camera smoothly behind & above
  const fx = -Math.sin(state.yaw);
  const fz = -Math.cos(state.yaw);
  state.camPos.set(state.x - fx * 17.5, state.y + 8.4, state.z - fz * 17.5);
  state.camLook.set(state.x + fx * 34, state.y - 12.2, state.z + fz * 34);
  camera.position.copy(state.camPos);
  camera.lookAt(state.camLook);

  // Sync overlays
  startOverlay.classList.toggle('hidden', toMode !== 'title');
  resultOverlay.classList.add('hidden');
  hud.classList.toggle('hidden', toMode !== 'flying');
  touchControlsEl.classList.toggle('hidden', toMode !== 'flying' || !shouldShowTouch());
  flareCueEl.classList.add('hidden');
  if (state.resultAnimId) {
    cancelAnimationFrame(state.resultAnimId);
    state.resultAnimId = 0;
  }

  updateHud();
}

function shouldShowTouch() {
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;
}

/* ============================================================
   Keyboard & Touch Input Binding
   ============================================================ */
function setKey(code, down) {
  switch (code) {
    case 'KeyA':
    case 'ArrowLeft':
      input.left = down;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = down;
      break;
    case 'KeyW':
    case 'ArrowUp':
      input.dive = down;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.flare = down;
      break;
    default:
      break;
  }
}

window.addEventListener('keydown', (e) => {
  // Ignore game shortcuts while typing pilot name
  const isTyping = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');

  if (e.code === 'Escape' && !lbOverlay.classList.contains('hidden')) {
    e.preventDefault();
    closeLeaderboard();
    return;
  }

  if (isTyping) return;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  audio.unlock();

  if (e.code === 'KeyL' && lbOverlay.classList.contains('hidden')) {
    openLeaderboard();
    return;
  }

  if (!lbOverlay.classList.contains('hidden')) return;

  if (e.code === 'Space' || e.code === 'Enter') {
    if (state.mode === 'title') {
      validateAndStartFlight();
      return;
    }
    if (state.mode === 'landed') {
      resetFlight('flying');
      return;
    }
  }
  if (e.code === 'KeyR' && (state.mode === 'flying' || state.mode === 'landed')) {
    resetFlight('flying');
    return;
  }
  setKey(e.code, true);
});

window.addEventListener('keyup', (e) => {
  setKey(e.code, false);
});

window.addEventListener('blur', () => {
  input.left = false;
  input.right = false;
  input.dive = false;
  input.flare = false;
  clearTouchActive();
});

function clearTouchActive() {
  btnTouchLeft.classList.remove('active');
  btnTouchRight.classList.remove('active');
  btnTouchDive.classList.remove('active');
  btnTouchFlare.classList.remove('active');
}

function bindHoldButton(btn, key) {
  const down = (e) => {
    e.preventDefault();
    audio.unlock();
    input[key] = true;
    btn.classList.add('active');
    if (btn.setPointerCapture) {
      try { btn.setPointerCapture(e.pointerId); } catch {}
    }
  };
  const up = (e) => {
    e.preventDefault();
    input[key] = false;
    btn.classList.remove('active');
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
}

// Smooth slide steering on the left pad so thumb can glide seamlessly between Left & Right
let steerPointerId = null;
function updateSteerFromPointer(clientX) {
  const rect = steerPadEl.getBoundingClientRect();
  const mid = rect.left + rect.width / 2;
  const dead = rect.width * 0.04;
  if (clientX < mid - dead) {
    input.left = true;
    input.right = false;
    btnTouchLeft.classList.add('active');
    btnTouchRight.classList.remove('active');
  } else if (clientX > mid + dead) {
    input.left = false;
    input.right = true;
    btnTouchLeft.classList.remove('active');
    btnTouchRight.classList.add('active');
  } else {
    input.left = false;
    input.right = false;
    btnTouchLeft.classList.remove('active');
    btnTouchRight.classList.remove('active');
  }
}

steerPadEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  steerPointerId = e.pointerId;
  try { steerPadEl.setPointerCapture(e.pointerId); } catch {}
  updateSteerFromPointer(e.clientX);
});
steerPadEl.addEventListener('pointermove', (e) => {
  if (steerPointerId !== e.pointerId) return;
  updateSteerFromPointer(e.clientX);
});
const releaseSteer = (e) => {
  if (steerPointerId !== null && e.pointerId !== steerPointerId) return;
  steerPointerId = null;
  input.left = false;
  input.right = false;
  btnTouchLeft.classList.remove('active');
  btnTouchRight.classList.remove('active');
};
steerPadEl.addEventListener('pointerup', releaseSteer);
steerPadEl.addEventListener('pointercancel', releaseSteer);

bindHoldButton(btnTouchDive, 'dive');
bindHoldButton(btnTouchFlare, 'flare');

// Action buttons & forms
startForm.addEventListener('submit', (e) => {
  e.preventDefault();
  validateAndStartFlight();
});
playerNameInput.addEventListener('input', () => {
  if (playerNameInput.value.trim()) {
    nameErrorEl.classList.add('hidden');
    plateFieldEl.classList.remove('invalid');
  }
});
btnControlsTip.addEventListener('click', () => {
  controlsTipBox.classList.toggle('hidden');
});
btnAgain.addEventListener('click', () => {
  audio.unlock();
  resetFlight('flying');
});
btnRestartHud.addEventListener('click', () => {
  audio.unlock();
  resetFlight('flying');
});
btnMute.addEventListener('click', () => {
  audio.unlock();
  isMuted = !isMuted;
  saveMuted(isMuted);
  updateMuteIcons();
  audio.setMuted(isMuted);
});
btnLeaderboardHud.addEventListener('click', openLeaderboard);
btnLeaderboardStart.addEventListener('click', openLeaderboard);
btnLeaderboardResult.addEventListener('click', openLeaderboard);
btnLbClose.addEventListener('click', closeLeaderboard);
lbOverlay.addEventListener('click', (e) => {
  if (e.target === lbOverlay) closeLeaderboard();
});
btnChangeName.addEventListener('click', () => {
  closeLeaderboard();
  resetFlight('title');
  setTimeout(() => {
    playerNameInput.focus();
    playerNameInput.select();
  }, 40);
});

/* ============================================================
   Scoring & Landing Resolution
   ============================================================ */
function computeScore(distance, sinkSpeed) {
  // 1. Accuracy base score (0 .. 1000), dead center = 1000
  let accuracy = 0;
  if (distance <= 0.65) {
    accuracy = 1000;
  } else if (distance < TARGET_RADIUS) {
    const t = (distance - 0.65) / (TARGET_RADIUS - 0.65);
    accuracy = Math.round(1000 * Math.pow(Math.max(0, 1 - t), 1.28));
  }

  // 2. Soft-landing bonus / hard-crash penalty
  let modifier = 0;
  let modLabel = 'Firm touchdown';
  let isHardCrash = false;

  if (sinkSpeed <= 2.35) {
    modifier = accuracy > 0 ? 50 : 0;
    modLabel = accuracy > 0 ? 'Soft flare +50' : 'Outside target';
  } else if (sinkSpeed <= 3.75) {
    modifier = accuracy > 0 ? 20 : 0;
    modLabel = accuracy > 0 ? 'Smooth landing +20' : 'Outside target';
  } else if (sinkSpeed <= 5.4) {
    modifier = 0;
    modLabel = accuracy > 0 ? 'Firm landing' : 'Outside target';
  } else if (sinkSpeed <= 7.8) {
    modifier = -Math.round((sinkSpeed - 5.4) * 75);
    modLabel = `Hard landing ${modifier}`;
  } else {
    isHardCrash = true;
    modifier = -Math.min(400, 180 + Math.round((sinkSpeed - 7.8) * 65));
    modLabel = `Hard crash ${modifier}`;
  }

  const total = accuracy === 0 ? 0 : clamp(accuracy + modifier, 0, 1000);

  let rating = 'NICE LANDING';
  let ratingClass = 'rating-solid';
  if (isHardCrash) {
    rating = 'HARD CRASH';
    ratingClass = 'rating-crash';
  } else if (distance >= TARGET_RADIUS) {
    rating = 'MISSED PAD';
    ratingClass = 'rating-hard';
  } else if (total >= 940 && sinkSpeed <= 3.4) {
    rating = 'BULLSEYE!';
    ratingClass = 'rating-bullseye';
  } else if (sinkSpeed <= 2.35 && total >= 650) {
    rating = 'BUTTER LANDING';
    ratingClass = 'rating-butter';
  } else if (sinkSpeed > 5.4) {
    rating = 'ROUGH LANDING';
    ratingClass = 'rating-hard';
  } else if (total >= 750) {
    rating = 'PRECISION HIT';
    ratingClass = 'rating-butter';
  }

  return { accuracy, modifier, modLabel, total, rating, ratingClass, isHardCrash };
}

function handleTouchdown(terrainH) {
  const landX = state.x;
  const landZ = state.z;
  const distance = Math.hypot(landX - TARGET_X, landZ - TARGET_Z);
  const sinkSpeed = Math.abs(state.vy);
  const gSpeed = state.groundSpeed;

  // Snap feet neatly onto terrain
  state.y = terrainH + PILOT_FEET_OFFSET;
  state.mode = 'landed';
  state.landedTimer = 0;

  const scoring = computeScore(distance, sinkSpeed);
  const isNewBest = scoring.total > bestScore;
  if (isNewBest) {
    bestScore = scoring.total;
    saveBestScore(bestScore);
    updateBestDisplay();
  }

  // Record score to leaderboard (lowest tries wins ties!)
  const rankPromise = leaderboard.submitScore(scoring.total, distance, sinkSpeed, Math.max(1, totalTries));

  state.lastLanding = { landX, landY: terrainH, landZ, distance, sinkSpeed, gSpeed, scoring };

  // Impact juice
  const impactIntensity = clamp((sinkSpeed - 1.5) / 8.0, 0.15, 1.0);
  spawnLandingBurst(landX, terrainH, landZ, impactIntensity);
  touchdownPin.position.set(landX, terrainH + 0.04, landZ);
  touchdownPin.visible = true;
  if (sinkSpeed > 5.2) {
    state.shakeTimer = 0.45;
    state.shakeStrength = clamp((sinkSpeed - 4.5) * 0.14, 0.25, 0.95);
  }

  audio.playLanding(scoring.total, scoring.isHardCrash);
  audio.updateWind(0, false, false);

  // Hide flight HUD & touch controls
  hud.classList.add('hidden');
  touchControlsEl.classList.add('hidden');
  flareCueEl.classList.add('hidden');
  clearTouchActive();

  // Populate summary card (show smoothly after a brief dramatic beat)
  resultRating.textContent = scoring.rating;
  resultRating.className = `rating-badge ${scoring.ratingClass}`;
  newBestBadge.classList.toggle('hidden', !isNewBest);
  resultDist.textContent = `${distance.toFixed(1)} m`;
  resultSpeed.textContent = `${sinkSpeed.toFixed(1)} m/s`;
  resultAirspeed.textContent = `${gSpeed.toFixed(1)} m/s ground`;
  resultTries.textContent = String(Math.max(1, totalTries));
  resultRankSub.textContent = 'Saving…';
  rankPromise.then((res) => {
    if (state.mode !== 'landed') return;
    if (res && res.ok && res.rank) {
      resultRankSub.textContent = `Live Rank #${fmtNum(res.rank)}`;
    } else {
      resultRankSub.textContent = `Offline · Best ${bestScore}`;
    }
  });

  if (scoring.accuracy > 0) {
    resultBreakdown.textContent = `Accuracy ${scoring.accuracy} · ${scoring.modLabel}`;
  } else {
    resultBreakdown.textContent = `Outside ${TARGET_RADIUS} m target zone · ${scoring.modLabel}`;
  }

  resultScore.textContent = '0';
  resultOverlay.classList.remove('hidden');

  // Crisp count-up animation for final score
  const startT = performance.now();
  const duration = 620;
  const targetVal = scoring.total;
  const tickCount = (now) => {
    const p = clamp((now - startT) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    resultScore.textContent = String(Math.round(targetVal * eased));
    if (p < 1 && state.mode === 'landed') {
      state.resultAnimId = requestAnimationFrame(tickCount);
    } else {
      resultScore.textContent = String(targetVal);
      state.resultAnimId = 0;
    }
  };
  state.resultAnimId = requestAnimationFrame(tickCount);
}

/* ============================================================
   Physics & World Updates
   ============================================================ */
function updatePhysics(dt) {
  const bankInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const pitchInput = (input.dive ? 1 : 0) - (input.flare ? 1 : 0); // +1 dive, -1 flare

  // Smooth wing roll / bank
  const targetBank = bankInput * MAX_BANK_RAD;
  state.bank = damp(state.bank, targetBank, 5.8, dt);

  // Turning proportional to sin(bank) — positive bank = right wing down = turn right (yaw decreases)
  state.yaw -= Math.sin(state.bank) * TURN_RATE * dt;

  // Airspeed target based on dive / trim / flare
  let targetAirspeed = TRIM_SPEED;
  if (pitchInput > 0) targetAirspeed = MAX_SPEED;
  else if (pitchInput < 0) targetAirspeed = STALL_SPEED + 0.4;

  const speedResponse = pitchInput > 0 ? 1.85 : pitchInput < 0 ? 2.45 : 1.55;
  state.airspeed = damp(state.airspeed, targetAirspeed, speedResponse, dt);

  // Target pitch attitude
  let targetPitch = -0.09; // gentle nose-down trim
  if (pitchInput > 0) targetPitch = -0.40;
  else if (pitchInput < 0) targetPitch = 0.27;
  state.pitch = damp(state.pitch, targetPitch, 5.5, dt);

  // Polar sink rate curve
  const excessRatio = (state.airspeed - TRIM_SPEED) / (MAX_SPEED - TRIM_SPEED);
  let baseSink = TRIM_SINK;
  if (excessRatio > 0) {
    baseSink += excessRatio * 5.6; // Dive drops faster
  } else {
    // Below trim: slight stall mush if speed decays too low
    const slowRatio = clamp((TRIM_SPEED - state.airspeed) / (TRIM_SPEED - STALL_SPEED), 0, 1);
    baseSink = lerp(TRIM_SINK, 5.15, slowRatio * slowRatio);
  }

  // Dynamic Flare Energy Conversion (real paragliding flare float!)
  if (pitchInput < 0) {
    state.flareTime += dt;
    const speedEnergy = clamp((state.airspeed - STALL_SPEED + 1.2) / (TRIM_SPEED - STALL_SPEED), 0.35, 1.5);
    const flareEfficiency = speedEnergy * Math.max(0.28, 1 - state.flareTime * 0.18);
    state.flareEnergy = damp(state.flareEnergy, flareEfficiency, 11.5, dt);
  } else {
    state.flareTime = Math.max(0, state.flareTime - dt * 2.5);
    state.flareEnergy = damp(state.flareEnergy, 0, 4.8, dt);
  }

  const flareReduction = state.flareEnergy * 4.35;
  // Induced sink penalty when banking steeply (load factor 1/cos(bank))
  const turnSink = (1 / Math.max(0.55, Math.cos(state.bank)) - 1) * 4.2;

  // Ground cushion effect within 4.2m of terrain
  const terrainHere = getTerrainHeight(state.x, state.z);
  const altAGL = Math.max(0, state.y - PILOT_FEET_OFFSET - terrainHere);
  const groundEffect = (1 - smoothstep(0, 4.2, altAGL)) * 0.65;

  const targetVy = -Math.max(0.65, baseSink + turnSink - flareReduction - groundEffect);
  state.vy = damp(state.vy, targetVy, pitchInput < 0 ? 9.2 : 5.8, dt);

  // Horizontal air velocity + gentle random crosswind drift
  const forwardX = -Math.sin(state.yaw);
  const forwardZ = -Math.cos(state.yaw);
  const vx = forwardX * state.airspeed + state.windX;
  const vz = forwardZ * state.airspeed + state.windZ;
  state.groundSpeed = Math.hypot(vx, vz);

  state.x += vx * dt;
  state.z += vz * dt;
  state.y += state.vy * dt;

  // Soft outer basin wall so players never glide into the void
  const maxR = 520;
  const distOrigin = Math.hypot(state.x, state.z);
  if (distOrigin > maxR) {
    const scale = maxR / distOrigin;
    state.x *= scale;
    state.z *= scale;
  }

  // Update audio wind rush
  audio.updateWind(state.airspeed, pitchInput < 0, true);

  // Touchdown detection
  const newTerrainH = getTerrainHeight(state.x, state.z);
  const feetY = state.y - PILOT_FEET_OFFSET;
  if (feetY <= newTerrainH) {
    handleTouchdown(newTerrainH);
    return;
  }

  // Update wingtip contrails subtly during dives or strong banks
  const tipLocalL = new THREE.Vector3(-5.05, -1.48, 0.45);
  const tipLocalR = new THREE.Vector3(5.05, -1.48, 0.45);
  glider.root.updateMatrixWorld(true);
  tipLocalL.applyMatrix4(glider.root.matrixWorld);
  tipLocalR.applyMatrix4(glider.root.matrixWorld);
  pushTrailPoint(leftTrail, tipLocalL);
  pushTrailPoint(rightTrail, tipLocalR);
  const trailOp = clamp((state.airspeed - 13) / 11 + Math.abs(state.bank) * 0.45, 0.14, 0.56);
  leftTrail.line.material.opacity = trailOp;
  rightTrail.line.material.opacity = trailOp;

  // Contextual FLARE cue when close to the ground and sinking fast
  const showFlare = altAGL < 16.5 && altAGL > 0.8 && state.vy < -3.9;
  flareCueEl.classList.toggle('hidden', !showFlare);
}

function updateGliderMesh(dt) {
  glider.root.position.set(state.x, state.y, state.z);
  glider.root.rotation.order = 'YXZ';

  if (state.mode === 'flying' || state.mode === 'title') {
    glider.root.rotation.set(state.pitch, state.yaw, -state.bank);
    // Pilot hangs slightly behind canopy with natural pendulum feel
    glider.pilotGroup.rotation.z = damp(glider.pilotGroup.rotation.z, state.bank * 0.25, 4, dt);
    glider.pilotGroup.rotation.x = damp(glider.pilotGroup.rotation.x, -state.pitch * 0.45, 4, dt);

    // Legs drop down ready to land when approaching ground
    const terrainH = getTerrainHeight(state.x, state.z);
    const altAGL = Math.max(0, state.y - PILOT_FEET_OFFSET - terrainH);
    const landingReady = 1 - smoothstep(4, 14, altAGL);
    glider.legsPivot.rotation.x = damp(glider.legsPivot.rotation.x, lerp(0.55, -0.05, landingReady), 5, dt);

    // Arms visibly pull brake toggles down on bank or flare!
    const flarePull = input.flare ? 0.52 : 0;
    const leftPull = clamp((input.left ? 0.42 : 0) + flarePull, 0, 0.72);
    const rightPull = clamp((input.right ? 0.42 : 0) + flarePull, 0, 0.72);
    glider.armPivots.left.rotation.x = damp(glider.armPivots.left.rotation.x, leftPull, 9, dt);
    glider.armPivots.right.rotation.x = damp(glider.armPivots.right.rotation.x, rightPull, 9, dt);
  } else {
    // Landed: canopy gently settles down forward-behind the standing pilot!
    state.landedTimer += dt;
    const settle = smoothstep(0, 1.35, state.landedTimer);
    glider.root.rotation.set(lerp(state.pitch, 0, settle), state.yaw, lerp(-state.bank, 0, settle));
    glider.canopyGroup.position.y = lerp(0, -1.65, settle);
    glider.canopyGroup.position.z = lerp(0, 2.55, settle);
    glider.canopyGroup.rotation.x = lerp(0, -1.18, settle);
    glider.pilotGroup.rotation.set(0, 0, 0);
    glider.legsPivot.rotation.x = 0;
    glider.armPivots.left.rotation.x = damp(glider.armPivots.left.rotation.x, 0.85, 4, dt);
    glider.armPivots.right.rotation.x = damp(glider.armPivots.right.rotation.x, 0.85, 4, dt);
  }

  // Ground shadow directly beneath pilot
  const groundY = getTerrainHeight(state.x, state.z);
  const altAGL = Math.max(0, state.y - PILOT_FEET_OFFSET - groundY);
  glider.groundShadow.position.set(state.x, groundY + 0.08, state.z);
  const shadowScale = lerp(2.2, 6.6, smoothstep(0, 95, altAGL));
  glider.groundShadow.scale.set(shadowScale * 1.9, 1, shadowScale * 0.9);
  glider.groundShadow.rotation.y = state.yaw;
  glider.shadowMat.opacity = lerp(0.36, 0.08, smoothstep(0, 110, altAGL));
}

function updateCamera(dt) {
  if (state.mode === 'title') {
    // Scenic slow drift high above approach corridor looking straight toward bullseye X
    const t = state.time;
    state.x = Math.sin(t * 0.22) * 28;
    state.z = 265 + Math.cos(t * 0.22) * 20;
    state.y = 92 + Math.sin(t * 0.35) * 4;
    state.yaw = Math.sin(t * 0.22) * -0.18;
    state.bank = Math.cos(t * 0.22) * 0.16;
    state.pitch = -0.1;

    const fx = -Math.sin(state.yaw);
    const fz = -Math.cos(state.yaw);
    const desiredPos = new THREE.Vector3(
      state.x - fx * 19 + Math.sin(t * 0.15) * 4,
      state.y + 6.5,
      state.z - fz * 19
    );
    const desiredLook = new THREE.Vector3(TARGET_X, 6, TARGET_Z + 12);
    state.camPos.lerp(desiredPos, 1 - Math.exp(-2.8 * dt));
    state.camLook.lerp(desiredLook, 1 - Math.exp(-2.8 * dt));
    camera.position.copy(state.camPos);
    camera.lookAt(state.camLook);
    camera.fov = damp(camera.fov, 55, 4, dt);
    camera.updateProjectionMatrix();
    return;
  }

  if (state.mode === 'landed') {
    // Smooth celebratory orbit around the pilot & bullseye X so player sees exact miss distance!
    state.orbitAngle += dt * 0.32;
    const dist = 26;
    const targetLookX = lerp(state.x, TARGET_X, 0.35);
    const targetLookZ = lerp(state.z, TARGET_Z, 0.35);
    const groundY = getTerrainHeight(state.x, state.z);
    const desiredPos = new THREE.Vector3(
      targetLookX + Math.sin(state.orbitAngle) * dist,
      groundY + 13.5,
      targetLookZ + Math.cos(state.orbitAngle) * dist
    );
    const desiredLook = new THREE.Vector3(targetLookX, groundY + 1.2, targetLookZ);

    state.camPos.lerp(desiredPos, 1 - Math.exp(-3.0 * dt));
    state.camLook.lerp(desiredLook, 1 - Math.exp(-4.0 * dt));
    camera.position.copy(state.camPos);

    if (state.shakeTimer > 0) {
      state.shakeTimer -= dt;
      const mag = state.shakeStrength * (state.shakeTimer / 0.45);
      camera.position.x += (Math.random() - 0.5) * mag * 2;
      camera.position.y += (Math.random() - 0.5) * mag * 2;
    }

    camera.lookAt(state.camLook);
    camera.fov = damp(camera.fov, 52, 4, dt);
    camera.updateProjectionMatrix();
    return;
  }

  // Active flight follow-camera slightly behind & above glider
  const fx = -Math.sin(state.yaw);
  const fz = -Math.cos(state.yaw);
  const rx = Math.cos(state.yaw);
  const rz = -Math.sin(state.yaw);

  const terrainH = getTerrainHeight(state.x, state.z);
  const altAGL = Math.max(0, state.y - PILOT_FEET_OFFSET - terrainH);
  const nearGround = 1 - smoothstep(4, 30, altAGL);

  const camDist = lerp(17.5, 14.5, nearGround);
  const camHeight = lerp(8.4, 5.4, nearGround);
  const sideLead = state.bank * 2.2;

  const desiredPos = new THREE.Vector3(
    state.x - fx * camDist + rx * sideLead,
    Math.max(terrainH + 2.5, state.y + camHeight),
    state.z - fz * camDist + rz * sideLead
  );

  // Look slightly ahead and down so both glider and bullseye Cross (X) stay cleanly framed!
  const lookAhead = lerp(34, 24, nearGround);
  const lookDown = lerp(12.2, 4.4, nearGround);
  const desiredLook = new THREE.Vector3(
    state.x + fx * lookAhead,
    Math.max(0, state.y - lookDown),
    state.z + fz * lookAhead
  );

  state.camPos.lerp(desiredPos, 1 - Math.exp(-5.4 * dt));
  state.camLook.lerp(desiredLook, 1 - Math.exp(-6.2 * dt));
  camera.position.copy(state.camPos);
  camera.lookAt(state.camLook);

  // Subtle dynamic FOV boost when diving fast
  const targetFov = 54 + clamp((state.airspeed - TRIM_SPEED) / (MAX_SPEED - TRIM_SPEED), -0.3, 1) * 10;
  camera.fov = damp(camera.fov, targetFov, 4, dt);
  camera.updateProjectionMatrix();
}

function updateEnvironment(dt) {
  const t = state.time;

  // Drift clouds smoothly with the live wind
  for (const c of clouds) {
    c.group.position.x += state.windX * 1.45 * c.speedScale * dt;
    c.group.position.z += state.windZ * 1.45 * c.speedScale * dt;
    if (c.group.position.x > 520) c.group.position.x = -520;
    if (c.group.position.x < -520) c.group.position.x = 520;
    if (c.group.position.z > 520) c.group.position.z = -520;
    if (c.group.position.z < -520) c.group.position.z = 520;
  }

  // Animate windsocks pointing downwind (the direction wind blows toward)
  const sockYaw = Math.atan2(state.windX, state.windZ);
  const windNorm = clamp(state.windSpeed / 5.0, 0.15, 1.0);
  for (const sock of windsocks) {
    sock.pivot.rotation.y = damp(sock.pivot.rotation.y, sockYaw, 3.5, dt);
    const droop = (1 - windNorm) * 0.42;
    sock.segments.forEach((seg, idx) => {
      const wave = Math.sin(t * (5.0 + windNorm * 6) + sock.phase - idx * 0.9) * (0.04 + windNorm * 0.06);
      seg.rotation.x = idx === 0 ? droop : wave * 0.55;
      seg.rotation.y = wave;
    });
  }

  // Gentle breathing pulse on center target ring
  if (targetPulseRing) {
    const pulse = (Math.sin(t * 2.8) + 1) * 0.5;
    const s = 1 + pulse * 0.35;
    targetPulseRing.scale.set(s, s, s);
    targetPulseRing.material.opacity = state.mode === 'landed' ? 0.25 : 0.35 + (1 - pulse) * 0.42;
  }

  // Ambient wind dust motes drifting relative to glider volume
  const mp = windMotes.geometry.attributes.position;
  for (let i = 0; i < moteCount; i++) {
    let mx = mp.getX(i) + state.windX * 1.4 * dt;
    let my = mp.getY(i);
    let mz = mp.getZ(i) + state.windZ * 1.4 * dt;

    if (mx - state.x > 48) mx -= 96;
    if (mx - state.x < -48) mx += 96;
    if (mz - state.z > 48) mz -= 96;
    if (mz - state.z < -48) mz += 96;
    if (my - state.y > 32) my -= 64;
    if (my - state.y < -32) my += 64;
    if (my < 1) my += 45;

    mp.setXYZ(i, mx, my, mz);
  }
  mp.needsUpdate = true;

  // Update landing ring & dust bursts
  if (landingRing.visible) {
    landingRing.scale.x += dt * 7.5;
    landingRing.scale.z += dt * 7.5;
    landingRing.material.opacity = Math.max(0, landingRing.material.opacity - dt * 0.72);
    if (landingRing.material.opacity <= 0.01) landingRing.visible = false;
  }

  for (let i = dustParticles.length - 1; i >= 0; i--) {
    const p = dustParticles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      dustGroup.remove(p.mesh);
      p.mesh.material.dispose();
      dustParticles.splice(i, 1);
      continue;
    }
    p.vy -= 5.8 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y = Math.max(0.1, p.mesh.position.y + p.vy * dt);
    p.mesh.position.z += p.vz * dt;
    const tNorm = p.life / p.maxLife;
    p.mesh.scale.setScalar(1 + tNorm * 1.8);
    p.mesh.material.opacity = (1 - tNorm) * 0.75;
  }
}

function updateHud() {
  if (state.mode !== 'flying') return;

  const terrainH = getTerrainHeight(state.x, state.z);
  const alt = Math.max(0, state.y - PILOT_FEET_OFFSET - terrainH);
  const dist = Math.hypot(state.x - TARGET_X, state.z - TARGET_Z);

  hudAlt.textContent = String(Math.round(alt));
  hudSpd.textContent = state.airspeed.toFixed(1);
  hudVsi.textContent = state.vy.toFixed(1);
  hudDist.textContent = String(Math.round(dist));
  hudWindSpd.textContent = state.windSpeed.toFixed(1);

  // Color-code sink rate gently for immediate landing feedback
  const sinkAbs = Math.abs(state.vy);
  hudVsiWrap.classList.toggle('vsi-warn', sinkAbs > 5.5);
  hudVsiWrap.classList.toggle('vsi-good', sinkAbs <= 2.35);

  // Rotate wind arrow relative to glider heading (so arrow pointing RIGHT = wind pushes RIGHT on screen!)
  const relWindAngle = Math.atan2(state.windX, -state.windZ) + state.yaw;
  const deg = (relWindAngle * 180) / Math.PI;
  windArrowEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
}

/* ============================================================
   Main Loop & Resize
   ============================================================ */
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (state.mode === 'flying') {
    touchControlsEl.classList.toggle('hidden', !shouldShowTouch());
  }
});

let lastFrame = performance.now();
let hudAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  state.time += dt;

  if (state.mode === 'flying') {
    updatePhysics(dt);
  }
  updateGliderMesh(dt);
  updateCamera(dt);
  updateEnvironment(dt);

  hudAccum += dt;
  if (hudAccum >= 0.05) {
    hudAccum = 0;
    updateHud();
  }

  renderer.render(scene, camera);
}

// Initialize title screen live over the sunlit valley!
resetFlight('title');
leaderboard.fetchBoard();
requestAnimationFrame(animate);

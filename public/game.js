import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createTerrainPBR,
  createRunwayPBR,
  createBullseyePBR,
  createRipstopNylonPBR,
  createPilotPBR,
  createPropPBR,
  createCloudPuffTexture,
  createRigCorduraPBR,
} from './textures.js';
import {
  createOceanMaterial,
  GodRayAnamorphicShader,
  applyGrassWindSway,
} from './shaders.js';

/* ============================================================
   SKYDIVING — 3D Precision Landing Game (PBR + Volumetric + SSR)
   Pure Three.js + Vanilla JS, Cloudflare Pages ready.
   ============================================================ */

const STORAGE_BEST = 'flare_best_score_v1';
const STORAGE_MUTE = 'flare_muted_v1';
const STORAGE_NAME = 'skydiving_player_name_v1';
const STORAGE_PLAYER_ID = 'skydiving_player_id_v1';
const STORAGE_TRIES = 'skydiving_tries_v1';
const STORAGE_MAP = 'skydiving_selected_map_v1';
const STORAGE_QUALITY = 'skydiving_quality_v1';
const FIREBASE_DB_URL = 'https://skydive-dc0d3-default-rtdb.asia-southeast1.firebasedatabase.app';
const LEADERBOARD_API = `${FIREBASE_DB_URL}/leaderboard.json`;

// ============================================================
// Procedural Low-Poly Multi-Map Config
// ============================================================
const WATER_LEVEL = -0.35;

const MAPS = {
  valley: {
    id: 'valley',
    name: 'Green Valley',
    short: 'VAL',
    bg: '#9ad0f8',
    fogColor: '#c8e5fb',
    fogNear: 340,
    fogFar: 1080,
    exposure: 1.06,
    sky: {
      top: '#3580d4',
      mid: '#77bdf6',
      horizon: '#dcf1ff',
      ground: '#a4d4a0',
    },
    sun: { color: '#fff5dc', intensity: 1.85, pos: [160, 210, 120], disc: '#fffbe6', halo: '#fff4c2', haloOp: 0.25 },
    hemi: { sky: '#d9f0ff', ground: '#6da155', intensity: 0.92 },
    fill: { color: '#93c5fd', intensity: 0.42 },
    cloudColor: '#ffffff',
    cloudOp: 0.94,
    apronColor: '#d6cfa8',
    runwayBg: '#364152',
    runwayLine: '#f8fafc',
    padOuterRim: '#273244',
    padColors: ['#f8fafc', '#ef4444', '#f8fafc', '#f59e0b', '#ef4444', '#111827'],
    crossColor: '#ffffff',
    crossOutline: '#0f172a',
    wind: { crossMin: 1.0, crossMax: 4.2, headRange: 1.5, gustAmp: 0.25 },
    hasWater: false,
  },
  desert: {
    id: 'desert',
    name: 'Sunset Desert',
    short: 'DES',
    bg: '#f2a461',
    fogColor: '#f6b87c',
    fogNear: 280,
    fogFar: 980,
    exposure: 1.08,
    sky: {
      top: '#3b2454',
      mid: '#d46c43',
      horizon: '#ffd085',
      ground: '#c78c4b',
    },
    sun: { color: '#ffd08a', intensity: 2.05, pos: [180, 92, -260], disc: '#fff0bf', halo: '#ff9f43', haloOp: 0.36 },
    hemi: { sky: '#ffbe82', ground: '#b56e35', intensity: 0.85 },
    fill: { color: '#f4a261', intensity: 0.38 },
    cloudColor: '#ffd9b3',
    cloudOp: 0.86,
    apronColor: '#c98e4c',
    runwayBg: '#5a4232',
    runwayLine: '#fde68a',
    padOuterRim: '#3b2416',
    padColors: ['#fef3c7', '#dc2626', '#fef3c7', '#f59e0b', '#b91c1c', '#1c1917'],
    crossColor: '#fef9c3',
    crossOutline: '#292524',
    wind: { crossMin: 2.2, crossMax: 5.4, headRange: 1.9, gustAmp: 1.45 },
    hasWater: false,
  },
  snow: {
    id: 'snow',
    name: 'Snow Peaks',
    short: 'SNO',
    bg: '#c7e3f7',
    fogColor: '#dcecf8',
    fogNear: 300,
    fogFar: 980,
    exposure: 1.02,
    sky: {
      top: '#1e4e8c',
      mid: '#6fb1e6',
      horizon: '#e8f4fc',
      ground: '#cbd5e1',
    },
    sun: { color: '#f0f8ff', intensity: 1.75, pos: [-160, 195, 130], disc: '#ffffff', halo: '#bae6fd', haloOp: 0.28 },
    hemi: { sky: '#e0f2fe', ground: '#94a3b8', intensity: 0.98 },
    fill: { color: '#7dd3fc', intensity: 0.45 },
    cloudColor: '#f8fafc',
    cloudOp: 0.92,
    apronColor: '#64748b',
    runwayBg: '#18202c',
    runwayLine: '#ffffff',
    padOuterRim: '#0f172a',
    padColors: ['#1e293b', '#ef4444', '#ffffff', '#ef4444', '#ffffff', '#dc2626'],
    crossColor: '#ffffff',
    crossOutline: '#0f172a',
    wind: { crossMin: 2.9, crossMax: 6.4, headRange: 2.2, gustAmp: 1.35 },
    hasWater: false,
  },
  island: {
    id: 'island',
    name: 'Ocean Island',
    short: 'ISL',
    bg: '#66d1f0',
    fogColor: '#bfeefa',
    fogNear: 360,
    fogFar: 1120,
    exposure: 1.07,
    sky: {
      top: '#0c7bc7',
      mid: '#57c5ee',
      horizon: '#dcf9ff',
      ground: '#0ea5a4',
    },
    sun: { color: '#fff8e1', intensity: 1.9, pos: [140, 225, 100], disc: '#fffde7', halo: '#bae6fd', haloOp: 0.25 },
    hemi: { sky: '#d4f6ff', ground: '#22b8b3', intensity: 0.96 },
    fill: { color: '#67e8f9', intensity: 0.44 },
    cloudColor: '#ffffff',
    cloudOp: 0.93,
    apronColor: '#eed69e',
    runwayBg: '#475569',
    runwayLine: '#ffffff',
    padOuterRim: '#0f766e',
    padColors: ['#f8fafc', '#0d9488', '#f8fafc', '#f59e0b', '#ef4444', '#0f172a'],
    crossColor: '#ffffff',
    crossOutline: '#0f172a',
    wind: { crossMin: 0.8, crossMax: 3.8, headRange: 1.2, gustAmp: 0.45 },
    hasWater: true,
  },
};

const VALID_MAP_IDS = new Set(Object.keys(MAPS));

function loadSelectedMap() {
  try {
    const saved = localStorage.getItem(STORAGE_MAP);
    return saved && VALID_MAP_IDS.has(saved) ? saved : 'valley';
  } catch {
    return 'valley';
  }
}

function saveSelectedMap(mapId) {
  try {
    localStorage.setItem(STORAGE_MAP, mapId);
  } catch {}
}

let currentMapId = loadSelectedMap();
let currentMap = MAPS[currentMapId];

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
const hudTimer = document.getElementById('hud-timer');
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
const resultTime = document.getElementById('result-time');
const resultSpeed = document.getElementById('result-speed');
const resultAirspeed = document.getElementById('result-airspeed');
const resultTries = document.getElementById('result-tries');
const resultRankSub = document.getElementById('result-rank-sub');
const btnAgain = document.getElementById('btn-again');

const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnRestartHud = document.getElementById('btn-restart-hud');
const btnQualityHud = document.getElementById('btn-quality-hud');
const btnMapHud = document.getElementById('btn-map-hud');
const mapPickerOverlay = document.getElementById('map-picker-overlay');
const btnMapClose = document.getElementById('btn-map-close');
const mapPills = Array.from(document.querySelectorAll('.map-pill'));
const mapCards = Array.from(document.querySelectorAll('.map-card'));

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
    const val = parseFloat(localStorage.getItem(STORAGE_BEST) || '0');
    return Number.isFinite(val) && val > 0 ? Math.round(val * 10) / 10 : 0;
  } catch {
    return 0;
  }
}

function formatScore(val) {
  const n = Math.round((Number(val) || 0) * 10) / 10;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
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

function loadQualityMode() {
  try {
    const saved = localStorage.getItem(STORAGE_QUALITY);
    if (saved === 'high' || saved === 'balanced') return saved;
  } catch {}
  const isMobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;
  return isMobile ? 'balanced' : 'high';
}

function saveQualityMode(q) {
  try {
    localStorage.setItem(STORAGE_QUALITY, q);
  } catch {}
}

let qualityMode = loadQualityMode();

function updateQualityButton() {
  if (!btnQualityHud) return;
  const isBal = qualityMode === 'balanced';
  btnQualityHud.textContent = isBal ? 'BAL' : 'HIGH';
  btnQualityHud.classList.toggle('is-balanced', isBal);
  btnQualityHud.setAttribute('title', `Graphics Quality: ${isBal ? 'Balanced (Mobile/60fps)' : 'High (Full PBR & SSR)'}`);
}
updateQualityButton();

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

function createNewPlayerId() {
  return (crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreatePlayerId() {
  try {
    let id = localStorage.getItem(STORAGE_PLAYER_ID);
    if (!id) {
      id = createNewPlayerId();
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
let playerId = getOrCreatePlayerId();
if (playerName) {
  playerNameInput.value = playerName;
}

// Reset only player-specific progress when switching to a different pilot name.
// Unrelated preferences (selected map, mute toggle, geo cache) are preserved!
function resetLocalPlayerProgress() {
  totalTries = 0;
  bestScore = 0;
  playerId = createNewPlayerId();
  try {
    localStorage.removeItem(STORAGE_TRIES);
    localStorage.removeItem(STORAGE_BEST);
    localStorage.setItem(STORAGE_PLAYER_ID, playerId);
  } catch {}

  if (typeof leaderboard !== 'undefined') {
    leaderboard.myRank = null;
    leaderboard.myEntry = null;
  }
  if (hudTry) hudTry.textContent = 'TRY 1';
  updateTicketHeader();
  if (typeof leaderboard !== 'undefined') {
    leaderboard.updateTicketFooter();
  }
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

  // 1. Highest score -> 2. Closest distance -> 3. Fastest time -> 4. Fewest tries
  compareEntries(a, b) {
    if (b.score !== a.score) return b.score - a.score;
    const distDiff = (Number(a.distance) || 0) - (Number(b.distance) || 0);
    if (Math.abs(distDiff) > 0.001) return distDiff;
    const aTime = a.time !== null && Number.isFinite(a.time) ? a.time : 999.9;
    const bTime = b.time !== null && Number.isFinite(b.time) ? b.time : 999.9;
    if (Math.abs(aTime - bTime) > 0.01) return aTime - bTime;
    return Math.max(1, Number(a.tries) || 1) - Math.max(1, Number(b.tries) || 1);
  },

  // Aggregate raw Firebase records into unique skydivers, total attempts & perfect 1000s (single global board)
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
      const hasTime = r.time !== undefined && r.time !== null && Number.isFinite(Number(r.time));
      const parsedTime = hasTime ? Math.max(0, Number(Number(r.time).toFixed(1))) : null;
      const normalized = {
        id: key,
        name: cleanName,
        score: Math.round(clamp(Number(r.score) || 0, 0, 1000) * 10) / 10,
        distance: Number(Number(r.distance || 0).toFixed(2)),
        time: parsedTime,
        speed: Number(Number(r.speed ?? r.sinkSpeed ?? 0).toFixed(1)),
        tries: Math.max(1, Math.round(Number(r.tries) || 1)),
        country: typeof r.country === 'string' ? r.country.toUpperCase().slice(0, 2) : '',
        timestamp: Number(r.timestamp) || 0,
        count: 1,
      };

      const prev = byPlayer.get(key);
      if (!prev) {
        byPlayer.set(key, normalized);
      } else {
        const nextCount = prev.count + 1;
        const nextCountry = prev.country || normalized.country;
        if (this.compareEntries(normalized, prev) < 0) {
          byPlayer.set(key, { ...normalized, country: nextCountry, count: nextCount });
        } else {
          prev.count = nextCount;
          if (!prev.country && normalized.country) prev.country = normalized.country;
        }
      }
    }

    const allPlayers = Array.from(byPlayer.values());
    const perfects = allPlayers.filter((p) => p.score >= 1000).length;
    allPlayers.sort((a, b) => this.compareEntries(a, b));

    const myIdx = allPlayers.findIndex(
      (p) => p.id === playerId || p.id === `name:${(playerName || '').toUpperCase()}`
    );

    return {
      topEntries: allPlayers.slice(0, 100),
      stats: { pilots: allPlayers.length, attempts, perfects },
      myRank: myIdx >= 0 ? myIdx + 1 : null,
      myEntry: myIdx >= 0 ? allPlayers[myIdx] : null,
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

  async submitScore(score, distance, sinkSpeed, diveTime, triesAtLanding) {
    const cleanName = (playerName || 'PILOT').trim().toUpperCase().slice(0, 16);
    const triesVal = Math.max(1, Math.round(triesAtLanding));
    const cleanDist = Number(distance.toFixed(2));
    const cleanTime = Number(Math.max(0, diveTime).toFixed(1));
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
          time: cleanTime,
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
      const timeStr = item.time !== null && Number.isFinite(item.time) ? `${item.time.toFixed(1)}s` : '—';
      const distStr = `${Number(item.distance).toFixed(2)}m`;
      const metaEl = document.createElement('span');
      metaEl.className = 'lb-meta';
      metaEl.textContent = `${timeStr} · ${distStr} · ${triesNum} ${triesNum === 1 ? 'try' : 'tries'}`;

      const scoreEl = document.createElement('span');
      scoreEl.className = 'lb-score';
      scoreEl.textContent = formatScore(item.score);

      row.append(rankEl, nameWrap, metaEl, scoreEl);
      lbList.appendChild(row);
    });

    // Always show player's exact rank at bottom (works even outside Top 100 out of 1,00,000+!)
    if (this.myRank && this.myEntry) {
      lbMyRankNum.textContent = `#${fmtNum(this.myRank)}`;
      const mt = Math.max(1, Number(this.myEntry.tries) || 1);
      const mTime = this.myEntry.time !== null && Number.isFinite(this.myEntry.time) ? `${this.myEntry.time.toFixed(1)}s · ` : '';
      lbPlayerNote.textContent = `${this.myEntry.name} · ${mTime}${Number(this.myEntry.distance).toFixed(2)}m · ${mt} ${mt === 1 ? 'try' : 'tries'} · ${formatScore(this.myEntry.score)} pts`;
    } else {
      lbMyRankNum.textContent = '#—';
      lbPlayerNote.textContent = playerName ? `Flying as ${playerName} · jump to rank` : 'Jump to claim your rank';
    }
  },
};

function applyPlayerName(rawName) {
  const entered = String(rawName || '').trim().replace(/\s+/g, ' ').toUpperCase().slice(0, 16);
  if (!entered) return '';

  const prevNorm = (playerName || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const isNewName = prevNorm !== '' && entered !== prevNorm;

  playerName = entered;
  playerNameInput.value = entered;
  savePlayerName(playerName);

  if (isNewName) {
    resetLocalPlayerProgress();
    if (leaderboard.status === 'live') {
      leaderboard.myRank = null;
      leaderboard.myEntry = null;
      leaderboard.render();
    }
  } else {
    updateTicketHeader();
    leaderboard.updateTicketFooter();
  }
  return entered;
}

function openLeaderboard() {
  // If user edited their name on the boarding pass before clicking Leaderboard, apply it first!
  if (!startOverlay.classList.contains('hidden')) {
    const typed = playerNameInput.value.trim();
    if (typed) applyPlayerName(typed);
  }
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
  applyPlayerName(entered);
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

  // Crisp tropical water splash cue for Ocean Island!
  playSplash() {
    if (!this.ready || isMuted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.55;
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.72);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.75, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.82);

    const plop = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(220, now);
    plop.frequency.exponentialRampToValueAtTime(68, now + 0.24);
    pg.gain.setValueAtTime(0.55, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    plop.connect(pg);
    pg.connect(this.masterGain);
    plop.start(now);
    plop.stop(now + 0.28);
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
 * Map-aware terrain elevation at world (x, z).
 * Perfectly flat y = 0 inside the landing pad basin on all 4 maps.
 */
function getTerrainHeight(x, z, mapId = currentMapId) {
  // Elliptical flat landing basin around runway & bullseye pad
  const dx = x / (mapId === 'island' ? 68 : 108);
  const dz = z / (mapId === 'island' ? 104 : 138);
  const dPad = Math.hypot(dx, dz);

  if (mapId === 'island') {
    // Small lush sandy island plateau tapering cleanly below sea level
    if (dPad <= 0.88) return 0;
    const coastNoise = (fbm(x * 0.011 + 5.3, z * 0.011 + 1.9) - 0.5) * 0.28;
    const dCoast = dPad + coastNoise;
    if (dCoast <= 0.92) return 0;
    const drop = smoothstep(0.92, 1.52, dCoast);
    return lerp(0, -14, drop);
  }

  const basinMask = smoothstep(0.95, 2.15, dPad);
  if (basinMask <= 0.001) return 0;

  const distFromCenter = Math.hypot(x, z);
  const ringMask = smoothstep(230, 620, distFromCenter);
  const corridorClear = 1 - smoothstep(140, 20, Math.abs(x)) * smoothstep(460, 280, z) * smoothstep(60, 180, z) * 0.72;

  if (mapId === 'desert') {
    // Sweeping sculpted sand dune waves + subtle distant desert mesas
    const duneA = Math.sin(x * 0.016 + Math.sin(z * 0.012) * 1.6) * 0.5 + 0.5;
    const duneB = Math.sin(z * 0.022 - x * 0.008) * 0.5 + 0.5;
    const dunes = (duneA * 0.65 + duneB * 0.35) * 34;
    const mesa = Math.pow(fbm(x * 0.0028 + 3.1, z * 0.0028 - 4.7), 1.6) * 105;
    return Math.max(0, (dunes * basinMask + mesa * ringMask) * corridorClear);
  }

  if (mapId === 'snow') {
    // Crisp taller jagged alpine ridges surrounding the frozen basin
    const foothills = (fbm(x * 0.0046 + 9.2, z * 0.0046 + 2.4) - 0.28) * 58;
    const peaks = Math.pow(fbm(x * 0.0026 - 4.4, z * 0.0026 + 7.8), 1.25) * 195;
    const ridgeSharp = Math.abs(valueNoise(x * 0.006, z * 0.006) - 0.5) * 42;
    return Math.max(0, ((foothills + ridgeSharp * 0.5) * basinMask + peaks * ringMask) * corridorClear);
  }

  // Default: Green Valley
  const rolling = (fbm(x * 0.0042 + 12.7, z * 0.0042 + 4.3) - 0.35) * 38;
  const alpine = Math.pow(fbm(x * 0.0024 - 7.1, z * 0.0024 + 9.2), 1.45) * 145;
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
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityMode === 'high' ? 2 : 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);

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
sunLight.shadow.mapSize.set(qualityMode === 'high' ? 2048 : 1024, qualityMode === 'high' ? 2048 : 1024);
sunLight.shadow.camera.near = 40;
sunLight.shadow.camera.far = 700;
const shadowBound = 165;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);
scene.add(sunLight.target);

// Real-Time Planar Reflection RenderTarget for Ocean Island
let reflectionRT = new THREE.WebGLRenderTarget(
  qualityMode === 'high' ? 512 : 256,
  qualityMode === 'high' ? 512 : 256,
  {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  }
);
const reflectionCamera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.5, 1600);
const reflectionBiasMatrix = new THREE.Matrix4().set(
  0.5, 0.0, 0.0, 0.5,
  0.0, 0.5, 0.0, 0.5,
  0.0, 0.0, 0.5, 0.5,
  0.0, 0.0, 0.0, 1.0
);
const reflectionTextureMatrix = new THREE.Matrix4();

// Shared Wind Uniforms for Instanced Grass Sway Shader
const grassWindUniforms = {
  uTime: { value: 0 },
  uWindDir: { value: new THREE.Vector2(1, 0) },
};

// Post-Processing Pipeline: RenderPass -> Bloom -> God Rays & Anamorphic Flare -> OutputPass (ACESFilmic)
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22,
  0.55,
  0.86
);
composer.addPass(bloomPass);

const godRayPass = new ShaderPass(GodRayAnamorphicShader);
godRayPass.uniforms.uAspect.value = window.innerWidth / Math.max(1, window.innerHeight);
composer.addPass(godRayPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

function applyQualitySettings(rebuildWorld = false) {
  const isHigh = qualityMode === 'high';
  const dpr = Math.min(window.devicePixelRatio || 1, isHigh ? 2 : 1.35);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);

  const shadowRes = isHigh ? 2048 : 1024;
  if (sunLight.shadow.mapSize.x !== shadowRes) {
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }

  const reflRes = isHigh ? 512 : 256;
  if (reflectionRT.width !== reflRes) {
    reflectionRT.setSize(reflRes, reflRes);
  }

  bloomPass.enabled = true;
  bloomPass.strength = isHigh ? 0.22 : 0.14;
  godRayPass.uniforms.uRayIntensity.value = isHigh ? 0.28 : 0.16;
  godRayPass.uniforms.uFlareIntensity.value = isHigh ? 0.24 : 0.12;

  updateQualityButton();
  if (rebuildWorld && typeof buildMapWorld === 'function') {
    buildMapWorld(currentMapId);
  }
}

updateQualityButton();
if (btnQualityHud) {
  btnQualityHud.addEventListener('click', () => {
    qualityMode = qualityMode === 'high' ? 'balanced' : 'high';
    saveQualityMode(qualityMode);
    applyQualitySettings(true);
  });
}

// Soft cool rim light from opposite side for crisp low-poly separation
const fillLight = new THREE.DirectionalLight('#93c5fd', 0.42);
fillLight.position.set(-140, 80, -180);
scene.add(fillLight);

/* ============================================================
   Sky Dome, Sun Disc & Reusable World Container
   ============================================================ */
const worldGroup = new THREE.Group();
scene.add(worldGroup);

let skyMat = null;
let sunDiscMesh = null;
let sunHaloMesh = null;
let waterMesh = null;
let waterBaseY = null;
let targetPulseRing = null;
let windsocks = [];
let clouds = [];
let flareBulbs = [];

function buildSky() {
  const skyGeo = new THREE.SphereGeometry(1200, 32, 20);
  skyMat = new THREE.ShaderMaterial({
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

  sunDiscMesh = new THREE.Mesh(
    new THREE.CircleGeometry(42, 28),
    new THREE.MeshBasicMaterial({ color: '#fffbe6', fog: false })
  );
  scene.add(sunDiscMesh);

  sunHaloMesh = new THREE.Mesh(
    new THREE.CircleGeometry(90, 28),
    new THREE.MeshBasicMaterial({
      color: '#fff4c2',
      transparent: true,
      opacity: 0.25,
      fog: false,
      depthWrite: false,
    })
  );
  scene.add(sunHaloMesh);
}

buildSky();

function applySkyAndLighting(cfg) {
  scene.background = new THREE.Color(cfg.bg);
  scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear, cfg.fogFar);
  renderer.toneMappingExposure = cfg.exposure;

  skyMat.uniforms.topColor.value.set(cfg.sky.top);
  skyMat.uniforms.midColor.value.set(cfg.sky.mid);
  skyMat.uniforms.horizonColor.value.set(cfg.sky.horizon);
  skyMat.uniforms.groundColor.value.set(cfg.sky.ground);

  const [sx, sy, sz] = cfg.sun.pos;
  sunLight.position.set(sx, sy, sz);
  sunLight.color.set(cfg.sun.color);
  sunLight.intensity = cfg.sun.intensity;

  hemiLight.color.set(cfg.hemi.sky);
  hemiLight.groundColor.set(cfg.hemi.ground);
  hemiLight.intensity = cfg.hemi.intensity;

  fillLight.color.set(cfg.fill.color);
  fillLight.intensity = cfg.fill.intensity;

  const sunPos = new THREE.Vector3(sx, sy, sz).normalize().multiplyScalar(960);
  sunDiscMesh.position.copy(sunPos);
  sunDiscMesh.material.color.set(cfg.sun.disc);
  sunDiscMesh.lookAt(0, 0, 0);

  sunHaloMesh.position.copy(sunPos).multiplyScalar(0.99);
  sunHaloMesh.material.color.set(cfg.sun.halo);
  sunHaloMesh.material.opacity = cfg.sun.haloOp;
  sunHaloMesh.lookAt(0, 0, 0);
}

function disposeGroup(group) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  group.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        materials.add(m);
        if (m.map) textures.add(m.map);
        if (m.normalMap) textures.add(m.normalMap);
        if (m.roughnessMap) textures.add(m.roughnessMap);
        if (m.bumpMap) textures.add(m.bumpMap);
        if (m.emissiveMap) textures.add(m.emissiveMap);
      }
    }
  });

  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

/* ============================================================
   Multi-Map Procedural Terrain, Water, Props & Runway Engine
   ============================================================ */
function buildTerrain(cfg) {
  const size = 1520;
  const segs = qualityMode === 'high' ? 128 : 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist > 115 && dist < size * 0.48) {
      const jitter = 3.2 * smoothstep(115, 190, dist);
      x += (hash2(i * 1.13, 3.7) - 0.5) * jitter;
      z += (hash2(i * 2.41, 8.9) - 0.5) * jitter;
      pos.setX(i, x);
      pos.setZ(i, z);
    }
    pos.setY(i, getTerrainHeight(x, z, cfg.id));
    uv.setXY(i, x / 22, z / 22);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();

  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const colors = new Float32Array(p.count * 3);
  const temp = new THREE.Color();

  // Per-map vertex splatting palette (blended smoothly by height & slope)
  const vGrassA = new THREE.Color('#70b653'), vGrassB = new THREE.Color('#5ca046'), vDirt = new THREE.Color('#8e7351'), vRock = new THREE.Color('#7f8b91'), vSnow = new THREE.Color('#eef5fa');
  const dSandA = new THREE.Color('#e8b26a'), dSandB = new THREE.Color('#d99b52'), dMesa = new THREE.Color('#c27642'), dRock = new THREE.Color('#8d4f34');
  const sSnowA = new THREE.Color('#eef5fa'), sSnowB = new THREE.Color('#dce9f4'), sRock = new THREE.Color('#5c6c7d'), sIce = new THREE.Color('#c3d8e8');
  const iSandA = new THREE.Color('#f4d89a'), iSandB = new THREE.Color('#ebd08c'), iGrass = new THREE.Color('#66bf5e'), iBed = new THREE.Color('#1ca7a8');

  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const x = p.getX(i);
    const z = p.getZ(i);
    const ny = n.getY(i);
    const slope = 1.0 - Math.max(0, Math.min(1, ny));
    const macro = 0.5 + 0.5 * Math.sin(x * 0.024) * Math.cos(z * 0.024);

    if (cfg.id === 'desert') {
      temp.copy(dSandA).lerp(dSandB, macro);
      temp.lerp(dMesa, smoothstep(10, 56, y));
      temp.lerp(dRock, smoothstep(0.16, 0.42, slope) * smoothstep(12, 34, y));
    } else if (cfg.id === 'snow') {
      temp.copy(sSnowA).lerp(sSnowB, macro * 0.7);
      temp.lerp(sIce, smoothstep(12, 72, y) * 0.55);
      temp.lerp(sRock, smoothstep(0.18, 0.42, slope));
    } else if (cfg.id === 'island') {
      if (y < -0.1) {
        temp.copy(iSandB).lerp(iBed, smoothstep(-0.1, -2.6, y));
      } else {
        const dPad = Math.hypot(x / 68, z / 104);
        temp.copy(iSandA).lerp(iSandB, macro * 0.5);
        temp.lerp(iGrass, smoothstep(0.68, 0.88, dPad) * smoothstep(0.2, 1.8, y));
      }
    } else {
      temp.copy(vGrassA).lerp(vGrassB, macro);
      temp.lerp(vDirt, smoothstep(0.10, 0.28, slope) * 0.65);
      temp.lerp(vRock, smoothstep(0.22, 0.46, slope) * smoothstep(18, 62, y));
      if (y > 96) {
        temp.lerp(vSnow, smoothstep(96, 126, y) * smoothstep(0.45, 0.85, ny));
      }
    }

    colors[i * 3] = temp.r;
    colors[i * 3 + 1] = temp.g;
    colors[i * 3 + 2] = temp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const terrainPBR = createTerrainPBR(cfg.id, maxAnisotropy);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainPBR.map,
    normalMap: terrainPBR.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: terrainPBR.roughnessMap,
    roughness: cfg.id === 'snow' ? 0.78 : 0.94,
    metalness: 0.0,
    flatShading: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  worldGroup.add(mesh);

  // Subtle basin ground accent ring for approach speed perception
  if (cfg.id !== 'island') {
    const ringColor = cfg.id === 'desert' ? '#e5ab60' : cfg.id === 'snow' ? '#d4e6f2' : '#80c45e';
    const stripeGeo = new THREE.RingGeometry(48, 88, 48);
    stripeGeo.rotateX(-Math.PI / 2);
    const stripeMat = new THREE.MeshStandardMaterial({
      color: ringColor,
      roughness: 0.95,
      transparent: true,
      opacity: cfg.id === 'snow' ? 0.48 : 0.42,
    });
    const apronRing = new THREE.Mesh(stripeGeo, stripeMat);
    apronRing.position.y = 0.015;
    apronRing.receiveShadow = true;
    worldGroup.add(apronRing);
  }

  // Wave-spectrum Gerstner Ocean with Real-Time Planar Reflection for Ocean Island
  if (cfg.hasWater) {
    const wSegs = qualityMode === 'high' ? 140 : 88;
    const wGeo = new THREE.PlaneGeometry(2400, 2400, wSegs, wSegs);
    wGeo.rotateX(-Math.PI / 2);
    const wMat = createOceanMaterial(reflectionRT.texture);
    const [sx, sy, sz] = cfg.sun.pos;
    wMat.uniforms.uSunDir.value.set(sx, sy, sz).normalize();
    wMat.uniforms.uSunColor.value.set(cfg.sun.color);
    wMat.uniforms.uSkyHorizon.value.set(cfg.sky.horizon);
    wMat.uniforms.uFogColor.value.set(cfg.fogColor);
    wMat.uniforms.uFogNear.value = cfg.fogNear;
    wMat.uniforms.uFogFar.value = cfg.fogFar;
    wMat.uniforms.uUseReflection.value = 1.0;

    waterMesh = new THREE.Mesh(wGeo, wMat);
    waterMesh.position.y = WATER_LEVEL;
    waterBaseY = null;
    worldGroup.add(waterMesh);
  } else {
    waterMesh = null;
    waterBaseY = null;
  }
}

/* ============================================================
   Runway & Precision Target Bullseye with Bold Cross (X) (PBR)
   ============================================================ */
function buildRunwayAndTarget(cfg) {
  const apronGeo = new THREE.PlaneGeometry(RUNWAY_WIDTH + 6, RUNWAY_LENGTH + 6);
  apronGeo.rotateX(-Math.PI / 2);
  const apron = new THREE.Mesh(
    apronGeo,
    new THREE.MeshStandardMaterial({ color: cfg.apronColor, roughness: 0.96 })
  );
  apron.position.y = 0.02;
  apron.receiveShadow = true;
  worldGroup.add(apron);

  const rwyPBR = createRunwayPBR(cfg, maxAnisotropy);
  const rwyGeo = new THREE.PlaneGeometry(RUNWAY_WIDTH, RUNWAY_LENGTH);
  rwyGeo.rotateX(-Math.PI / 2);
  const runway = new THREE.Mesh(
    rwyGeo,
    new THREE.MeshStandardMaterial({
      map: rwyPBR.map,
      roughnessMap: rwyPBR.roughnessMap,
      bumpMap: rwyPBR.bumpMap,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.03,
    })
  );
  runway.position.y = 0.04;
  runway.receiveShadow = true;
  worldGroup.add(runway);

  const bullseyePBR = createBullseyePBR(cfg, maxAnisotropy);
  const padGeo = new THREE.CircleGeometry(46, 64);
  padGeo.rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(
    padGeo,
    new THREE.MeshStandardMaterial({
      map: bullseyePBR.map,
      roughnessMap: bullseyePBR.roughnessMap,
      roughness: 0.84,
      metalness: 0.02,
      transparent: true,
      alphaTest: 0.05,
    })
  );
  pad.position.set(TARGET_X, PAD_HEIGHT, TARGET_Z);
  pad.receiveShadow = true;
  worldGroup.add(pad);

  const pulseGeo = new THREE.RingGeometry(4.4, 5.4, 48);
  pulseGeo.rotateX(-Math.PI / 2);
  targetPulseRing = new THREE.Mesh(
    pulseGeo,
    new THREE.MeshBasicMaterial({ color: cfg.id === 'snow' ? '#fde047' : '#ffffff', transparent: true, opacity: 0.72, depthWrite: false })
  );
  targetPulseRing.position.set(TARGET_X, PAD_HEIGHT + 0.03, TARGET_Z);
  worldGroup.add(targetPulseRing);

  flareBulbs = [];
  if (cfg.id === 'desert') {
    // Sunset Desert: tire stacks + glowing orange runway flares!
    const tireGeo = new THREE.TorusGeometry(0.75, 0.34, 6, 10);
    tireGeo.rotateX(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: '#27272a', flatShading: true, roughness: 0.92 });
    const flareBodyMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', flatShading: true });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ffedd5' });
    const haloMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.65 });

    for (let z = -RUNWAY_LENGTH / 2 + 8; z <= RUNWAY_LENGTH / 2 - 8; z += 22) {
      if (Math.abs(z) < 42) continue;
      for (const side of [-1, 1]) {
        const px = side * (RUNWAY_WIDTH / 2 + 2.4);
        const t1 = new THREE.Mesh(tireGeo, tireMat);
        t1.position.set(px, 0.34, z);
        t1.castShadow = true;
        const t2 = new THREE.Mesh(tireGeo, tireMat);
        t2.position.set(px + side * 0.15, 0.94, z + 0.1);
        t2.castShadow = true;
        worldGroup.add(t1, t2);

        const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 6), flareBodyMat);
        flare.position.set(px - side * 0.9, 0.42, z);
        worldGroup.add(flare);

        const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), flameMat);
        flame.position.set(px - side * 0.9, 1.05, z);
        worldGroup.add(flame);

        const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), haloMat);
        glow.position.copy(flame.position);
        worldGroup.add(glow);
        flareBulbs.push(glow);
      }
    }
  } else {
    const coneGeo = new THREE.ConeGeometry(0.55, 1.35, 6);
    coneGeo.translate(0, 0.675, 0);
    const matA = new THREE.MeshStandardMaterial({ color: cfg.id === 'snow' ? '#dc2626' : cfg.id === 'island' ? '#0d9488' : '#f97316', flatShading: true, roughness: 0.7 });
    const matB = new THREE.MeshStandardMaterial({ color: '#f8fafc', flatShading: true, roughness: 0.7 });

    for (let z = -RUNWAY_LENGTH / 2 + 8; z <= RUNWAY_LENGTH / 2 - 8; z += 22) {
      if (Math.abs(z) < 42) continue;
      for (const side of [-1, 1]) {
        const cone = new THREE.Mesh(coneGeo, (Math.abs(z) + side) % 2 === 0 ? matA : matB);
        cone.position.set(side * (RUNWAY_WIDTH / 2 + 2.1), 0, z);
        cone.castShadow = true;
        worldGroup.add(cone);
      }
    }
  }

  // Approach light poles at the threshold end (+Z)
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.2, 6);
  poleGeo.translate(0, 1.1, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: cfg.id === 'snow' ? '#334155' : '#cbd5e1', flatShading: true });
  const bulbMat = new THREE.MeshBasicMaterial({ color: cfg.id === 'desert' ? '#fb923c' : cfg.id === 'snow' ? '#f87171' : '#fef08a' });
  const bulbGeo = new THREE.OctahedronGeometry(0.45, 0);
  for (const sx of [-15, 15]) {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(sx, 0, RUNWAY_LENGTH / 2 + 2);
    pole.castShadow = true;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.y = 2.4;
    pole.add(bulb);
    worldGroup.add(pole);
  }
}

function createWindsock(x, z, cfg) {
  const group = new THREE.Group();
  const baseY = Math.max(0, getTerrainHeight(x, z, cfg.id));
  group.position.set(x, baseY, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.19, 9.5, 6),
    new THREE.MeshStandardMaterial({ color: cfg.id === 'snow' ? '#334155' : '#e2e8f0', roughness: 0.6, flatShading: true })
  );
  pole.position.y = 4.75;
  pole.castShadow = true;
  group.add(pole);

  const pivot = new THREE.Group();
  pivot.position.y = 9.35;
  group.add(pivot);

  const segments = [];
  const segCount = 5;
  const matA = new THREE.MeshStandardMaterial({ color: cfg.id === 'snow' ? '#dc2626' : '#f97316', roughness: 0.72, flatShading: true, side: THREE.DoubleSide });
  const matB = new THREE.MeshStandardMaterial({ color: '#fffdf7', roughness: 0.72, flatShading: true, side: THREE.DoubleSide });

  let parent = pivot;
  for (let i = 0; i < segCount; i++) {
    const r0 = lerp(0.85, 0.36, i / segCount);
    const r1 = lerp(0.85, 0.36, (i + 1) / segCount);
    const segLen = 1.05;
    const segGeo = new THREE.CylinderGeometry(r1, r0, segLen, 8, 1, true);
    segGeo.rotateX(Math.PI / 2);
    segGeo.translate(0, 0, segLen / 2);

    const segPivot = new THREE.Group();
    if (i > 0) segPivot.position.set(0, 0, segLen * 0.96);
    else segPivot.position.set(0, 0, 0.35);

    const mesh = new THREE.Mesh(segGeo, i % 2 === 0 ? matA : matB);
    mesh.castShadow = true;
    segPivot.add(mesh);
    parent.add(segPivot);
    segments.push(segPivot);
    parent = segPivot;
  }

  worldGroup.add(group);
  windsocks.push({ pivot, segments, phase: Math.random() * Math.PI * 2 });
}

/* ============================================================
   Map-Specific Low-Poly Props (Trees, Cacti, Rocks, Palms, Huts)
   ============================================================ */
function scatterSafeCoords(count, maxAttempts, minR, maxR, mapId, maxElev) {
  const pts = [];
  let attempts = 0;
  while (pts.length < count && attempts < maxAttempts) {
    attempts++;
    const angle = hash2(attempts * 1.9 + 0.7, 2.3) * Math.PI * 2;
    const radius = minR + Math.pow(hash2(attempts * 3.1, 7.1), 0.78) * (maxR - minR);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    if (Math.abs(x) < 44 && Math.abs(z) < 118) continue;
    if (Math.abs(x) < 82 && z < -80 && z > -205) continue;
    if (x > 46 && x < 84 && z > -24 && z < 34) continue;
    if (Math.abs(x) < 28 && z > 80 && z < 260) continue;

    const y = getTerrainHeight(x, z, mapId);
    if (mapId === 'island' && y < 0.0) continue;
    if (y > maxElev) continue;

    pts.push({
      x,
      y,
      z,
      scale: 0.72 + hash2(attempts * 4.7, 1.3) * 1.08,
      rotY: hash2(attempts * 5.3, 9.7) * Math.PI * 2,
      idx: attempts,
    });
  }
  return pts;
}

function buildMergedGeo(parts) {
  const normalized = parts.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    if (!ni.attributes.normal) ni.computeVertexNormals();
    if (!ni.attributes.uv) {
      const count = ni.attributes.position.count;
      ni.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return ni;
  });
  const merged = mergeGeometries(normalized, false);
  parts.forEach((g) => g.dispose());
  normalized.forEach((g) => g.dispose());
  return merged;
}

function buildScenery(cfg) {
  const dummy = new THREE.Object3D();
  const propPBR = createPropPBR(maxAnisotropy);
  const isHigh = qualityMode === 'high';

  if (cfg.id === 'valley' || cfg.id === 'snow') {
    // Procedural branching trunk geometry (main trunk + 2 angled limbs)
    const trunkMain = new THREE.CylinderGeometry(0.32, 0.68, 5.2, 7);
    trunkMain.translate(0, 2.6, 0);
    const branchA = new THREE.CylinderGeometry(0.12, 0.24, 2.2, 5);
    branchA.rotateZ(0.68);
    branchA.translate(0.75, 3.4, 0.15);
    const branchB = new THREE.CylinderGeometry(0.11, 0.22, 2.0, 5);
    branchB.rotateZ(-0.62);
    branchB.rotateY(1.1);
    branchB.translate(-0.65, 2.8, -0.2);
    const trunkGeo = buildMergedGeo([trunkMain, branchA, branchB]);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: cfg.id === 'snow' ? '#7a6352' : '#8d6c50',
      map: propPBR.bark.map,
      normalMap: propPBR.bark.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.94,
    });

    // Multi-tiered irregular pine/spruce bough geometry
    const boughParts = [];
    const tiers = [
      { r: 3.35, h: 3.8, y: 4.3, rx: 0.04, rz: -0.03 },
      { r: 2.75, h: 3.5, y: 6.4, rx: -0.03, rz: 0.04 },
      { r: 2.1, h: 3.2, y: 8.4, rx: 0.03, rz: 0.02 },
      { r: 1.35, h: 2.6, y: 10.2, rx: -0.02, rz: -0.03 },
    ];
    tiers.forEach((t, idx) => {
      const tier = new THREE.ConeGeometry(t.r, t.h, 7);
      tier.rotateY(idx * 0.48);
      tier.rotateX(t.rx);
      tier.rotateZ(t.rz);
      tier.translate(0, t.y, 0);
      boughParts.push(tier);
    });
    const crownGeo = buildMergedGeo(boughParts);
    const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86, metalness: 0.02 });

    const treeCount = isHigh ? 230 : 140;
    const pts = scatterSafeCoords(treeCount, 1500, 76, 425, cfg.id, cfg.id === 'snow' ? 68 : 60);
    const palette = cfg.id === 'snow'
      ? [new THREE.Color('#1c4d47'), new THREE.Color('#255c54'), new THREE.Color('#2f6b60')]
      : [new THREE.Color('#297843'), new THREE.Color('#358c4f'), new THREE.Color('#459c57'), new THREE.Color('#57ab57')];

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pts.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, pts.length);
    let snowCaps = null;
    if (cfg.id === 'snow') {
      const capParts = [];
      for (const t of [tiers[1], tiers[2], tiers[3]]) {
        const cap = new THREE.ConeGeometry(t.r * 0.82, t.h * 0.52, 7);
        cap.rotateX(t.rx);
        cap.rotateZ(t.rz);
        cap.translate(0, t.y + t.h * 0.28, 0);
        capParts.push(cap);
      }
      const capGeo = buildMergedGeo(capParts);
      snowCaps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ color: '#f1f6fa', roughness: 0.72 }), pts.length);
    }

    pts.forEach((t, i) => {
      dummy.position.set(t.x, t.y - 0.15, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      crowns.setColorAt(i, palette[t.idx % palette.length]);
      if (snowCaps) snowCaps.setMatrixAt(i, dummy.matrix);
    });
    trunks.castShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    worldGroup.add(trunks, crowns);
    if (snowCaps) {
      snowCaps.castShadow = true;
      snowCaps.receiveShadow = true;
      worldGroup.add(snowCaps);
    }

    // Dense instanced grass blade tufts with vertex-shader wind sway on Green Valley
    if (cfg.id === 'valley') {
      const grassCount = isHigh ? 4200 : 1600;
      const bladeParts = [];
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.PlaneGeometry(0.28, 1.05, 1, 3);
        blade.translate(0, 0.525, 0);
        // Taper top vertices inward
        const bp = blade.attributes.position;
        for (let vi = 0; vi < bp.count; vi++) {
          const yNorm = bp.getY(vi) / 1.05;
          bp.setX(vi, bp.getX(vi) * (1.0 - yNorm * 0.75));
          bp.setZ(vi, bp.getZ(vi) + yNorm * yNorm * 0.18);
        }
        blade.rotateY((b * Math.PI) / 3);
        blade.computeVertexNormals();
        bladeParts.push(blade);
      }
      const tuftGeo = buildMergedGeo(bladeParts);
      const grassMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      applyGrassWindSway(grassMat, grassWindUniforms);

      const gPts = scatterSafeCoords(grassCount, grassCount * 3, 48, 305, 'valley', 18);
      const grassMesh = new THREE.InstancedMesh(tuftGeo, grassMat, gPts.length);
      const gPal = [new THREE.Color('#64ae4c'), new THREE.Color('#74bd56'), new THREE.Color('#549c42'), new THREE.Color('#84c85d')];
      gPts.forEach((p, i) => {
        dummy.position.set(p.x, p.y - 0.05, p.z);
        dummy.rotation.set(0, p.rotY, 0);
        const s = 0.75 + hash2(i * 1.7, 9.3) * 0.9;
        dummy.scale.set(s, s * (0.8 + hash2(i, 2.2) * 0.55), s);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(i, dummy.matrix);
        grassMesh.setColorAt(i, gPal[i % gPal.length]);
      });
      grassMesh.receiveShadow = true;
      worldGroup.add(grassMesh);
    }

    // Clubhouse / alpine lodge
    const house = new THREE.Group();
    house.position.set(62, getTerrainHeight(62, 6, cfg.id), 6);
    house.rotation.y = -0.2;
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(11, 5.2, 8),
      new THREE.MeshStandardMaterial({
        color: cfg.id === 'snow' ? '#8c6244' : '#f8fafc',
        map: cfg.id === 'snow' ? propPBR.bark.map : null,
        normalMap: cfg.id === 'snow' ? propPBR.bark.normalMap : null,
        roughness: 0.85,
      })
    );
    walls.position.y = 2.6;
    walls.castShadow = true;
    walls.receiveShadow = true;
    house.add(walls);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(8.8, 3.8, 4),
      new THREE.MeshStandardMaterial({ color: cfg.id === 'snow' ? '#eef5fa' : '#ea580c', roughness: 0.76 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.1;
    roof.castShadow = true;
    house.add(roof);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 2.8, 0.25),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 })
    );
    door.position.set(-1.5, 1.4, -4.05);
    house.add(door);

    const win = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.6, 0.25),
      new THREE.MeshPhysicalMaterial({ color: cfg.id === 'snow' ? '#fde68a' : '#38bdf8', roughness: 0.12, clearcoat: 1.0 })
    );
    win.position.set(2.2, 2.8, -4.05);
    house.add(win);
    worldGroup.add(house);

    // Parked utility van
    const van = new THREE.Group();
    van.position.set(57, 0, -14);
    van.rotation.y = 0.65;
    const vanBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 2.1, 4.8),
      new THREE.MeshPhysicalMaterial({ color: cfg.id === 'snow' ? '#ef4444' : '#facc15', roughness: 0.35, clearcoat: 0.6 })
    );
    vanBody.position.y = 1.45;
    vanBody.castShadow = true;
    van.add(vanBody);
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 });
    for (const [wx, wz] of [[-1.12, -1.4], [1.12, -1.4], [-1.12, 1.4], [1.12, 1.4]]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.45, wz);
      van.add(w);
    }
    worldGroup.add(van);
  } else if (cfg.id === 'desert') {
    // Instanced procedural saguaro cacti (stem + 2 arms merged into 1 draw call)
    const stem = new THREE.CylinderGeometry(0.52, 0.66, 6.2, 8);
    stem.translate(0, 3.1, 0);
    const armL = new THREE.CylinderGeometry(0.34, 0.42, 2.3, 7);
    armL.rotateZ(0.65);
    armL.translate(-0.95, 3.6, 0);
    const armR = new THREE.CylinderGeometry(0.34, 0.42, 2.3, 7);
    armR.rotateZ(-0.65);
    armR.translate(0.95, 2.9, 0);
    const cactusGeo = buildMergedGeo([stem, armL, armR]);
    const cactusMat = new THREE.MeshStandardMaterial({
      color: '#4f7d48',
      roughness: 0.86,
      normalMap: propPBR.bark.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
    });

    const cactiPts = scatterSafeCoords(isHigh ? 110 : 75, 1000, 74, 385, 'desert', 42);
    const cactiMesh = new THREE.InstancedMesh(cactusGeo, cactusMat, cactiPts.length);
    cactiPts.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.15, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(p.scale * 0.95);
      dummy.updateMatrix();
      cactiMesh.setMatrixAt(i, dummy.matrix);
    });
    cactiMesh.castShadow = true;
    cactiMesh.receiveShadow = true;
    worldGroup.add(cactiMesh);

    // Desert dry scrub bushes with wind sway
    const scrubParts = [];
    for (let b = 0; b < 5; b++) {
      const twig = new THREE.ConeGeometry(0.35, 1.5, 5);
      twig.translate(0, 0.75, 0);
      twig.rotateZ((b - 2) * 0.28);
      twig.rotateY(b * 1.25);
      scrubParts.push(twig);
    }
    const scrubGeo = buildMergedGeo(scrubParts);
    const scrubMat = new THREE.MeshStandardMaterial({ color: '#9c8b58', roughness: 0.92 });
    applyGrassWindSway(scrubMat, grassWindUniforms);
    const scrubPts = scatterSafeCoords(isHigh ? 480 : 220, 1400, 56, 320, 'desert', 24);
    const scrubMesh = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubPts.length);
    scrubPts.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.08, p.z);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.setScalar(0.6 + hash2(i, 3.3) * 0.7);
      dummy.updateMatrix();
      scrubMesh.setMatrixAt(i, dummy.matrix);
    });
    scrubMesh.castShadow = true;
    worldGroup.add(scrubMesh);

    // Instanced sandstone rocks & low boulders with procedural rock PBR
    const rockPts = scatterSafeCoords(isHigh ? 95 : 65, 800, 68, 405, 'desert', 55);
    const rockGeo = new THREE.DodecahedronGeometry(3.2, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: propPBR.rock.map,
      normalMap: propPBR.rock.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.92,
    });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPts.length);
    const rockPal = [new THREE.Color('#c97d4f'), new THREE.Color('#d88f5b'), new THREE.Color('#ad643e')];
    rockPts.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 0.6 * p.scale, p.z);
      dummy.rotation.set(hash2(i, 1) * 2, p.rotY, hash2(i, 2) * 1.4);
      dummy.scale.set(p.scale * 1.45, p.scale * 0.68, p.scale * 1.25);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      rocks.setColorAt(i, rockPal[i % rockPal.length]);
    });
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    worldGroup.add(rocks);
  } else if (cfg.id === 'island') {
    // Tropical sandy island: instanced curved palm trees with bark PBR + lush 6-frond crowns
    const seg1 = new THREE.CylinderGeometry(0.42, 0.62, 4.8, 7);
    seg1.rotateX(0.16);
    seg1.translate(0, 2.3, 0.35);
    const seg2 = new THREE.CylinderGeometry(0.28, 0.42, 4.8, 7);
    seg2.rotateX(0.32);
    seg2.translate(0, 6.4, 1.35);
    const palmTrunkGeo = buildMergedGeo([seg1, seg2]);
    const palmMatTrunk = new THREE.MeshStandardMaterial({
      color: '#b8895e',
      map: propPBR.bark.map,
      normalMap: propPBR.bark.normalMap,
      roughness: 0.92,
    });

    const frondParts = [];
    for (let f = 0; f < 6; f++) {
      const leaf = new THREE.PlaneGeometry(1.4, 5.4, 2, 4);
      leaf.translate(0, 2.7, 0);
      const lp = leaf.attributes.position;
      for (let vi = 0; vi < lp.count; vi++) {
        const t = lp.getY(vi) / 5.4;
        lp.setX(vi, lp.getX(vi) * Math.sin(t * Math.PI) * 1.05);
        lp.setZ(vi, -t * t * 1.45);
      }
      leaf.rotateX(Math.PI / 2 - 0.12);
      leaf.rotateY((f / 6) * Math.PI * 2);
      leaf.translate(0, 8.6, 2.0);
      leaf.computeVertexNormals();
      frondParts.push(leaf);
    }
    const palmCrownGeo = buildMergedGeo(frondParts);
    const palmMatLeaf = new THREE.MeshStandardMaterial({ color: '#33b361', roughness: 0.68, side: THREE.DoubleSide });

    const palmCoords = [];
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2 + (hash2(i, 3.1) - 0.5) * 0.18;
      const rx = 52 + hash2(i, 8.2) * 14;
      const rz = 78 + hash2(i, 4.9) * 18;
      const px = Math.cos(ang) * rx;
      const pz = Math.sin(ang) * rz;
      if (Math.abs(px) < 28 && pz > 60) continue;
      if (Math.abs(px) < 50 && pz < -65) continue;
      const py = getTerrainHeight(px, pz, 'island');
      if (py < -0.1) continue;
      palmCoords.push({ px, py, pz, s: 0.85 + hash2(i, 1.7) * 0.48, rot: ang + Math.PI });
    }

    const palmTrunks = new THREE.InstancedMesh(palmTrunkGeo, palmMatTrunk, palmCoords.length);
    const palmCrowns = new THREE.InstancedMesh(palmCrownGeo, palmMatLeaf, palmCoords.length);
    palmCoords.forEach((p, i) => {
      dummy.position.set(p.px, p.py - 0.1, p.pz);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      palmTrunks.setMatrixAt(i, dummy.matrix);
      palmCrowns.setMatrixAt(i, dummy.matrix);
    });
    palmTrunks.castShadow = true;
    palmCrowns.castShadow = true;
    palmCrowns.receiveShadow = true;
    worldGroup.add(palmTrunks, palmCrowns);

    // Small tropical wooden dock extending into the turquoise lagoon
    const pierMat = new THREE.MeshStandardMaterial({
      color: '#b48a64',
      map: propPBR.bark.map,
      normalMap: propPBR.bark.normalMap,
      roughness: 0.9,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.45, 22), pierMat);
    deck.position.set(66, 0.35, -18);
    deck.rotation.y = Math.PI / 2;
    deck.castShadow = true;
    deck.receiveShadow = true;
    worldGroup.add(deck);
    for (const dx of [-8, 0, 8]) {
      for (const dz of [-2, 2]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 3.6, 6), pierMat);
        piling.position.set(66 + dx, -1.2, -18 + dz);
        worldGroup.add(piling);
      }
    }
  }
}

/* ============================================================
   Hillside / Lagoon Promo Billboard (Yellow Banner)
   ============================================================ */
function createPromoBannerTexture() {
  const w = 2048;
  const h = 640;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f7d626';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1, 'rgba(180, 130, 0, 0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#3b3212';
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 202px "Arial Narrow", Impact, system-ui, -apple-system, sans-serif';
  ctx.fillText(PROMO_BANNER.line1.toUpperCase(), w / 2, h * 0.35, w - 120);

  ctx.strokeStyle = 'rgba(17, 17, 17, 0.25)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, h * 0.56);
  ctx.lineTo(w * 0.78, h * 0.56);
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.font = '900 112px system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
  ctx.fillText(PROMO_BANNER.line2, w / 2, h * 0.74, w - 140);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

function buildPromoBanner(cfg) {
  const bx = 0;
  const bz = -138;
  const baseY = cfg.id === 'island' ? 0 : getTerrainHeight(bx, bz, cfg.id);

  const bannerW = 112;
  const bannerH = 35;
  const boardCenterY = baseY + 21.5;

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

  const postMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72, flatShading: true });
  const postH = cfg.id === 'island' ? boardCenterY + 14 : boardCenterY + 8;
  const postGeo = new THREE.BoxGeometry(2.1, postH, 2.1);
  for (const px of [-40, 0, 40]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(px, cfg.id === 'island' ? (boardCenterY - 8) / 2 : (boardCenterY - 2) / 2, -1.4);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  }

  worldGroup.add(group);
}

function buildClouds(cfg) {
  clouds = [];
  const puffTex = createCloudPuffTexture();
  const sunTint = new THREE.Color(cfg.cloudColor).lerp(new THREE.Color(cfg.sun.disc), 0.35);
  const shadeTint = new THREE.Color(cfg.cloudColor).lerp(new THREE.Color(cfg.hemi.ground), 0.28);

  const bankCount = qualityMode === 'high' ? 22 : 14;
  for (let i = 0; i < bankCount; i++) {
    const g = new THREE.Group();
    const puffs = qualityMode === 'high' ? 7 + (i % 4) : 5 + (i % 3);

    for (let j = 0; j < puffs; j++) {
      const isTop = j % 2 === 0;
      const mat = new THREE.SpriteMaterial({
        map: puffTex,
        color: isTop ? sunTint : shadeTint,
        transparent: true,
        opacity: Math.min(0.86, cfg.cloudOp * (isTop ? 0.92 : 0.72)),
        depthWrite: false,
      });
      const puff = new THREE.Sprite(mat);
      const r = (18 + hash2(i * 5 + j, 3.1) * 22);
      puff.scale.set(r * 1.45, r * 0.78, 1);
      puff.position.set(
        (j - (puffs - 1) / 2) * 11 + (hash2(j, i * 2) - 0.5) * 10,
        (isTop ? 3.5 : -2.5) + (hash2(i, j * 7) - 0.5) * 4.0,
        (hash2(j, i * 3) - 0.5) * 16
      );
      g.add(puff);
    }

    // Place cloud banks across the glide corridor (y = 85..175m) so the player flies near/above them
    const cx = (hash2(i * 2.1, 4.4) - 0.5) * 920;
    const cy = 86 + hash2(i * 6.3, 1.7) * 88;
    const cz = (hash2(i * 8.9, 5.2) - 0.5) * 920;
    g.position.set(cx, cy, cz);
    worldGroup.add(g);
    clouds.push({ group: g, speedScale: 0.75 + (i % 5) * 0.14 });
  }
}

function buildMapWorld(mapId) {
  const safeId = VALID_MAP_IDS.has(mapId) ? mapId : 'valley';
  currentMapId = safeId;
  currentMap = MAPS[safeId];
  saveSelectedMap(safeId);

  disposeGroup(worldGroup);
  windsocks = [];
  clouds = [];
  flareBulbs = [];
  targetPulseRing = null;
  waterMesh = null;
  waterBaseY = null;

  applySkyAndLighting(currentMap);
  buildTerrain(currentMap);
  buildRunwayAndTarget(currentMap);
  createWindsock(-32, 46, currentMap);
  createWindsock(32, -46, currentMap);
  buildScenery(currentMap);
  buildPromoBanner(currentMap);
  buildClouds(currentMap);

  // Sync active UI buttons across boarding pass & quick map picker
  mapPills.forEach((btn) => {
    const active = btn.dataset.map === safeId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  mapCards.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.map === safeId);
  });
}

buildMapWorld(currentMapId);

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

  const coralPBR = createRipstopNylonPBR('#f97316', maxAnisotropy);
  const ivoryPBR = createRipstopNylonPBR('#fffdf5', maxAnisotropy);
  const tealPBR = createRipstopNylonPBR('#0f766e', maxAnisotropy);

  const makeCanopyMat = (pbr) => new THREE.MeshPhysicalMaterial({
    map: pbr.map,
    roughnessMap: pbr.roughnessMap,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#fff7ed'),
    transmission: 0.14,
    thickness: 0.22,
    side: THREE.DoubleSide,
  });

  const matCoral = makeCanopyMat(coralPBR);
  const matIvory = makeCanopyMat(ivoryPBR);
  const matTeal = makeCanopyMat(tealPBR);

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

    const uvs = new Float32Array([
      // Front upper
      0, 0,  1, 0,  1, 0.5,
      0, 0,  1, 0.5,  0, 0.5,
      // Rear upper
      0, 0.5,  1, 0.5,  1, 1,
      0, 0.5,  1, 1,  0, 1,
      // Lower surface
      0, 0,  1, 1,  1, 0,
      0, 0,  0, 1,  1, 1,
    ]);

    const cellGeo = new THREE.BufferGeometry();
    cellGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    cellGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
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

  const pilotPBR = createPilotPBR(maxAnisotropy);
  const jacketMat = new THREE.MeshStandardMaterial({
    color: '#283548',
    map: pilotPBR.suit.map,
    roughnessMap: pilotPBR.suit.roughnessMap,
    normalMap: pilotPBR.suit.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.78,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#f97316',
    map: pilotPBR.strap.map,
    normalMap: pilotPBR.strap.normalMap,
    roughness: 0.62,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: '#0ea5e9',
    map: pilotPBR.strap.map,
    normalMap: pilotPBR.strap.normalMap,
    roughness: 0.65,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f1c27d', roughness: 0.74 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: '#1e1b18',
    map: pilotPBR.leather.map,
    normalMap: pilotPBR.leather.normalMap,
    roughness: 0.55,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: '#0b1322',
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: '#3b4a5e',
    map: pilotPBR.suit.map,
    roughnessMap: pilotPBR.suit.roughnessMap,
    normalMap: pilotPBR.suit.normalMap,
    roughness: 0.82,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#241e19',
    map: pilotPBR.leather.map,
    normalMap: pilotPBR.leather.normalMap,
    roughness: 0.52,
  });

  // Ergonomic Rounded-Extrude helper for sculpted rig & torso
  const makeRoundedShape = (w, h, rTop, rBot) => {
    const hw = w / 2;
    const hh = h / 2;
    const s = new THREE.Shape();
    s.moveTo(-hw + rBot, -hh);
    s.lineTo(hw - rBot, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + rBot);
    s.lineTo(hw * 0.92, hh - rTop);
    s.quadraticCurveTo(hw * 0.92, hh, hw * 0.92 - rTop, hh);
    s.lineTo(-hw * 0.92 + rTop, hh);
    s.quadraticCurveTo(-hw * 0.92, hh, -hw * 0.92, hh - rTop);
    s.lineTo(-hw, -hh + rBot);
    s.quadraticCurveTo(-hw, -hh, -hw + rBot, -hh);
    return s;
  };

  const rigPBR = createRigCorduraPBR(maxAnisotropy);
  const rigMainMat = new THREE.MeshStandardMaterial({
    map: rigPBR.main.map,
    roughnessMap: rigPBR.main.roughnessMap,
    bumpMap: rigPBR.main.bumpMap,
    bumpScale: 0.018,
    roughness: 0.86,
    metalness: 0.04,
  });
  const rigFlapMat = new THREE.MeshStandardMaterial({
    map: rigPBR.flap.map,
    roughnessMap: rigPBR.flap.roughnessMap,
    bumpMap: rigPBR.flap.bumpMap,
    bumpScale: 0.018,
    roughness: 0.84,
    metalness: 0.05,
  });
  const webbingMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    map: pilotPBR.strap.map,
    normalMap: pilotPBR.strap.normalMap,
    roughness: 0.88,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    metalness: 0.88,
    roughness: 0.24,
  });
  const reservePullMat = new THREE.MeshStandardMaterial({
    color: '#f97316',
    roughness: 0.45,
    metalness: 0.08,
  });

  // 1. Contoured Main Parachute Rig Container (tilted slightly to hug torso)
  const rigGroup = new THREE.Group();
  rigGroup.position.set(0, 0.16, 0.16);
  rigGroup.rotation.x = 0.20;
  pilotGroup.add(rigGroup);

  const mainPackGeo = new THREE.ExtrudeGeometry(makeRoundedShape(0.48, 0.62, 0.11, 0.12), {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 8,
  });
  mainPackGeo.center();
  const mainPack = new THREE.Mesh(mainPackGeo, rigMainMat);
  mainPack.castShadow = true;
  rigGroup.add(mainPack);

  // 2. Raised Upper Reserve Flap (navy/cobalt Cordura accent)
  const reserveFlapGeo = new THREE.ExtrudeGeometry(makeRoundedShape(0.38, 0.27, 0.09, 0.06), {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 8,
  });
  reserveFlapGeo.center();
  const reserveFlap = new THREE.Mesh(reserveFlapGeo, rigFlapMat);
  reserveFlap.position.set(0, 0.15, 0.11);
  reserveFlap.castShadow = true;
  rigGroup.add(reserveFlap);

  // 3. Lower Main Flap + Side Gussets
  const lowerFlapGeo = new THREE.ExtrudeGeometry(makeRoundedShape(0.40, 0.24, 0.05, 0.10), {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.028,
    bevelSegments: 4,
    curveSegments: 8,
  });
  lowerFlapGeo.center();
  const lowerFlap = new THREE.Mesh(lowerFlapGeo, rigFlapMat);
  lowerFlap.position.set(0, -0.14, 0.10);
  rigGroup.add(lowerFlap);

  for (const side of [-1, 1]) {
    const gussetGeo = new THREE.CapsuleGeometry(0.065, 0.44, 4, 8);
    const gusset = new THREE.Mesh(gussetGeo, rigMainMat);
    gusset.position.set(side * 0.24, -0.02, 0.02);
    gusset.rotation.z = side * 0.05;
    rigGroup.add(gusset);
  }

  // 4. Curved Pilot-Chute Pouch at Bottom + Orange BOC Handle
  const bocPouch = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), rigFlapMat);
  bocPouch.rotation.z = Math.PI / 2;
  bocPouch.position.set(0, -0.32, 0.08);
  rigGroup.add(bocPouch);

  const bocHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.09, 4, 6), reservePullMat);
  bocHandle.rotation.z = Math.PI / 2;
  bocHandle.position.set(0.14, -0.32, 0.14);
  rigGroup.add(bocHandle);

  // 5. Curved Webbing Harness Straps over Shoulders + Aluminum Hardware + Reserve D-Ring
  for (const side of [-1, 1]) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.16, 0.24, 0.16),
      new THREE.Vector3(side * 0.19, 0.44, 0.02),
      new THREE.Vector3(side * 0.20, 0.34, -0.22),
      new THREE.Vector3(side * 0.18, 0.02, -0.26),
      new THREE.Vector3(side * 0.20, -0.22, -0.14),
    ]);
    const strapGeo = new THREE.TubeGeometry(strapCurve, 16, 0.032, 6, false);
    const strap = new THREE.Mesh(strapGeo, webbingMat);
    strap.castShadow = true;
    pilotGroup.add(strap);

    // Aluminum 3-ring / chest buckle hardware
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 12), metalMat);
    ring.position.set(side * 0.20, 0.36, -0.18);
    ring.rotation.x = Math.PI / 2.4;
    pilotGroup.add(ring);
  }

  // Chest strap + buckle
  const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.03), webbingMat);
  chestStrap.position.set(0, 0.24, -0.25);
  pilotGroup.add(chestStrap);

  const chestBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.04), metalMat);
  chestBuckle.position.set(0, 0.24, -0.255);
  pilotGroup.add(chestBuckle);

  // Orange Reserve Ripcord Handle on right chest strap
  const ripcord = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 6, 12), reservePullMat);
  ripcord.position.set(0.19, 0.18, -0.26);
  ripcord.rotation.y = 0.25;
  pilotGroup.add(ripcord);

  // Sculpted wider athletic torso & beveled shoulders blending smoothly into the rig
  const torsoGeo = new THREE.ExtrudeGeometry(makeRoundedShape(0.50, 0.58, 0.12, 0.08), {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 8,
  });
  torsoGeo.center();
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.position.set(0, 0.22, -0.06);
  torso.rotation.x = 0.22;
  torso.castShadow = true;
  pilotGroup.add(torso);

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.48, 6, 10), jacketMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 0.46, -0.10);
  shoulders.castShadow = true;
  pilotGroup.add(shoulders);

  // Bright jacket chest/back accent stripe
  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.36), stripeMat);
  chestStripe.position.set(0, 0.28, -0.06);
  chestStripe.rotation.x = 0.22;
  pilotGroup.add(chestStripe);

  // Neck + sculpted helmet + dark visor
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 8), skinMat);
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

  // Articulated rounded arms reaching up to brake toggles!
  const armPivots = { left: null, right: null };
  for (const side of [-1, 1]) {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.35, 0.46, -0.09);
    pilotGroup.add(armPivot);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 4, 8), jacketMat);
    upperArm.position.set(side * 0.05, 0.15, -0.04);
    upperArm.rotation.z = -side * 0.24;
    upperArm.rotation.x = -0.24;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 4, 8), stripeMat);
    forearm.position.set(side * 0.09, 0.42, -0.10);
    forearm.rotation.z = side * 0.08;
    forearm.rotation.x = 0.08;
    forearm.castShadow = true;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), gloveMat);
    hand.position.set(side * 0.08, 0.60, -0.09);
    armPivot.add(hand);

    if (side === -1) armPivots.left = armPivot;
    else armPivots.right = armPivot;
  }

  // Hips + articulated sculpted legs (thighs + lower legs + boots)
  const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.26, 4, 8), pantsMat);
  hips.rotation.z = Math.PI / 2;
  hips.position.set(0, -0.10, -0.06);
  pilotGroup.add(hips);

  const legsPivot = new THREE.Group();
  legsPivot.position.set(0, -0.14, -0.12);
  pilotGroup.add(legsPivot);

  for (const side of [-1, 1]) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.16, 0, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 0.26, 4, 8), pantsMat);
    thigh.position.set(0, -0.19, -0.03);
    thigh.rotation.x = 0.16;
    thigh.castShadow = true;
    legGroup.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 4, 8), pantsMat);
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

function spawnLandingBurst(x, y, z, intensity, isWater = false) {
  landingRing.visible = true;
  landingRing.position.set(x, y + 0.14, z);
  landingRing.scale.set(0.5, 0.5, 0.5);
  landingRing.material.color.set(isWater ? '#e0faff' : '#ffffff');
  landingRing.material.opacity = 0.9;

  const count = Math.round((isWater ? 18 : 10) + intensity * 16);
  const puffGeo = new THREE.DodecahedronGeometry((isWater ? 0.42 : 0.35) + intensity * 0.25, 0);
  const puffMat = new THREE.MeshStandardMaterial({
    color: isWater ? '#bdf6ff' : currentMapId === 'desert' ? '#e7b97d' : '#e5e7eb',
    roughness: isWater ? 0.4 : 1,
    flatShading: true,
    transparent: true,
    opacity: isWater ? 0.9 : 0.8,
  });

  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(puffGeo, puffMat.clone());
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
    const spd = (1.8 + Math.random() * 4.2) * (0.65 + intensity * 0.95);
    mesh.position.set(x, y + 0.35, z);
    dustGroup.add(mesh);
    dustParticles.push({
      mesh,
      vx: Math.cos(ang) * spd,
      vy: (isWater ? 3.2 : 1.4) + Math.random() * (isWater ? 5.2 : 3.2) * (0.5 + intensity * 0.7),
      vz: Math.sin(ang) * spd,
      life: 0,
      maxLife: (isWater ? 0.85 : 0.7) + Math.random() * 0.65,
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
  baseWindX: 2.0,
  baseWindZ: 0.0,
  windX: 2.0,
  windZ: 0.0,
  windSpeed: 2.0,
  windAngle: 0,
  flareEnergy: 0, // tracks temporary dynamic flare float
  flareTime: 0,
  diveTime: 0,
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
  const w = currentMap.wind;
  const side = Math.random() < 0.5 ? -1 : 1;
  const cross = side * (w.crossMin + Math.random() * (w.crossMax - w.crossMin));
  const headTail = (Math.random() - 0.5) * 2 * w.headRange;
  state.baseWindX = cross;
  state.baseWindZ = headTail;
  state.windX = cross;
  state.windZ = headTail;
  state.windSpeed = Math.hypot(cross, headTail);
  state.windAngle = Math.atan2(cross, -headTail);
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
  state.diveTime = 0;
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

  if (e.code === 'Escape') {
    if (!mapPickerOverlay.classList.contains('hidden')) {
      e.preventDefault();
      closeMapPicker();
      return;
    }
    if (!lbOverlay.classList.contains('hidden')) {
      e.preventDefault();
      closeLeaderboard();
      return;
    }
  }

  if (isTyping) return;

  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  audio.unlock();

  if (e.code === 'KeyM' && lbOverlay.classList.contains('hidden')) {
    if (mapPickerOverlay.classList.contains('hidden')) openMapPicker();
    else closeMapPicker();
    return;
  }

  if (e.code === 'KeyL' && lbOverlay.classList.contains('hidden')) {
    openLeaderboard();
    return;
  }

  if (!lbOverlay.classList.contains('hidden') || !mapPickerOverlay.classList.contains('hidden')) return;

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

// Map Selector & Quick Map Picker
function openMapPicker() {
  mapPickerOverlay.classList.remove('hidden');
}

function closeMapPicker() {
  mapPickerOverlay.classList.add('hidden');
}

function switchMap(mapId) {
  if (!VALID_MAP_IDS.has(mapId)) return;
  const changed = mapId !== currentMapId;
  if (changed) {
    buildMapWorld(mapId);
    randomizeWind();
    if (state.mode === 'flying' || state.mode === 'landed') {
      resetFlight('flying');
    } else {
      updateHud();
    }
  }
  closeMapPicker();
}

btnMapHud.addEventListener('click', openMapPicker);
btnMapClose.addEventListener('click', closeMapPicker);
mapPickerOverlay.addEventListener('click', (e) => {
  if (e.target === mapPickerOverlay) closeMapPicker();
});
mapPills.forEach((btn) => {
  btn.addEventListener('click', () => switchMap(btn.dataset.map));
});
mapCards.forEach((btn) => {
  btn.addEventListener('click', () => switchMap(btn.dataset.map));
});

/* ============================================================
   Scoring & Landing Resolution
   ============================================================ */
function computeScore(distance, sinkSpeed) {
  // 1. Decimal-precision accuracy (0 .. 1000); flat 1000 only inside a tight 0.20m bullseye!
  let accuracy = 0;
  if (distance <= 0.20) {
    accuracy = 1000;
  } else if (distance < TARGET_RADIUS) {
    const t = (distance - 0.20) / (TARGET_RADIUS - 0.20);
    accuracy = Math.round(10000 * Math.pow(Math.max(0, 1 - t), 1.32)) / 10;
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

  const total = accuracy === 0 ? 0 : Math.round(clamp(accuracy + modifier, 0, 1000) * 10) / 10;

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

function handleTouchdown(terrainH, isWaterSplash = false) {
  const landX = state.x;
  const landZ = state.z;
  const surfaceY = isWaterSplash ? WATER_LEVEL : terrainH;
  const distance = Math.hypot(landX - TARGET_X, landZ - TARGET_Z);
  const sinkSpeed = Math.abs(state.vy);
  const gSpeed = state.groundSpeed;
  const diveTime = Number(Math.max(0, state.diveTime).toFixed(1));

  // Snap feet neatly onto terrain or water surface
  state.y = surfaceY + PILOT_FEET_OFFSET;
  state.mode = 'landed';
  state.landedTimer = 0;

  const scoring = isWaterSplash
    ? {
        accuracy: 0,
        modifier: 0,
        modLabel: 'Water splash',
        total: 0,
        rating: 'SPLASH!',
        ratingClass: 'rating-splash',
        isHardCrash: false,
      }
    : computeScore(distance, sinkSpeed);

  const isNewBest = !isWaterSplash && scoring.total > bestScore;
  if (isNewBest) {
    bestScore = scoring.total;
    saveBestScore(bestScore);
    updateBestDisplay();
  }

  // Record score to single global Firebase leaderboard (closest distance -> fastest time -> fewest tries!)
  const rankPromise = leaderboard.submitScore(scoring.total, distance, sinkSpeed, diveTime, Math.max(1, totalTries));

  state.lastLanding = { landX, landY: surfaceY, landZ, distance, diveTime, sinkSpeed, gSpeed, scoring, isWaterSplash };

  // Impact juice
  const impactIntensity = clamp((sinkSpeed - 1.5) / 8.0, 0.2, 1.0);
  spawnLandingBurst(landX, surfaceY, landZ, impactIntensity, isWaterSplash);
  touchdownPin.position.set(landX, surfaceY + 0.08, landZ);
  touchdownPin.visible = !isWaterSplash;
  if (sinkSpeed > 5.2 || isWaterSplash) {
    state.shakeTimer = isWaterSplash ? 0.32 : 0.45;
    state.shakeStrength = isWaterSplash ? 0.32 : clamp((sinkSpeed - 4.5) * 0.14, 0.25, 0.95);
  }

  if (isWaterSplash) audio.playSplash();
  else audio.playLanding(scoring.total, scoring.isHardCrash);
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
  resultDist.textContent = `${distance.toFixed(2)} m`;
  resultTime.textContent = `${diveTime.toFixed(1)} s`;
  resultSpeed.textContent = `${sinkSpeed.toFixed(1)} m/s`;
  resultAirspeed.textContent = `${gSpeed.toFixed(1)} m/s ground`;
  resultTries.textContent = String(Math.max(1, totalTries));
  resultRankSub.textContent = 'Saving…';
  rankPromise.then((res) => {
    if (state.mode !== 'landed') return;
    if (res && res.ok && res.rank) {
      resultRankSub.textContent = `Live Rank #${fmtNum(res.rank)}`;
    } else {
      resultRankSub.textContent = `Offline · Best ${formatScore(bestScore)}`;
    }
  });

  if (isWaterSplash) {
    resultBreakdown.textContent = `${currentMap.name} · Landed in ocean (0 pts)`;
  } else if (scoring.accuracy > 0) {
    resultBreakdown.textContent = `${currentMap.name} · Accuracy ${formatScore(scoring.accuracy)} · ${scoring.modLabel}`;
  } else {
    resultBreakdown.textContent = `${currentMap.name} · Outside ${TARGET_RADIUS} m target zone`;
  }

  resultScore.textContent = '0';
  resultOverlay.classList.remove('hidden');

  // Crisp count-up animation for final score (preserves 1 decimal place if fractional)
  const startT = performance.now();
  const duration = 620;
  const targetVal = scoring.total;
  const hasDecimal = !Number.isInteger(targetVal);
  const tickCount = (now) => {
    const p = clamp((now - startT) / duration, 0, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    const cur = targetVal * eased;
    resultScore.textContent = hasDecimal ? cur.toFixed(1) : String(Math.round(cur));
    if (p < 1 && state.mode === 'landed') {
      state.resultAnimId = requestAnimationFrame(tickCount);
    } else {
      resultScore.textContent = formatScore(targetVal);
      state.resultAnimId = 0;
    }
  };
  state.resultAnimId = requestAnimationFrame(tickCount);
}

/* ============================================================
   Physics & World Updates
   ============================================================ */
function updatePhysics(dt) {
  state.diveTime += dt;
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

  // Ground cushion effect within 4.2m of terrain or water surface
  const rawTerrainHere = getTerrainHeight(state.x, state.z);
  const terrainHere = currentMap.hasWater ? Math.max(WATER_LEVEL, rawTerrainHere) : rawTerrainHere;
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

  // Touchdown detection (including water splash on Ocean Island!)
  const newTerrainH = getTerrainHeight(state.x, state.z);
  const effectiveSurface = currentMap.hasWater ? Math.max(WATER_LEVEL, newTerrainH) : newTerrainH;
  const feetY = state.y - PILOT_FEET_OFFSET;
  if (feetY <= effectiveSurface) {
    const isWaterSplash = currentMap.hasWater && newTerrainH < WATER_LEVEL;
    handleTouchdown(effectiveSurface, isWaterSplash);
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

  // Ground shadow directly beneath pilot (sits cleanly on water surface on Island!)
  const rawGroundY = getTerrainHeight(state.x, state.z);
  const groundY = currentMap.hasWater ? Math.max(WATER_LEVEL, rawGroundY) : rawGroundY;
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

  // Live map-specific wind gusts (Desert & Snow gust smoothly!)
  const gustAmp = currentMap.wind.gustAmp || 0;
  if (gustAmp > 0) {
    const gustX = Math.sin(t * 0.65) * gustAmp * 0.6 + Math.sin(t * 1.42) * gustAmp * 0.4;
    const gustZ = Math.cos(t * 0.52) * gustAmp * 0.25;
    state.windX = state.baseWindX + gustX;
    state.windZ = state.baseWindZ + gustZ;
    state.windSpeed = Math.hypot(state.windX, state.windZ);
    state.windAngle = Math.atan2(state.windX, -state.windZ);
  }

  // Update wind-sway grass & GLSL Gerstner ocean shader uniforms
  grassWindUniforms.uTime.value = t;
  grassWindUniforms.uWindDir.value.set(state.windX, state.windZ);
  if (waterMesh && waterMesh.material && waterMesh.material.uniforms) {
    waterMesh.material.uniforms.uTime.value = t;
  }

  // Subtle glowing flicker on Sunset Desert runway flares
  if (flareBulbs.length) {
    flareBulbs.forEach((b, i) => {
      const s = 0.88 + Math.sin(t * 11 + i * 1.7) * 0.16;
      b.scale.setScalar(s);
    });
  }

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
  if (hudTimer) hudTimer.textContent = `${state.diveTime.toFixed(1)}s`;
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
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
  godRayPass.uniforms.uAspect.value = w / Math.max(1, h);
  if (state.mode === 'flying') {
    touchControlsEl.classList.toggle('hidden', !shouldShowTouch());
  }
});

let lastFrame = performance.now();
let hudAccum = 0;
const _tmpCamForward = new THREE.Vector3();
const _tmpSunDir = new THREE.Vector3();
const _tmpSunProj = new THREE.Vector3();
const _tmpLookTarget = new THREE.Vector3();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  state.time += dt;

  const modalOpen = !lbOverlay.classList.contains('hidden') || !mapPickerOverlay.classList.contains('hidden');
  if (state.mode === 'flying' && !modalOpen) {
    updatePhysics(dt);
  }
  updateGliderMesh(dt);
  updateCamera(dt);
  updateEnvironment(dt);

  // Dynamic shadow frustum tracking player + runway
  const [sx, sy, sz] = currentMap.sun.pos;
  const focusX = state.mode === 'flying' ? state.x * 0.45 : 0;
  const focusZ = state.mode === 'flying' ? state.z * 0.45 : 0;
  sunLight.target.position.set(focusX, 0, focusZ);
  sunLight.target.updateMatrixWorld();
  sunLight.position.set(focusX + sx, sy, focusZ + sz);

  // Real-time planar reflection pass for Ocean Island
  if (currentMap.hasWater && waterMesh && camera.position.y > WATER_LEVEL + 0.2) {
    waterMesh.visible = false;
    reflectionCamera.fov = camera.fov;
    reflectionCamera.aspect = camera.aspect;
    reflectionCamera.near = camera.near;
    reflectionCamera.far = camera.far;
    reflectionCamera.updateProjectionMatrix();

    reflectionCamera.position.set(camera.position.x, 2 * WATER_LEVEL - camera.position.y, camera.position.z);
    _tmpLookTarget.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    _tmpLookTarget.y = 2 * WATER_LEVEL - _tmpLookTarget.y;
    reflectionCamera.up.set(0, 1, 0);
    reflectionCamera.lookAt(_tmpLookTarget);
    reflectionCamera.updateMatrixWorld();

    reflectionTextureMatrix.copy(reflectionBiasMatrix)
      .multiply(reflectionCamera.projectionMatrix)
      .multiply(reflectionCamera.matrixWorldInverse);
    waterMesh.material.uniforms.uTextureMatrix.value.copy(reflectionTextureMatrix);

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(reflectionRT);
    renderer.clear();
    renderer.render(scene, reflectionCamera);
    renderer.setRenderTarget(prevTarget);
    waterMesh.visible = true;
  }

  // Update projected sun coordinates for God Rays & Anamorphic Lens Flare
  _tmpSunDir.copy(sunDiscMesh.position).sub(camera.position).normalize();
  _tmpCamForward.set(0, 0, -1).applyQuaternion(camera.quaternion);
  const sunFacing = clamp(_tmpCamForward.dot(_tmpSunDir), 0, 1);
  _tmpSunProj.copy(sunDiscMesh.position).project(camera);
  godRayPass.uniforms.uSunScreen.value.set(_tmpSunProj.x * 0.5 + 0.5, _tmpSunProj.y * 0.5 + 0.5);
  godRayPass.uniforms.uSunVisible.value = _tmpSunProj.z < 1.0 ? Math.pow(sunFacing, 1.4) : 0.0;
  godRayPass.uniforms.uSunTint.value.set(currentMap.sun.color);

  hudAccum += dt;
  if (hudAccum >= 0.05) {
    hudAccum = 0;
    updateHud();
  }

  composer.render();
}

// Initialize title screen live over the sunlit valley!
resetFlight('title');
leaderboard.fetchBoard();
requestAnimationFrame(animate);

if (new URLSearchParams(window.location.search).get('previewResult') === '1') {
  startOverlay.classList.add('hidden');
  resultOverlay.classList.remove('hidden');
  const rs = document.getElementById('result-score');
  const rb = document.getElementById('result-breakdown');
  if (rs) rs.textContent = '882.6';
  if (rb) rb.textContent = 'Accuracy 842.6 · Soft landing +40';
}

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const API_KEY = (process.env.OPENWATERS_API_KEY || '').trim();
const INGEST_KEY = (process.env.INGEST_KEY || '').trim();
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

fs.mkdirSync(DATA_DIR, { recursive: true });

// 38 verified G&H Towing / Bay-Houston / Suderman & Young tugboats
const DEFAULT_FLEET = [
  { name: 'Thor', mmsi: '367300350', imo: '9350551', vesselClass: 'Z-Tech 30-75', owner: 'Suderman & Young', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Wesley A', mmsi: '367325130', imo: '9097628', vesselClass: 'Z-Tech 30-75', owner: 'Bay-Houston Towing', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Evelena', mmsi: '367378960', imo: '9424376', vesselClass: 'Z-Tech 30-75', owner: 'Suderman & Young', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Lamar', mmsi: '367388340', imo: '9585065', vesselClass: 'Z-Tech 30-75', owner: 'Bay-Houston Towing', homePort: 'Freeport', note: '' },
  { name: 'Lexie M', mmsi: '367364760', imo: '9420681', vesselClass: 'Z-Tech 30-75', owner: 'Bay-Houston Towing', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Hunter M', mmsi: '367402050', imo: '9457311', vesselClass: 'Z-Tech 30-75', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Chloe K', mmsi: '367581490', imo: '9660956', vesselClass: 'Z-Tech 24-60', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Zeus', mmsi: '367596750', imo: '9660968', vesselClass: 'Z-Tech 24-60', owner: 'Suderman & Young', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Triton', mmsi: '367694730', imo: '9792395', vesselClass: 'Z-Tech 24-60', owner: 'Suderman & Young', homePort: 'Galveston', note: '' },
  { name: 'H Douglas M', mmsi: '367708150', imo: '9794161', vesselClass: 'Z-Tech 24-60', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Neptune', mmsi: '367715930', imo: '9794173', vesselClass: 'Z-Tech 24-60', owner: 'Suderman & Young', homePort: 'Galveston', note: '' },
  { name: 'Zyana K', mmsi: '367719610', imo: '9794185', vesselClass: 'Z-Tech 24-60', owner: 'Bay-Houston Towing', homePort: 'Texas City', note: '' },
  { name: 'David B', mmsi: '367730910', imo: '9794197', vesselClass: 'Z-Tech 24-60', owner: 'Bay-Houston Towing', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Oceanus', mmsi: '367735750', imo: '9794202', vesselClass: 'Z-Tech 24-60', owner: 'Suderman & Young', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Laura B', mmsi: '367748030', imo: '9794214', vesselClass: 'Z-Tech 24-60', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Poseidon', mmsi: '367754480', imo: '9794226', vesselClass: 'Z-Tech 24-60', owner: 'Suderman & Young', homePort: 'Corpus Christi', note: '' },
  { name: 'Mark E. Kuebler', mmsi: '368058110', imo: '9866110', vesselClass: 'Z-Tech 30-80', owner: 'Bay-Houston Towing', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Ted C. Litton', mmsi: '368067890', imo: '9869289', vesselClass: 'Z-Tech 30-80', owner: 'Suderman & Young', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Apollo', mmsi: '368093130', imo: '9885582', vesselClass: 'Z-Tech 30-80', owner: 'Suderman & Young', homePort: 'Freeport', note: '' },
  { name: 'Cooper K', mmsi: '368106830', imo: '9890252', vesselClass: 'Z-Tech 30-80', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Mazu', mmsi: '368110070', imo: '9892470', vesselClass: 'Z-Tech 30-80', owner: 'Suderman & Young', homePort: 'Galveston', note: '' },
  { name: 'Cecil M', mmsi: '368124590', imo: '9901855', vesselClass: 'Z-Tech 30-80', owner: 'Bay-Houston Towing', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Gemini', mmsi: '368130570', imo: '9905071', vesselClass: 'Z-Tech 30-80', owner: 'Suderman & Young', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Mercury', mmsi: '368130590', imo: '9905083', vesselClass: 'Z-Tech 30-80', owner: 'Suderman & Young', homePort: 'Corpus Christi', note: '' },
  { name: 'George M', mmsi: '368130610', imo: '9905095', vesselClass: 'Z-Tech 30-80', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Artemis', mmsi: '368357030', imo: '1054618', vesselClass: 'Z-Tech 30-85', owner: 'Suderman & Young', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Hayden Grace', mmsi: '368266590', imo: '9975002', vesselClass: 'RApport 2600', owner: 'Bay-Houston Towing', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Leighton K', mmsi: '368283350', imo: '9985590', vesselClass: 'RApport 2600', owner: 'Bay-Houston Towing', homePort: 'Texas City', note: '' },
  { name: 'May Louise', mmsi: '368338770', imo: '1035155', vesselClass: 'RApport 2600', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Saturn', mmsi: '368467590', imo: '1171612', vesselClass: 'RApport 3000', owner: 'Suderman & Young', homePort: 'Corpus Christi', note: '' },
  { name: 'Barbara G', mmsi: '368483180', imo: '1184059', vesselClass: 'RApport 3000', owner: 'Bay-Houston Towing', homePort: 'Freeport', note: '' },
  { name: 'Harris II', mmsi: '366921740', imo: '9132143', vesselClass: 'Harbor Tug', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Jupiter', mmsi: '366921780', imo: '8835138', vesselClass: 'Harbor Tug', owner: 'Suderman & Young', homePort: 'Brownsville', note: '' },
  { name: 'Matthew K', mmsi: '366921830', imo: '8962474', vesselClass: 'Harbor Tug', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Philip K', mmsi: '366921840', imo: '7502344', vesselClass: 'Harbor Tug', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'William M', mmsi: '367019240', imo: '8835140', vesselClass: 'Harbor Tug', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
  { name: 'Houston', mmsi: '367302380', imo: '', vesselClass: 'Harbor Tug', owner: 'G&H Towing', homePort: 'Houston Ship Channel', note: '' },
  { name: 'Andrew K', mmsi: '367490790', imo: '8835126', vesselClass: 'Harbor Tug', owner: 'Bay-Houston Towing', homePort: 'Galveston', note: '' },
];

// Specific G&H yards, slips & major terminals (checked before broad port zones)
const DOCK_ZONES = [
  { name: 'Galveston Pennzoil Yard', lat: 29.3135, lon: -94.8010, radiusKm: 1.0 },
  { name: 'Pelican Island / Galveston', lat: 29.3190, lon: -94.7810, radiusKm: 2.0 },
  { name: 'Texas City Basin', lat: 29.3735, lon: -94.8935, radiusKm: 1.8 },
  { name: 'Barbours Cut Terminal', lat: 29.6835, lon: -94.9960, radiusKm: 2.2 },
  { name: 'Bayport Terminal', lat: 29.6145, lon: -94.9690, radiusKm: 2.5 },
  { name: 'Baytown / Lynchburg Fleet', lat: 29.7420, lon: -95.0800, radiusKm: 4.0 },
  { name: 'Deer Park / Pasadena', lat: 29.7310, lon: -95.1450, radiusKm: 4.0 },
  { name: 'Houston Turning Basin', lat: 29.7440, lon: -95.2450, radiusKm: 4.5 },
  { name: 'Freeport Harbor / LNG', lat: 28.9400, lon: -95.3050, radiusKm: 3.5 },
  { name: 'Corpus Christi Inner Harbor', lat: 27.8160, lon: -97.4200, radiusKm: 5.0 },
  { name: 'Ingleside / La Quinta', lat: 27.8260, lon: -97.2350, radiusKm: 3.5 },
  { name: 'Port of Brownsville', lat: 25.9520, lon: -97.4000, radiusKm: 3.5 },
];

const PORT_ZONES = [
  { name: 'Houston Ship Channel', lat: 29.732, lon: -95.085, radiusKm: 32 },
  { name: 'Texas City', lat: 29.373, lon: -94.892, radiusKm: 12 },
  { name: 'Galveston', lat: 29.312, lon: -94.795, radiusKm: 13 },
  { name: 'Freeport', lat: 28.942, lon: -95.302, radiusKm: 18 },
  { name: 'Corpus Christi', lat: 27.815, lon: -97.385, radiusKm: 28 },
  { name: 'Brownsville', lat: 25.952, lon: -97.395, radiusKm: 25 },
  { name: 'Sabine / Port Arthur', lat: 29.855, lon: -93.925, radiusKm: 25 },
];

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function detectDockZone(lat, lon) {
  let closest = null;
  let minDist = Infinity;
  for (const z of DOCK_ZONES) {
    const d = haversineKm(lat, lon, z.lat, z.lon);
    if (d <= z.radiusKm && d < minDist) {
      minDist = d;
      closest = z.name;
    }
  }
  return closest;
}

function detectPortZone(lat, lon) {
  let closest = null;
  let minDist = Infinity;
  for (const z of PORT_ZONES) {
    const d = haversineKm(lat, lon, z.lat, z.lon);
    if (d <= z.radiusKm && d < minDist) {
      minDist = d;
      closest = z.name;
    }
  }
  return closest || 'Gulf Coast / Offshore';
}

// Persistent state (fleet notes, maintenance status + latest telemetry & rolling trails)
let fleet = DEFAULT_FLEET.map((b) => ({ ...b, maintStatus: 'CLEAR', maintUpdatedMs: 0 }));
const telemetry = new Map();
const trails = new Map(); // mmsi -> [{ lat, lon, ts }]
let saveTimer = null;

function appendTrailPoint(mmsi, lat, lon, now) {
  const cutoff = now - 60 * 60 * 1000; // keep last 60 minutes
  const arr = (trails.get(mmsi) || []).filter((p) => p.ts >= cutoff);
  const last = arr[arr.length - 1];
  if (!last || haversineKm(last.lat, last.lon, lat, lon) >= 0.06) {
    arr.push({ lat, lon, ts: now });
    if (arr.length > 35) arr.splice(0, arr.length - 35);
    trails.set(mmsi, arr);
  }
  return arr;
}

function loadState() {
  if (!fs.existsSync(STATE_FILE)) return;
  try {
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (saved.notes && typeof saved.notes === 'object') {
      for (const boat of fleet) {
        if (typeof saved.notes[boat.mmsi] === 'string') {
          boat.note = saved.notes[boat.mmsi];
        }
      }
    }
    if (saved.maint && typeof saved.maint === 'object') {
      for (const boat of fleet) {
        const m = saved.maint[boat.mmsi];
        if (m && typeof m === 'object') {
          boat.maintStatus = m.status || 'CLEAR';
          boat.maintUpdatedMs = Number(m.updatedMs || 0);
        }
      }
    }
    if (saved.customBoats && Array.isArray(saved.customBoats)) {
      const existingMmsis = new Set(fleet.map((b) => b.mmsi));
      for (const cb of saved.customBoats) {
        if (cb.mmsi && !existingMmsis.has(cb.mmsi)) {
          fleet.push(cb);
          existingMmsis.add(cb.mmsi);
        }
      }
    }
    if (saved.telemetry && typeof saved.telemetry === 'object') {
      for (const [mmsi, pos] of Object.entries(saved.telemetry)) {
        telemetry.set(mmsi, pos);
      }
    }
  } catch (err) {
    console.error('Failed to load state.json:', err.message);
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const defaultMmsis = new Set(DEFAULT_FLEET.map((b) => b.mmsi));
      const notes = {};
      const maint = {};
      const customBoats = [];
      for (const b of fleet) {
        if (b.note) notes[b.mmsi] = b.note;
        if (b.maintStatus && b.maintStatus !== 'CLEAR') {
          maint[b.mmsi] = { status: b.maintStatus, updatedMs: b.maintUpdatedMs || Date.now() };
        }
        if (!defaultMmsis.has(b.mmsi)) customBoats.push(b);
      }
      const telObj = {};
      for (const [k, v] of telemetry.entries()) telObj[k] = v;
      fs.writeFileSync(STATE_FILE, JSON.stringify({ notes, maint, customBoats, telemetry: telObj }, null, 2));
    } catch (err) {
      console.error('Failed to save state.json:', err.message);
    }
  }, 3000);
}

loadState();

// ============================================================================
// 24/7 Open Waters AIS WebSocket Connection (1 single shared connection!)
// ============================================================================
let aisSocket = null;
let reconnectTimer = null;
let reconnectAttempts = 0;

let connection = {
  status: API_KEY ? 'connecting' : 'error',
  message: API_KEY
    ? `Connecting 24/7 relay to Open Waters AIS for ${fleet.length} G&H tugs...`
    : 'Missing OPENWATERS_API_KEY environment variable on relay server.',
  lastPingMs: null,
};

function connectAIS() {
  if (!API_KEY) return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (aisSocket) {
    try { aisSocket.close(); } catch {}
    aisSocket = null;
  }

  const mmsiList = fleet.map((b) => b.mmsi).filter((m) => m.length === 9).slice(0, 50);
  connection = {
    ...connection,
    status: 'connecting',
    message: `Connecting 24/7 relay for ${mmsiList.length} G&H tugs...`,
  };

  try {
    aisSocket = new WebSocket('wss://ais.openwaters.io/v0/stream');
  } catch (err) {
    connection = { ...connection, status: 'error', message: `WebSocket error: ${err.message}` };
    scheduleReconnect();
    return;
  }

  aisSocket.addEventListener('open', () => {
    reconnectAttempts = 0;
    aisSocket.send(
      JSON.stringify({
        APIKey: API_KEY,
        BoundingBoxes: [[[25.2, -98.5], [30.5, -93.0]]],
        FiltersShipMMSI: mmsiList,
        FilterMessageTypes: [
          'PositionReport',
          'StandardClassBPositionReport',
          'ExtendedClassBPositionReport',
        ],
      })
    );
    connection = {
      ...connection,
      status: 'connected',
      message: `24/7 Relay Live — tracking ${mmsiList.length} G&H tugs`,
    };
    console.log(`[AIS] Connected & subscribed to ${mmsiList.length} G&H MMSIs`);
  });

  aisSocket.addEventListener('message', async (ev) => {
    try {
      let text = ev.data;
      if (text instanceof Blob) text = await text.text();
      else if (Buffer.isBuffer(text)) text = text.toString('utf8');
      const msg = JSON.parse(text);
      if (msg.error) {
        connection = { ...connection, status: 'error', message: `AIS error: ${msg.error}` };
        return;
      }
      handleAISMessage(msg);
    } catch {}
  });

  aisSocket.addEventListener('close', () => {
    connection = { ...connection, status: 'connecting', message: 'Relay reconnecting to Open Waters AIS...' };
    scheduleReconnect();
  });

  aisSocket.addEventListener('error', (err) => {
    console.error('[AIS] Socket error:', err.message || 'unknown');
  });
}

function scheduleReconnect() {
  reconnectAttempts += 1;
  const delayMs = Math.min(30000, 3000 * Math.pow(1.4, Math.min(reconnectAttempts, 6)));
  reconnectTimer = setTimeout(connectAIS, delayMs);
}

const NAV_LABELS = {
  0: 'Underway (Engine)',
  1: 'At Anchor',
  5: 'Moored',
};

function handleAISMessage(msg) {
  const meta = msg.MetaData || {};
  const mmsi = String(meta.MMSI || '').trim();
  if (!mmsi || !fleet.some((b) => b.mmsi === mmsi)) return;

  const report =
    msg.Message?.PositionReport ||
    msg.Message?.StandardClassBPositionReport ||
    msg.Message?.ExtendedClassBPositionReport ||
    null;
  if (!report) return;

  const lat = Number(report.Latitude ?? meta.latitude);
  const lon = Number(report.Longitude ?? meta.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return;
  }

  const sog = Number(report.Sog ?? 0);
  const cog = Math.round(Number(report.Cog ?? 0));
  const rawHeading = Number(report.TrueHeading);
  const heading = Number.isFinite(rawHeading) && rawHeading >= 0 && rawHeading <= 360 ? Math.round(rawHeading) : cog;
  const navCode = Number(report.NavigationalStatus ?? 15);
  const isStationary = sog < 0.5 || navCode === 5 || navCode === 1;
  const now = Date.now();
  const prev = telemetry.get(mmsi);

  connection.lastPingMs = now;
  const trail = appendTrailPoint(mmsi, lat, lon, now);
  telemetry.set(mmsi, {
    lat,
    lon,
    sog: Math.round(sog * 10) / 10,
    cog,
    heading,
    navStatus: NAV_LABELS[navCode] || (isStationary ? 'Moored / Stationary' : 'Underway'),
    isStationary,
    stationarySinceMs: isStationary ? prev?.stationarySinceMs || now : null,
    portZone: detectPortZone(lat, lon),
    dockZone: detectDockZone(lat, lon) || '',
    trail,
    lastSeenMs: now,
    source: 'live',
    isCached: false,
  });
  scheduleSave();
}

// ============================================================================
// HTTP API for Android App
// ============================================================================
function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-cache',
  });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 500_000) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      service: 'gh-towing-relay',
      connection,
      totalBoats: fleet.length,
      trackedBoats: telemetry.size,
      uptimeSec: Math.floor(process.uptime()),
    });
  }

  if (req.method === 'GET' && url.pathname === '/api/state') {
    return sendJson(res, 200, {
      connection,
      vessels: fleet.map((boat) => ({
        boat,
        live: telemetry.get(boat.mmsi) || null,
      })),
    });
  }

  if (req.method === 'PUT' && url.pathname.startsWith('/api/fleet/') && url.pathname.endsWith('/note')) {
    try {
      const mmsi = decodeURIComponent(url.pathname.slice('/api/fleet/'.length, -'/note'.length));
      const boat = fleet.find((b) => b.mmsi === mmsi);
      if (!boat) return sendJson(res, 404, { error: 'Vessel not found' });
      const body = await readJson(req);
      if (body.note !== undefined) {
        boat.note = String(body.note || '').trim().slice(0, 300);
      }
      if (typeof body.maintStatus === 'string') {
        const allowed = ['CLEAR', 'NEEDS_SERVICE', 'WAITING_PARTS', 'IN_PROGRESS'];
        if (allowed.includes(body.maintStatus)) {
          boat.maintStatus = body.maintStatus;
          boat.maintUpdatedMs = Date.now();
        }
      }
      scheduleSave();
      return sendJson(res, 200, { ok: true, mmsi, note: boat.note, maintStatus: boat.maintStatus });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/ingest/aiscatcher') {
    try {
      if (INGEST_KEY && req.headers['x-ingest-key'] !== INGEST_KEY && url.searchParams.get('key') !== INGEST_KEY) {
        return sendJson(res, 401, { error: 'Unauthorized ingest key' });
      }
      const body = await readJson(req);
      const msgs = Array.isArray(body.msgs) ? body.msgs : (Array.isArray(body) ? body : [body]);
      let accepted = 0;
      const now = Date.now();
      for (const m of msgs) {
        const mmsi = String(m.mmsi || m.MMSI || '').trim();
        if (!mmsi || !fleet.some((b) => b.mmsi === mmsi)) continue;
        const lat = Number(m.lat ?? m.latitude);
        const lon = Number(m.lon ?? m.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
        const sog = Number(m.speed ?? m.sog ?? 0);
        const cog = Math.round(Number(m.course ?? m.cog ?? 0));
        const rawHdg = Number(m.heading ?? 511);
        const heading = Number.isFinite(rawHdg) && rawHdg >= 0 && rawHdg <= 360 ? Math.round(rawHdg) : cog;
        const navCode = Number(m.status ?? 15);
        const isStationary = sog < 0.5 || navCode === 5 || navCode === 1;
        const prev = telemetry.get(mmsi);
        connection.lastPingMs = now;
        const trail = appendTrailPoint(mmsi, lat, lon, now);
        telemetry.set(mmsi, {
          lat,
          lon,
          sog: Math.round(sog * 10) / 10,
          cog,
          heading,
          navStatus: NAV_LABELS[navCode] || (isStationary ? 'Moored / Stationary' : 'Underway'),
          isStationary,
          stationarySinceMs: isStationary ? prev?.stationarySinceMs || now : null,
          portZone: detectPortZone(lat, lon),
          dockZone: detectDockZone(lat, lon) || '',
          trail,
          lastSeenMs: now,
          source: 'live',
          isCached: false,
        });
        accepted += 1;
      }
      if (accepted > 0) scheduleSave();
      return sendJson(res, 200, { ok: true, accepted });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/fleet') {
    try {
      const body = await readJson(req);
      const name = String(body.name || '').trim();
      const mmsi = String(body.mmsi || '').replace(/\D/g, '');
      if (!name || mmsi.length !== 9) {
        return sendJson(res, 400, { error: 'Boat name and 9-digit MMSI required.' });
      }
      if (fleet.some((b) => b.mmsi === mmsi)) {
        return sendJson(res, 409, { error: 'MMSI already exists.' });
      }
      const newBoat = {
        name,
        mmsi,
        imo: String(body.imo || '').trim(),
        vesselClass: String(body.vesselClass || 'Harbor Tug').trim(),
        owner: String(body.owner || 'G&H Towing').trim(),
        homePort: String(body.homePort || 'Houston Ship Channel').trim(),
        note: '',
      };
      fleet.push(newBoat);
      scheduleSave();
      connectAIS();
      return sendJson(res, 201, { boat: newBoat, live: null });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // Serve iPhone PWA static files from public/
  if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
    const relPath = url.pathname === '/' ? '/index.html' : url.pathname;
    const fullPath = path.normalize(path.join(PUBLIC_DIR, relPath));
    if (fullPath.startsWith(PUBLIC_DIR) && fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      return fs.createReadStream(fullPath).pipe(res);
    }
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`G&H Towing 24/7 Relay listening on port ${PORT} (${fleet.length} tugs)`);
  connectAIS();
});

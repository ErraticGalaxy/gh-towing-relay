(() => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // Hide splash after 1.3s
  setTimeout(() => {
    document.getElementById('splash')?.classList.add('fade-out');
  }, 1300);

  const PORTS = {
    'All Ports': [29.45, -95.05, 9],
    Houston: [29.732, -95.125, 11],
    Galveston: [29.318, -94.792, 13],
    'Texas City': [29.372, -94.885, 13],
    Freeport: [28.940, -95.302, 13],
    Corpus: [27.822, -97.260, 11],
    Brownsville: [25.952, -97.400, 13],
  };

  // Persisted preferences
  const prefs = {
    theme: localStorage.getItem('gh_theme') || 'black',
    homePort: localStorage.getItem('gh_home_port') || 'All Ports',
    defaultMap: localStorage.getItem('gh_default_map') || 'street',
    showLabels: localStorage.getItem('gh_show_labels') !== 'false',
    unit: localStorage.getItem('gh_unit') || 'mi',
    navApp: localStorage.getItem('gh_nav_app') || (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'apple' : 'gmaps'),
    pinned: new Set(JSON.parse(localStorage.getItem('gh_pinned') || '[]')),
  };

  let vessels = [];
  let connection = { status: 'connecting', message: 'Connecting...' };
  let selectedMmsi = null;
  let mapStyle = prefs.defaultMap;
  let mooredOnly = false;
  let statusFilter = 'all';
  let portFilter = 'All Texas Ports';
  let searchQuery = '';
  let userLoc = null;
  let userDot = null;
  const markers = new Map();

  // Apply theme
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', prefs.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.content = prefs.theme === 'light' ? '#ffffff' : '#000000';
    syncMapTiles();
    syncSettingsUI();
  }

  // Map setup
  const initPort = PORTS[prefs.homePort] || PORTS['All Ports'];
  const map = L.map('map', { zoomControl: false }).setView([initPort[0], initPort[1]], initPort[2]);

  const tileLayers = {
    darkBase: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }),
    darkLabels: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 }),
    light: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
    sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
    satLabels: L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }),
  };

  let activeBase = null;
  let activeLabels = null;

  function syncMapTiles() {
    if (activeBase) map.removeLayer(activeBase);
    if (activeLabels) { map.removeLayer(activeLabels); activeLabels = null; }
    if (mapStyle === 'satellite') {
      activeBase = tileLayers.sat.addTo(map);
      activeLabels = tileLayers.satLabels.addTo(map);
    } else if (prefs.theme === 'light') {
      activeBase = tileLayers.light.addTo(map);
    } else {
      activeBase = tileLayers.darkBase.addTo(map);
      activeLabels = tileLayers.darkLabels.addTo(map);
    }
    document.getElementById('toggleLayerBtn').textContent = mapStyle === 'satellite' ? 'Satellite' : 'Street';
  }

  // Geolocation (blue dot + distance)
  if ('geolocation' in navigator) {
    navigator.geolocation.watchPosition(
      (pos) => {
        userLoc = [pos.coords.latitude, pos.coords.longitude];
        if (!userDot) {
          userDot = L.circleMarker(userLoc, {
            radius: 7,
            color: '#ffffff',
            weight: 2.5,
            fillColor: '#38bdf8',
            fillOpacity: 1,
          }).addTo(map);
        } else {
          userDot.setLatLng(userLoc);
        }
        renderFleetList();
      },
      () => {},
      { enableHighAccuracy: false, maximumAge: 30000 }
    );
  }

  function haversineMiles(lat1, lon1, lat2, lon2) {
    const R = 3958.7613;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDist(lat, lon) {
    if (!userLoc || lat == null || lon == null) return null;
    const mi = haversineMiles(userLoc[0], userLoc[1], lat, lon);
    const val = prefs.unit === 'nm' ? mi * 0.868976 : mi;
    return val < 10 ? `${val.toFixed(1)} ${prefs.unit}` : `${Math.round(val)} ${prefs.unit}`;
  }

  function getDirectionsUrl(lat, lon) {
    if (prefs.navApp === 'apple') return `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=d`;
    if (prefs.navApp === 'waze') return `https://waze.com/ul?ll=${lat},${lon}&navigate=yes`;
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
  }

  function getCategory(v) {
    if (!v.live) return 'offline';
    return v.live.isStationary ? 'moored' : 'underway';
  }

  function formatDuration(sinceMs) {
    if (!sinceMs) return '';
    const mins = Math.max(0, Math.floor((Date.now() - sinceMs) / 60000));
    if (mins < 1) return '<1m';
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    return hrs < 24 ? `${hrs}h ${mins % 60}m` : `${Math.floor(hrs / 24)}d ${hrs % 24}h`;
  }

  function formatAgo(ms) {
    if (!ms) return 'Never';
    const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (s < 15) return 'Just now';
    if (s < 60) return `${s}s ago`;
    const m = Math.floor(s / 60);
    return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`;
  }

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function createIcon(v) {
    const cat = getCategory(v);
    const hdg = v.live?.heading || 0;
    const isSel = v.boat.mmsi === selectedMmsi;
    const stroke = isSel ? '#ffffff' : '#0b1220';
    const sw = isSel ? 2.5 : 1.5;
    const svg = cat === 'underway'
      ? `<svg width="22" height="22" viewBox="0 0 24 24" style="transform:rotate(${hdg}deg)"><path d="M12 2 L20 20 L12 16 L4 20 Z" fill="#f59e0b" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/></svg>`
      : `<svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#22c55e" stroke="${stroke}" stroke-width="${sw}"/><circle cx="12" cy="12" r="3" fill="#052e16"/></svg>`;
    const label = prefs.showLabels ? `<div class="tug-label">${esc(v.boat.name)}</div>` : '';
    return L.divIcon({
      className: '',
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      html: `<div class="tug-wrap">${svg}${label}</div>`,
    });
  }

  function renderHeader() {
    const moored = vessels.filter((v) => getCategory(v) === 'moored').length;
    const moving = vessels.filter((v) => getCategory(v) === 'underway').length;
    const dot = document.getElementById('connDot');
    dot.className = 'conn-dot ' + (connection.status === 'connected' ? 'live' : connection.status === 'error' ? 'err' : '');
    document.getElementById('connSummary').textContent = `LIVE • ${moored} Moored • ${moving} Moving`;
    document.getElementById('navFleetLabel').textContent = `Fleet (${vessels.length})`;
    document.getElementById('relayStatusDetail').textContent = `${connection.message} (${moored + moving}/${vessels.length} live)`;
  }

  function renderMarkers() {
    const shown = new Set();
    for (const v of vessels) {
      if (!v.live) continue;
      if (mooredOnly && getCategory(v) !== 'moored') continue;
      const mmsi = v.boat.mmsi;
      shown.add(mmsi);
      const pos = [v.live.lat, v.live.lon];
      const existing = markers.get(mmsi);
      if (existing) {
        existing.setLatLng(pos);
        existing.setIcon(createIcon(v));
      } else {
        const m = L.marker(pos, { icon: createIcon(v) }).addTo(map);
        m.on('click', () => openSheet(mmsi));
        markers.set(mmsi, m);
      }
    }
    for (const [mmsi, m] of markers.entries()) {
      if (!shown.has(mmsi)) { map.removeLayer(m); markers.delete(mmsi); }
    }
  }

  function renderFleetList() {
    const q = searchQuery.trim().toLowerCase();
    const list = vessels
      .filter((v) => {
        const cat = getCategory(v);
        if (statusFilter !== 'all' && cat !== statusFilter) return false;
        const p = v.live?.portZone || v.boat.homePort;
        if (portFilter !== 'All Texas Ports' && p !== portFilter) return false;
        if (q) {
          const hay = `${v.boat.name} ${v.boat.mmsi} ${v.boat.vesselClass} ${p} ${v.boat.note || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = prefs.pinned.has(a.boat.mmsi) ? 0 : 1;
        const pb = prefs.pinned.has(b.boat.mmsi) ? 0 : 1;
        if (pa !== pb) return pa - pb;
        const rank = { moored: 0, underway: 1, offline: 2 };
        const ra = rank[getCategory(a)];
        const rb = rank[getCategory(b)];
        return ra !== rb ? ra - rb : a.boat.name.localeCompare(b.boat.name);
      });

    document.getElementById('shownCount').textContent = `${list.length} of ${vessels.length} shown`;
    const container = document.getElementById('fleetList');
    container.innerHTML = list.map((v) => {
      const cat = getCategory(v);
      const isPin = prefs.pinned.has(v.boat.mmsi);
      const pillClass = cat === 'moored' ? 'pill-moored' : cat === 'underway' ? 'pill-underway' : 'pill-offline';
      const pillText = cat === 'moored'
        ? (`Moored ${formatDuration(v.live.stationarySinceMs)}`).trim()
        : cat === 'underway' ? `${v.live.sog.toFixed(1)} kn` : 'Waiting';
      const dist = formatDist(v.live?.lat, v.live?.lon);
      const port = (v.live?.portZone || `${v.boat.homePort} (home)`) + (dist ? ` • ${dist}` : '');
      const dirHtml = v.live
        ? `<a class="dir-icon-btn" href="${getDirectionsUrl(v.live.lat, v.live.lon)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">&#10148;</a>`
        : '';
      const noteHtml = v.boat.note ? `<div class="boat-note">&#128295; ${esc(v.boat.note)}</div>` : '';
      return `
        <div class="boat-card ${isPin ? 'pinned' : ''}" data-mmsi="${v.boat.mmsi}">
          <button class="star-btn ${isPin ? 'active' : ''}" data-pin="${v.boat.mmsi}">${isPin ? '&#9733;' : '&#9734;'}</button>
          <div class="boat-body">
            <div class="boat-top">
              <span class="boat-name">${esc(v.boat.name)}</span>
              <span class="pill ${pillClass}">${pillText}</span>
            </div>
            <div class="boat-sub">
              <span>${esc(port)}</span>
              <span>${esc(v.boat.vesselClass)}</span>
            </div>
            ${noteHtml}
          </div>
          ${dirHtml}
        </div>
      `;
    }).join('');

    container.querySelectorAll('.boat-card').forEach((el) => {
      el.addEventListener('click', () => openSheet(el.dataset.mmsi));
    });
    container.querySelectorAll('[data-pin]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePin(btn.dataset.pin);
      });
    });
  }

  function togglePin(mmsi) {
    if (prefs.pinned.has(mmsi)) prefs.pinned.delete(mmsi);
    else prefs.pinned.add(mmsi);
    localStorage.setItem('gh_pinned', JSON.stringify([...prefs.pinned]));
    renderFleetList();
    if (selectedMmsi === mmsi) renderSheet();
  }

  function openSheet(mmsi) {
    selectedMmsi = mmsi;
    renderMarkers();
    renderSheet();
    document.getElementById('sheetBackdrop').classList.remove('hidden');
  }

  function renderSheet() {
    const v = vessels.find((x) => x.boat.mmsi === selectedMmsi);
    if (!v) return;
    document.getElementById('sheetName').textContent = v.boat.name;
    document.getElementById('sheetMeta').textContent = `${v.boat.vesselClass} • ${v.boat.owner} • MMSI ${v.boat.mmsi}`;
    const pinBtn = document.getElementById('sheetPinBtn');
    const isPin = prefs.pinned.has(v.boat.mmsi);
    pinBtn.innerHTML = isPin ? '&#9733;' : '&#9734;';
    pinBtn.style.color = isPin ? '#f59e0b' : '';

    const cat = getCategory(v);
    const st = document.getElementById('sheetStatus');
    if (cat === 'moored') {
      st.className = 'sheet-status pill-moored';
      st.textContent = `MOORED / STATIONARY (${formatDuration(v.live.stationarySinceMs)}) — Good window to board`;
    } else if (cat === 'underway') {
      st.className = 'sheet-status pill-underway';
      st.textContent = `UNDERWAY — Moving at ${v.live.sog.toFixed(1)} knots`;
    } else {
      st.className = 'sheet-status pill-offline';
      st.textContent = 'WAITING FOR AIS PING';
    }

    const dist = formatDist(v.live?.lat, v.live?.lon);
    document.getElementById('sheetPort').textContent = (v.live?.portZone || v.boat.homePort) + (dist ? ` (${dist})` : '');
    document.getElementById('sheetSpeed').textContent = v.live ? `${v.live.sog.toFixed(1)} kn / ${v.live.heading}°` : '—';
    document.getElementById('sheetCoords').textContent = v.live ? `${v.live.lat.toFixed(5)}, ${v.live.lon.toFixed(5)}` : '—';
    document.getElementById('sheetPing').textContent = v.live ? formatAgo(v.live.lastSeenMs) : 'Never';

    const dirBtn = document.getElementById('sheetDirBtn');
    if (v.live) {
      dirBtn.href = getDirectionsUrl(v.live.lat, v.live.lon);
      dirBtn.classList.remove('hidden');
    } else {
      dirBtn.classList.add('hidden');
    }
    document.getElementById('sheetMtBtn').href = `https://www.marinetraffic.com/en/ais/details/ships/mmsi:${v.boat.mmsi}`;
    const noteEl = document.getElementById('sheetNoteInput');
    if (document.activeElement !== noteEl) noteEl.value = v.boat.note || '';
  }

  // Polling live 24/7 relay
  async function fetchState() {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      connection = data.connection || connection;
      vessels = data.vessels || [];
      renderHeader();
      renderMarkers();
      renderFleetList();
      if (selectedMmsi) renderSheet();
    } catch {
      connection = { status: 'error', message: 'Relay unreachable — retrying...' };
      renderHeader();
    }
  }

  // UI Events
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-view').forEach((v) => v.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
      if (btn.dataset.tab === 'tabMap') setTimeout(() => map.invalidateSize(), 60);
    });
  });

  document.getElementById('mooredOnlyBtn').addEventListener('click', (e) => {
    mooredOnly = !mooredOnly;
    e.target.classList.toggle('active-green', mooredOnly);
    e.target.textContent = mooredOnly ? 'Moored Only' : 'All Tugs';
    renderMarkers();
  });

  document.querySelectorAll('.port-jump').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = PORTS[btn.dataset.port];
      if (p) map.setView([p[0], p[1]], p[2], { animate: true });
    });
  });

  document.getElementById('toggleLayerBtn').addEventListener('click', () => {
    mapStyle = mapStyle === 'satellite' ? 'street' : 'satellite';
    syncMapTiles();
  });

  document.getElementById('myLocBtn').addEventListener('click', () => {
    if (userLoc) map.setView(userLoc, 13, { animate: true });
  });

  document.getElementById('fitFleetBtn').addEventListener('click', () => {
    const pts = vessels.filter((v) => v.live).map((v) => [v.live.lat, v.live.lon]);
    if (pts.length > 0) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 12 });
  });

  document.getElementById('searchInput').addEventListener('input', (e) => { searchQuery = e.target.value; renderFleetList(); });
  document.getElementById('portFilter').addEventListener('change', (e) => { portFilter = e.target.value; renderFleetList(); });
  document.querySelectorAll('.status-tab').forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll('.status-tab').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      statusFilter = b.dataset.status;
      renderFleetList();
    });
  });

  document.getElementById('sheetCloseBtn').addEventListener('click', () => {
    document.getElementById('sheetBackdrop').classList.add('hidden');
    selectedMmsi = null;
    renderMarkers();
  });
  document.getElementById('sheetBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'sheetBackdrop') {
      document.getElementById('sheetBackdrop').classList.add('hidden');
      selectedMmsi = null;
      renderMarkers();
    }
  });
  document.getElementById('sheetPinBtn').addEventListener('click', () => { if (selectedMmsi) togglePin(selectedMmsi); });
  document.getElementById('sheetMapBtn').addEventListener('click', () => {
    const v = vessels.find((x) => x.boat.mmsi === selectedMmsi);
    document.getElementById('sheetBackdrop').classList.add('hidden');
    document.querySelector('[data-tab="tabMap"]').click();
    if (v?.live) map.setView([v.live.lat, v.live.lon], 15, { animate: true });
  });
  document.getElementById('sheetCopyBtn').addEventListener('click', async () => {
    const v = vessels.find((x) => x.boat.mmsi === selectedMmsi);
    if (!v?.live) return;
    const txt = `${v.live.lat.toFixed(5)}, ${v.live.lon.toFixed(5)}`;
    try { await navigator.clipboard.writeText(txt); } catch {}
    const btn = document.getElementById('sheetCopyBtn');
    btn.textContent = 'Copied!';
    setTimeout(() => (btn.textContent = 'Copy Coords'), 1400);
  });
  document.getElementById('sheetSaveNoteBtn').addEventListener('click', async () => {
    if (!selectedMmsi) return;
    const note = document.getElementById('sheetNoteInput').value.trim();
    const btn = document.getElementById('sheetSaveNoteBtn');
    btn.textContent = 'Saving...';
    const res = await fetch(`/api/fleet/${encodeURIComponent(selectedMmsi)}/note`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note }),
    });
    btn.textContent = res.ok ? 'Saved!' : 'Error';
    setTimeout(() => (btn.textContent = 'Save'), 1200);
    fetchState();
  });

  // Settings bindings
  function syncSettingsUI() {
    document.querySelectorAll('[data-theme-set]').forEach((b) => b.classList.toggle('active', b.dataset.themeSet === prefs.theme));
    document.querySelectorAll('[data-map-default]').forEach((b) => b.classList.toggle('active', b.dataset.mapDefault === prefs.defaultMap));
    document.querySelectorAll('[data-unit-set]').forEach((b) => b.classList.toggle('active', b.dataset.unitSet === prefs.unit));
    document.querySelectorAll('[data-nav-set]').forEach((b) => b.classList.toggle('active', b.dataset.navSet === prefs.navApp));
    document.getElementById('homePortSelect').value = prefs.homePort;
    document.getElementById('showLabelsToggle').checked = prefs.showLabels;
  }

  document.querySelectorAll('[data-theme-set]').forEach((b) => b.addEventListener('click', () => {
    prefs.theme = b.dataset.themeSet; localStorage.setItem('gh_theme', prefs.theme); applyTheme();
  }));
  document.getElementById('homePortSelect').addEventListener('change', (e) => {
    prefs.homePort = e.target.value; localStorage.setItem('gh_home_port', prefs.homePort);
    const p = PORTS[prefs.homePort]; if (p) map.setView([p[0], p[1]], p[2]);
  });
  document.querySelectorAll('[data-map-default]').forEach((b) => b.addEventListener('click', () => {
    prefs.defaultMap = b.dataset.mapDefault; mapStyle = prefs.defaultMap;
    localStorage.setItem('gh_default_map', prefs.defaultMap); syncMapTiles(); syncSettingsUI();
  }));
  document.getElementById('showLabelsToggle').addEventListener('change', (e) => {
    prefs.showLabels = e.target.checked; localStorage.setItem('gh_show_labels', String(prefs.showLabels)); renderMarkers();
  });
  document.querySelectorAll('[data-unit-set]').forEach((b) => b.addEventListener('click', () => {
    prefs.unit = b.dataset.unitSet; localStorage.setItem('gh_unit', prefs.unit); syncSettingsUI(); renderFleetList();
  }));
  document.querySelectorAll('[data-nav-set]').forEach((b) => b.addEventListener('click', () => {
    prefs.navApp = b.dataset.navSet; localStorage.setItem('gh_nav_app', prefs.navApp); syncSettingsUI();
  }));

  applyTheme();
  fetchState();
  setInterval(fetchState, 10000);
})();

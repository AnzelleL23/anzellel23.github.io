(() => {
  'use strict';
  const root = document.querySelector('[data-dive-log]');
  if (!root) return;
  const find = name => root.querySelector(`[data-dive-${name}]`);
  const ui = Object.fromEntries(['map', 'reset', 'stats', 'locations', 'locations-label',
    'count', 'countries', 'countries-label', 'loading', 'help', 'status'].map(name => [name, find(name)]));

  function element(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  const text = value => typeof value === 'string' ? value.trim() : '';
  function number(value) {
    if (!['number', 'string'].includes(typeof value) || value === '') return null;
    if (typeof value === 'string' && !value.trim()) return null;
    const result = Number(value);
    return Number.isFinite(result) ? result : null;
  }

  let data;
  try { data = JSON.parse(root.dataset.locations || '[]'); } catch (_) { data = []; }
  const ids = new Set();
  const locations = (Array.isArray(data) ? data : []).filter(entry => {
    if (!entry || !text(entry.location) || !text(entry.id) || ids.has(text(entry.id))) return false;
    ids.add(text(entry.id));
    return true;
  }).map(entry => {
    const latitude = number(entry.latitude);
    const longitude = number(entry.longitude);
    const dives = number(entry.dives);
    const hasCoordinates = latitude !== null && longitude !== null &&
      latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
    return {
      id: text(entry.id), location: text(entry.location), country: text(entry.country),
      latitude, longitude, hasCoordinates,
      dives: dives !== null && Number.isSafeInteger(dives) && dives >= 0 ? dives : null,
      favourite: text(entry.favourite_site), comments: text(entry.comments),
      highlights: (Array.isArray(entry.highlights) ? entry.highlights :
        typeof entry.highlights === 'string' ? [entry.highlights] : []).map(text).filter(Boolean)
    };
  });
  const countries = new Set(locations.map(place => place.country.toLocaleLowerCase()).filter(Boolean));
  ui.locations.textContent = String(locations.length);
  ui['locations-label'].textContent = locations.length === 1 ? 'location' : 'locations';
  ui.count.textContent = locations.some(place => place.dives !== null)
    ? String(locations.reduce((total, place) => total + (place.dives || 0), 0)) : '—';
  ui.countries.textContent = String(countries.size);
  ui['countries-label'].textContent = countries.size === 1 ? 'country' : 'countries';
  ui.stats.hidden = false;

  // Build both lists from the same data as the map, so they stay in sync.
  const groupsByCountry = new Map();
  for (const place of locations) {
    const key = place.country.toLocaleLowerCase();
    if (!groupsByCountry.has(key)) groupsByCountry.set(key, {
      country: place.country || 'Country not added', places: []
    });
    groupsByCountry.get(key).places.push(place);
  }
  const countryGroups = [...groupsByCountry.values()]
    .sort((a, b) => a.country.localeCompare(b.country, 'en'));
  countryGroups.forEach(group => group.places.sort((a, b) => a.location.localeCompare(b.location, 'en')));

  const summary = element('dialog', 'dive-log__summary');
  summary.id = 'dive-log-summary';
  summary.setAttribute('aria-labelledby', 'dive-log-summary-title');
  const summaryHeader = element('div', 'dive-log__summary-header');
  const summaryTitle = element('h4');
  summaryTitle.id = 'dive-log-summary-title';
  const summaryClose = element('button', 'dive-log__summary-close', '×');
  summaryClose.type = 'button';
  summaryClose.setAttribute('aria-label', 'Close list');
  summaryClose.autofocus = true;
  const summaryBody = element('div', 'dive-log__summary-body');
  summaryHeader.append(summaryTitle, summaryClose);
  summary.append(summaryHeader, summaryBody);
  root.append(summary);
  summaryClose.addEventListener('click', () => summary.close());
  summary.addEventListener('click', event => {
    if (event.target !== summary) return;
    const rect = summary.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) summary.close();
  });

  let focusLocation;
  function openSummary(kind) {
    summaryBody.replaceChildren();
    if (kind === 'countries') {
      summaryTitle.textContent = `${countries.size} ${countries.size === 1 ? 'country' : 'countries'}`;
      const list = element('ul');
      countryGroups.filter(group => group.places[0].country).forEach(group => {
        list.append(element('li', '', group.country));
      });
      summaryBody.append(list.childElementCount ? list : element('p', '', 'No countries added yet.'));
    } else {
      summaryTitle.textContent = `${locations.length} dive ${locations.length === 1 ? 'location' : 'locations'}`;
      for (const group of countryGroups) {
        const section = element('section', 'dive-log__summary-group');
        section.append(element('h5', '', `${group.country} (${group.places.length})`));
        const list = element('ul');
        for (const place of group.places) {
          const item = element('li');
          if (place.hasCoordinates && focusLocation) {
            const link = element('button', 'dive-log__location-link', place.location);
            link.type = 'button';
            link.addEventListener('click', () => {
              summary.close();
              focusLocation(place.id);
            });
            item.append(link);
          } else item.textContent = place.location;
          list.append(item);
        }
        section.append(list);
        summaryBody.append(section);
      }
      if (!locations.length) summaryBody.append(element('p', '', 'No dive locations added yet.'));
    }
    summary.showModal();
  }
  find('show-countries').addEventListener('click', () => openSummary('countries'));
  find('show-locations').addEventListener('click', () => openSummary('locations'));

  function entryContent(place) {
    const body = element('div', 'dive-log__entry');
    const facts = element('dl', 'dive-log__facts');
    for (const [label, value] of [
      ['Location', [place.location, place.country].filter(Boolean).join(', ')],
      ['Dives logged', place.dives === null ? 'Not added yet' : String(place.dives)],
      ['Favourite dive site', place.favourite || 'Still choosing']
    ]) {
      facts.append(element('dt', '', label), element('dd', '', value));
    }
    body.append(facts, element('h5', '', 'Highlights'));
    if (place.highlights.length) {
      const list = element('ul');
      place.highlights.forEach(item => list.append(element('li', '', item)));
      body.append(list);
    } else body.append(element('p', '', 'More memories to come.'));
    body.append(element('h5', '', 'Comments'), element('p', '', place.comments || 'Notes to come.'));
    return body;
  }

  function status(message) {
    ui.status.textContent = message;
    ui.status.hidden = !message;
  }
  if (!window.L) {
    ui.loading.hidden = true;
    ui.map.classList.add('is-unavailable');
    status('The interactive map is unavailable right now. Please try again later.');
    return;
  }

  const L = window.L;
  const map = L.map(ui.map, {
    crs: L.CRS.EPSG4326,
    minZoom: -1, maxZoom: 8, zoomSnap: 0.25,
    scrollWheelZoom: false, worldCopyJump: false,
    maxBounds: [[-100, -205], [100, 205]], maxBoundsViscosity: 0.85,
    attributionControl: true
  });
  map.attributionControl.addAttribution('Land: <a href="https://www.naturalearthdata.com/">Natural Earth</a>');
  const worldBounds = L.latLngBounds([[-90, -180], [90, 180]]);
  function worldView() {
    map.closePopup();
    map.fitBounds(worldBounds, { padding: [10, 10], animate: false });
  }
  // Start over Southeast Asia, even when the log includes other regions.
  const defaultBounds = L.latLngBounds([[-12, 94], [21, 129]]);
  map.fitBounds(defaultBounds, { padding: [20, 20], animate: false });
  ui.reset.hidden = false; ui.help.hidden = false;
  ui.reset.addEventListener('click', worldView);

  function icon() {
    const wrapper = element('span', 'dive-map-pin');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 28 36'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M14 35C11 31 2 22 2 14a12 12 0 0 1 24 0c0 8-9 17-12 21Z');
    path.setAttribute('fill', 'currentColor'); path.setAttribute('stroke', '#ffffff'); path.setAttribute('stroke-width', '2');
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', '14'); dot.setAttribute('cy', '14'); dot.setAttribute('r', '4.5'); dot.setAttribute('fill', '#ffffff');
    svg.append(path, dot); wrapper.append(svg);
    return L.divIcon({ html: wrapper, className: 'dive-map-pin-wrap',
      iconSize: [28, 36], iconAnchor: [14, 35], popupAnchor: [0, -30] });
  }

  const markers = new Map();
  for (const place of locations.filter(place => place.hasCoordinates)) {
    const popup = element('article', 'dive-log__popup');
    popup.append(element('h4', '', place.location));
    if (place.country) popup.append(element('p', 'dive-log__popup-country', place.country));
    popup.append(entryContent(place));
    const marker = L.marker([place.latitude, place.longitude], {
      icon: icon(), title: place.location, keyboard: true, riseOnHover: true
    }).addTo(map).bindPopup(popup, {
      maxWidth: 310, minWidth: 200, maxHeight: 245, autoPanPadding: [16, 16]
    });
    marker.getElement().setAttribute('aria-label', `Open dive log for ${place.location}`);
    markers.set(place.id, marker);
  }
  focusLocation = id => {
    const marker = markers.get(id);
    if (!marker) return;
    map.setView(marker.getLatLng(), Math.max(map.getZoom(), 7), { animate: false });
    marker.openPopup();
    // Move keyboard focus from the closed list to the selected map pin.
    marker.getElement().focus({ preventScroll: true });
    ui.map.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  if (locations.some(place => !place.hasCoordinates)) {
    status('Some dive locations do not have valid map coordinates yet.');
  }

  const landStyle = () => {
    const css = getComputedStyle(root);
    return { fillColor: css.getPropertyValue('--dive-land').trim() || '#f9faf5',
      color: css.getPropertyValue('--dive-coast').trim() || '#a8c5cc',
      weight: 0.65, fillOpacity: 1, opacity: 1, interactive: false };
  };
  let landLayer;
  const themeObserver = new MutationObserver(() => {
    if (landLayer) landLayer.setStyle(landStyle());
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  async function loadLand() {
    let timeout;
    try {
      const inline = root.querySelector('[data-dive-land-json]');
      let geography;
      if (inline) geography = JSON.parse(inline.textContent);
      else {
        const controller = new AbortController();
        timeout = setTimeout(() => controller.abort(), 15000);
        const response = await fetch(root.dataset.landUrl, { signal: controller.signal });
        if (!response.ok) throw new Error('Map background request failed');
        geography = await response.json();
      }
      if (!geography || geography.type !== 'FeatureCollection' || !Array.isArray(geography.features)) {
        throw new Error('Invalid map geometry');
      }
      landLayer = L.geoJSON(geography, { renderer: L.canvas({ padding: 0.25 }),
        style: landStyle, interactive: false }).addTo(map);
      landLayer.bringToBack();
    } catch (_) {
      status(markers.size
        ? 'The map background could not be loaded. You can still select the dive pins.'
        : 'The map background could not be loaded. Please try again later.');
    } finally {
      clearTimeout(timeout);
      ui.loading.hidden = true;
    }
  }
  loadLand();
  if (window.ResizeObserver) {
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false, pan: false });
    });
    resizeObserver.observe(ui.map);
  } else window.addEventListener('resize', () => map.invalidateSize({ animate: false, pan: false }));
})();

(() => {
  'use strict';
  const root = document.querySelector('[data-dive-log]');
  if (!root) return;
  const find = name => root.querySelector(`[data-dive-${name}]`);
  const ui = Object.fromEntries(['map', 'reset', 'stats', 'locations', 'locations-label',
    'count', 'countries', 'countries-label', 'loading', 'help', 'status', 'empty',
    'places', 'list'].map(name => [name, find(name)]));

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
  ui.count.textContent = String(locations.reduce((total, place) => total + (place.dives || 0), 0));
  ui.countries.textContent = String(countries.size);
  ui['countries-label'].textContent = countries.size === 1 ? 'country' : 'countries';
  ui.stats.hidden = false;
  ui.empty.hidden = locations.length !== 0;
  ui.places.hidden = locations.length === 0;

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

  const cards = new Map();
  for (const place of locations) {
    const card = element('details', 'dive-log__place');
    const summary = element('summary', '', place.location);
    if (place.country) summary.append(element('span', 'dive-log__place-country', place.country));
    const body = element('div', 'dive-log__place-body');
    body.append(entryContent(place));
    const show = element('button', 'dive-log__show', 'Show on map');
    show.type = 'button'; show.hidden = true;
    body.append(show); card.append(summary, body); ui.list.append(card);
    cards.set(place.id, { card, show });
  }

  function status(message) {
    ui.status.textContent = message;
    ui.status.hidden = !message;
  }
  if (!window.L) {
    ui.loading.hidden = true;
    ui.map.classList.add('is-unavailable');
    status('The interactive map is unavailable right now. Any saved dive logs are listed below.');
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
  worldView();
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
    const { card, show } = cards.get(place.id);
    marker.on('popupopen', () => {
      cards.forEach(record => record.card.classList.remove('is-selected'));
      card.classList.add('is-selected');
      card.open = true;
    });
    marker.on('popupclose', () => card.classList.remove('is-selected'));
    show.hidden = false;
    show.addEventListener('click', () => {
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 3.5), { animate: false });
      marker.openPopup();
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      ui.map.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    });
    markers.set(place.id, marker);
  }
  if (markers.size) {
    map.fitBounds(L.latLngBounds([...markers.values()].map(marker => marker.getLatLng())),
      { padding: [45, 45], maxZoom: 3.5, animate: false });
  }
  if (locations.some(place => !place.hasCoordinates)) {
    status('Some locations are listed below but do not have a map pin yet.');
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
      status('The map background could not be loaded. You can still read any saved dive logs below.');
    } finally {
      clearTimeout(timeout);
      ui.loading.hidden = true;
    }
  }
  loadLand();
  if (window.ResizeObserver) {
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false, pan: false });
      if (!locations.length) worldView();
    });
    resizeObserver.observe(ui.map);
  } else window.addEventListener('resize', () => map.invalidateSize({ animate: false, pan: false }));
})();

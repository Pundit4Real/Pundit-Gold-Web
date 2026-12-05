import { inspectPhoto } from './screen.mjs?v=4';

const get = id => document.getElementById(id);
const photo = get('photo');
const marks = get('marks');
const preview = photo.parentElement;
const context = photo.getContext('2d', { willReadFrequently: true });
const key = 'pundit-gold-field-observations';
let selection = 0;
let summary = '';

function showStats(areas, photoPixels) {
  let highlighted = 0;
  let largest = 0;
  for (const area of areas) {
    highlighted += area.pixels;
    largest = Math.max(largest, area.pixels);
  }
  const formatCoverage = pixels => {
    const percent = 100 * pixels / photoPixels;
    return percent > 0 && percent < .01 ? '<0.01%' : percent.toFixed(2) + '%';
  };
  get('stat-count').textContent = areas.length;
  get('stat-coverage').textContent = formatCoverage(highlighted);
  get('stat-largest').textContent = formatCoverage(largest);
  get('scan-stats').hidden = false;
}

async function scan(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const selected = ++selection;
  get('save').disabled = true;
  get('overlay-control').hidden = true;
  get('scan-stats').hidden = true;
  preview.hidden = true;
  get('result').textContent = 'Scanning photo…';
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (selected !== selection) return;
    const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    photo.width = marks.width = width;
    photo.height = marks.height = height;
    context.drawImage(image, 0, 0, width, height);
    const areas = inspectPhoto(context.getImageData(0, 0, width, height));
    const overlay = marks.getContext('2d');
    overlay.lineWidth = Math.max(2, Math.max(width, height) / 320);
    overlay.strokeStyle = '#ffe16c';
    for (const { x, y, w, h } of areas) {
      overlay.beginPath();
      overlay.roundRect(x - 3, y - 3, w + 6, h + 6, 4);
      overlay.stroke();
    }
    summary = areas.length ? areas.length + (areas.length === 1 ? ' area to inspect.' : ' areas to inspect.') : 'No areas highlighted.';
    get('result').textContent = summary;
    showStats(areas, width * height);
    get('overlay-control').hidden = !areas.length;
    marks.hidden = !get('overlay').checked;
    preview.hidden = false;
    get('save').disabled = false;
  } catch {
    if (selected === selection) get('result').textContent = 'Could not read this image. Try a JPEG or PNG.';
  } finally {
    URL.revokeObjectURL(url);
  }
}
get('camera').addEventListener('change', scan);
get('upload').addEventListener('change', scan);
get('overlay').addEventListener('change', event => { marks.hidden = !event.target.checked; });

function readLog() {
  return JSON.parse(localStorage.getItem(key) ?? '[]');
}
function showLog(entries) {
  get('log').replaceChildren(...entries.map(({ title, notes, date, summary }) => {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    const detail = document.createElement('p');
    const meta = document.createElement('small');
    name.textContent = title;
    detail.textContent = notes;
    meta.textContent = new Date(date).toLocaleDateString() + ' · ' + summary;
    item.append(name, detail, meta);
    return item;
  }));
}
document.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  if (get('save').disabled) return;
  const title = get('name').value.trim();
  if (!title) {
    get('log-status').textContent = 'Enter a sample name.';
    return;
  }
  try {
    const entries = readLog();
    entries.unshift({ title, notes: get('notes').value.trim(), summary, date: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(entries));
    showLog(entries);
    event.target.reset();
    get('log-status').textContent = 'Sample saved on this device.';
  } catch {
    get('log-status').textContent = 'Browser storage is unavailable.';
  }
});
try { showLog(readLog()); } catch { get('log-status').textContent = 'Could not read the field log.'; }

if ('serviceWorker' in navigator) {
  const workers = navigator.serviceWorker;
  let controller = workers.controller;
  workers.addEventListener('controllerchange', () => {
    if (controller && controller !== workers.controller) {
      get('reload').hidden = false;
      get('offline').textContent = 'Update ready';
    }
    controller = workers.controller;
  });
  get('reload').onclick = () => {
    if ((!selection && !get('name').value && !get('notes').value) ||
        confirm('Reload now? The open photo and unsaved form entries will clear.')) location.reload();
  };
  workers.register('./sw.js', { updateViaCache: 'none' }).then(registration => {
    const check = () => {
      if (navigator.onLine && !document.hidden) registration.update().catch(() => {});
    };
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    return workers.ready;
  }).then(() => {
    if (get('reload').hidden) get('offline').textContent = 'Ready offline';
  }).catch(() => { get('offline').textContent = 'Offline setup unavailable'; });
}

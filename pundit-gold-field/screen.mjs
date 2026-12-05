export function inspectPhoto({ data, width, height }) {
  const mask = new Uint8Array(width * height);
  const yellow = (r, g, b) => r >= 155 && g >= 120 && g <= r * 1.05 &&
    r <= g * 1.55 && g - b >= 45 && r - b >= r * .3;
  const paleYellow = (r, g, b) => r >= 145 && g >= 120 && r - g >= 5 &&
    r <= g * 1.3 && g - b >= 12 && r - b >= 24;
  const light = i => .21 * data[i] + .72 * data[i + 1] + .07 * data[i + 2];
  const warmth = i => (data[i] + data[i + 1]) / 2 - data[i + 2];
  for (let i = 0; i < mask.length; i++) {
    const offset = i * 4;
    if (data[offset + 3] < 240) continue;
    const r = data[offset], g = data[offset + 1], b = data[offset + 2];
    if (yellow(r, g, b)) mask[i] = 2;
    else if (paleYellow(r, g, b)) mask[i] = 1;
  }

  const areas = [];
  const maxSide = Math.max(8, Math.round(Math.max(width, height) * .12));
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const pending = [i];
    let strong = Number(mask[i] === 2);
    mask[i] = 0;
    let left = i % width, right = left, top = Math.floor(i / width), bottom = top;
    let total = 0, totalWarmth = 0;
    for (const point of pending) {
      const x = point % width, y = Math.floor(point / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      total += light(point * 4);
      totalWarmth += warmth(point * 4);
      for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++) {
        for (let col = Math.max(0, x - 1); col <= Math.min(width - 1, x + 1); col++) {
          const next = row * width + col;
          if (!mask[next]) continue;
          if (mask[next] === 2) strong++;
          mask[next] = 0;
          pending.push(next);
        }
      }
    }
    const w = right - left + 1, h = bottom - top + 1;
    if (pending.length < 4 || Math.max(w, h) > maxSide) continue;

    const margin = Math.max(3, Math.ceil(Math.max(w, h) / 3));
    let nearby = 0, nearbyWarmth = 0, count = 0;
    for (let y = Math.max(0, top - margin); y <= Math.min(height - 1, bottom + margin); y++) {
      for (let x = Math.max(0, left - margin); x <= Math.min(width - 1, right + margin); x++) {
        if (x >= left && x <= right && y >= top && y <= bottom) continue;
        const offset = (y * width + x) * 4;
        if (data[offset + 3] < 240) continue;
        nearby += light(offset);
        nearbyWarmth += warmth(offset);
        count++;
      }
    }
    if (!count) continue;
    const lightContrast = total / pending.length - nearby / count;
    const warmthContrast = totalWarmth / pending.length - nearbyWarmth / count;
    const brightFleck = strong >= 4 && lightContrast >= 23;
    // Cloudy plastic washes out color. Require local warmth as well as brightness.
    const faintFleck = pending.length >= 6 && warmthContrast >= 17 && lightContrast >= 10;
    if (brightFleck || faintFleck) {
      areas.push({ x: left, y: top, w, h, pixels: pending.length });
    }
  }
  return areas;
}

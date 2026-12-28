export type UnitCategory = 'length' | 'weight' | 'temperature' | 'data' | 'speed' | 'area' | 'volume' | 'time';

export interface UnitDef {
  id: string;
  label: string;
  toBase: number; // ignored for temperature
}

export const UNIT_CATEGORIES: Record<UnitCategory, { label: string; units: UnitDef[] }> = {
  length: {
    label: 'Length',
    units: [
      { id: 'm', label: 'Meters (m)', toBase: 1 },
      { id: 'km', label: 'Kilometers (km)', toBase: 1000 },
      { id: 'cm', label: 'Centimeters (cm)', toBase: 0.01 },
      { id: 'mm', label: 'Millimeters (mm)', toBase: 0.001 },
      { id: 'mi', label: 'Miles (mi)', toBase: 1609.344 },
      { id: 'yd', label: 'Yards (yd)', toBase: 0.9144 },
      { id: 'ft', label: 'Feet (ft)', toBase: 0.3048 },
      { id: 'in', label: 'Inches (in)', toBase: 0.0254 },
      { id: 'px', label: 'CSS Pixels (96dpi)', toBase: 0.0254 / 96 },
    ],
  },
  weight: {
    label: 'Weight / Mass',
    units: [
      { id: 'kg', label: 'Kilograms (kg)', toBase: 1 },
      { id: 'g', label: 'Grams (g)', toBase: 0.001 },
      { id: 'mg', label: 'Milligrams (mg)', toBase: 0.000001 },
      { id: 't', label: 'Metric Tons (t)', toBase: 1000 },
      { id: 'lb', label: 'Pounds (lb)', toBase: 0.45359237 },
      { id: 'oz', label: 'Ounces (oz)', toBase: 0.028349523 },
    ],
  },
  temperature: {
    label: 'Temperature',
    units: [
      { id: 'c', label: 'Celsius (°C)', toBase: 1 },
      { id: 'f', label: 'Fahrenheit (°F)', toBase: 1 },
      { id: 'k', label: 'Kelvin (K)', toBase: 1 },
    ],
  },
  data: {
    label: 'Digital Storage',
    units: [
      { id: 'b', label: 'Bytes (B)', toBase: 1 },
      { id: 'kb', label: 'Kilobytes (KB, 1024)', toBase: 1024 },
      { id: 'mb', label: 'Megabytes (MB)', toBase: 1024 ** 2 },
      { id: 'gb', label: 'Gigabytes (GB)', toBase: 1024 ** 3 },
      { id: 'tb', label: 'Terabytes (TB)', toBase: 1024 ** 4 },
      { id: 'kbit', label: 'Kilobits (Kbit)', toBase: 125 },
      { id: 'mbit', label: 'Megabits (Mbit)', toBase: 125000 },
    ],
  },
  speed: {
    label: 'Speed',
    units: [
      { id: 'ms', label: 'Meters/sec (m/s)', toBase: 1 },
      { id: 'kmh', label: 'Kilometers/hr (km/h)', toBase: 1 / 3.6 },
      { id: 'mph', label: 'Miles/hr (mph)', toBase: 0.44704 },
      { id: 'kn', label: 'Knots (kn)', toBase: 0.514444 },
    ],
  },
  area: {
    label: 'Area',
    units: [
      { id: 'm2', label: 'Square Meters (m²)', toBase: 1 },
      { id: 'km2', label: 'Square Kilometers (km²)', toBase: 1e6 },
      { id: 'ft2', label: 'Square Feet (ft²)', toBase: 0.09290304 },
      { id: 'ac', label: 'Acres', toBase: 4046.8564 },
      { id: 'ha', label: 'Hectares', toBase: 10000 },
    ],
  },
  volume: {
    label: 'Volume',
    units: [
      { id: 'l', label: 'Liters (L)', toBase: 1 },
      { id: 'ml', label: 'Milliliters (mL)', toBase: 0.001 },
      { id: 'm3', label: 'Cubic Meters (m³)', toBase: 1000 },
      { id: 'gal', label: 'US Gallons (gal)', toBase: 3.78541178 },
      { id: 'cup', label: 'US Cups', toBase: 0.23658824 },
    ],
  },
  time: {
    label: 'Time',
    units: [
      { id: 's', label: 'Seconds (s)', toBase: 1 },
      { id: 'ms', label: 'Milliseconds (ms)', toBase: 0.001 },
      { id: 'min', label: 'Minutes (min)', toBase: 60 },
      { id: 'h', label: 'Hours (h)', toBase: 3600 },
      { id: 'd', label: 'Days (d)', toBase: 86400 },
      { id: 'wk', label: 'Weeks (wk)', toBase: 604800 },
    ],
  },
};

export function convertUnit(category: UnitCategory, value: number, fromId: string, toId: string): number {
  if (!Number.isFinite(value)) return NaN;
  if (category === 'temperature') {
    let c = value;
    if (fromId === 'f') c = (value - 32) * (5 / 9);
    else if (fromId === 'k') c = value - 273.15;

    if (toId === 'f') return c * (9 / 5) + 32;
    if (toId === 'k') return c + 273.15;
    return c;
  }
  const units = UNIT_CATEGORIES[category].units;
  const from = units.find((u) => u.id === fromId);
  const to = units.find((u) => u.id === toId);
  if (!from || !to) return NaN;
  return (value * from.toBase) / to.toBase;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function simplifyAspectRatio(w: number, h: number): { rw: number; rh: number; decimal: number } {
  if (w <= 0 || h <= 0) return { rw: 0, rh: 0, decimal: 0 };
  const d = gcd(w, h);
  return { rw: Math.round(w / d), rh: Math.round(h / d), decimal: Number((w / h).toFixed(4)) };
}

export function formatRelativeTime(epochMs: number, nowMs = Date.now()): string {
  const diffSec = Math.round((epochMs - nowMs) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60) return rtf.format(diffSec, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
  if (abs < 2592000) return rtf.format(Math.round(diffSec / 86400), 'day');
  if (abs < 31536000) return rtf.format(Math.round(diffSec / 2592000), 'month');
  return rtf.format(Math.round(diffSec / 31536000), 'year');
}

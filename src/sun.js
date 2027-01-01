// Where the sun is in the sky, for a place, a day of the year and a local
// clock time. Uses the NOAA approximation (good to well under a degree).

import { HOUSE, WALL_NORMALS, entranceWall } from './house-data.js';

export const YEAR = 2026;
export const STOCKHOLM = { latitude: 59.3293, longitude: 18.0686 };

const RAD = Math.PI / 180;

// Local clock time in Sweden is UTC+1, or UTC+2 in summer time (CEST), which
// runs from the last Sunday of March to the last Sunday of October, switching
// at 01:00 UTC.
function lastSunday(year, month) {
  const d = new Date(Date.UTC(year, month + 1, 0)); // last day of the month
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d;
}

export function utcOffsetHours(date) {
  const year = date.getUTCFullYear();
  const start = lastSunday(year, 2).getTime() + 3600e3; // March, 01:00 UTC
  const end = lastSunday(year, 9).getTime() + 3600e3; // October, 01:00 UTC
  const t = date.getTime();
  return t >= start && t < end ? 2 : 1;
}

// The date for a day of the year (1-based) and minutes after local midnight,
// as a UTC timestamp. Summer time is decided at local noon of that day.
export function localToDate(year, dayOfYear, minutes) {
  const noonUtc = new Date(Date.UTC(year, 0, dayOfYear, 11));
  const offset = utcOffsetHours(noonUtc);
  return new Date(Date.UTC(year, 0, dayOfYear) + (minutes - offset * 60) * 60e3);
}

// Sun position for a UTC date. Returns elevation above the horizon and
// azimuth as a compass bearing (0 = north, 90 = east), both in degrees.
export function sunPosition(date, { latitude, longitude } = STOCKHOLM) {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86400e3) + 1;
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;

  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hours - 12) / 24);
  const eqTime =
    229.18 *
    (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);

  const trueSolarMinutes = hours * 60 + eqTime + 4 * longitude;
  const hourAngle = (trueSolarMinutes / 4 - 180) * RAD;
  const lat = latitude * RAD;

  const cosZenith =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
  const elevation = 90 - Math.acos(Math.max(-1, Math.min(1, cosZenith))) / RAD;
  const azimuthFromSouth = Math.atan2(
    Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)
  );
  const azimuth = (azimuthFromSouth / RAD + 180 + 360) % 360;
  return { elevation, azimuth };
}

// The sun for a day of the year and local minutes, with its direction as
// [x, y, z] in house coordinates. The entrance wall's outward normal points at
// HOUSE.entranceBearing; bearings turn clockwise seen from above, which in
// scene terms is from +X toward +Z.
export function sunAt(day, minutes) {
  const [nx, nz] = WALL_NORMALS[entranceWall()];
  const { elevation, azimuth } = sunPosition(localToDate(YEAR, day, minutes));
  const a = (azimuth - HOUSE.entranceBearing) * RAD;
  const h = Math.cos(elevation * RAD);
  return {
    minutes, elevation, azimuth,
    direction: [h * (nx * Math.cos(a) - nz * Math.sin(a)), Math.sin(elevation * RAD), h * (nx * Math.sin(a) + nz * Math.cos(a))],
  };
}

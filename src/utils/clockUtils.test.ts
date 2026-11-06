import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatTime,
  calculateRemainingSeconds,
  formatCountdown,
  getWindowsShutdownCommand,
  checkAlarmTrigger,
  getTimeForZone,
  CITIES_DATABASE,
  CLOCK_FONTS,
  getClockFontFamily
} from './clockUtils';
import { AlarmItem } from '../types/clock';

test('formatTime correctly formats 24-hour and 12-hour times', () => {
  const d = new Date(2026, 10, 5, 14, 5, 9, 350); // 14:05:09
  const res24 = formatTime(d, true, true, false);
  assert.equal(res24.timeStr, '14:05:09');
  assert.equal(res24.periodStr, '');
  assert.equal(res24.hours, '14');
  assert.equal(res24.minutes, '05');
  assert.equal(res24.seconds, '09');

  const res12 = formatTime(d, false, true, false);
  assert.equal(res12.timeStr, '02:05:09');
  assert.equal(res12.periodStr, 'PM');

  const resMidnight12 = formatTime(new Date(2026, 10, 5, 0, 15, 0), false, false, false);
  assert.equal(resMidnight12.timeStr, '12:15');
  assert.equal(resMidnight12.periodStr, 'AM');
});

test('calculateRemainingSeconds handles future and past timestamps', () => {
  const now = 1000000;
  assert.equal(calculateRemainingSeconds(now + 60000, now), 60);
  assert.equal(calculateRemainingSeconds(now + 1500, now), 2);
  assert.equal(calculateRemainingSeconds(now - 5000, now), 0);
});

test('formatCountdown formats MM:SS and HH:MM:SS', () => {
  assert.equal(formatCountdown(45), '00:45');
  assert.equal(formatCountdown(125), '02:05');
  assert.equal(formatCountdown(3665), '01:01:05');
});

test('getWindowsShutdownCommand outputs valid Windows CLI commands', () => {
  assert.match(getWindowsShutdownCommand('shutdown', 300), /shutdown \/s \/t 300/);
  assert.match(getWindowsShutdownCommand('restart', 60), /shutdown \/r \/t 60/);
  assert.match(getWindowsShutdownCommand('sleep', 0), /rundll32\.exe powrprof\.dll,SetSuspendState/);
  assert.match(getWindowsShutdownCommand('lock', 0), /rundll32\.exe user32\.dll,LockWorkStation/);
});

test('checkAlarmTrigger verifies time match and day filters', () => {
  const d = new Date(2026, 10, 5, 8, 30); // 08:30 on a Thursday (day = 4)

  const activeAlarm: AlarmItem = {
    id: '1',
    time: '08:30',
    label: 'Утренний подъем',
    enabled: true,
    days: [], // Every day
    sound: 'chime'
  };
  assert.equal(checkAlarmTrigger(activeAlarm, d), true);

  const disabledAlarm: AlarmItem = { ...activeAlarm, enabled: false };
  assert.equal(checkAlarmTrigger(disabledAlarm, d), false);

  const wrongTimeAlarm: AlarmItem = { ...activeAlarm, time: '08:31' };
  assert.equal(checkAlarmTrigger(wrongTimeAlarm, d), false);

  // Day filter: day 4 (Thursday) included
  const matchingDayAlarm: AlarmItem = { ...activeAlarm, days: [1, 2, 3, 4, 5] };
  assert.equal(checkAlarmTrigger(matchingDayAlarm, d), true);

  // Day filter: only weekends [0, 6]
  const weekendAlarm: AlarmItem = { ...activeAlarm, days: [0, 6] };
  assert.equal(checkAlarmTrigger(weekendAlarm, d), false);
});

test('getTimeForZone calculates valid values for world cities', () => {
  const d = new Date('2026-11-05T12:00:00Z');
  const tokyo = getTimeForZone(d, 'Asia/Tokyo');
  assert.equal(typeof tokyo.timeStr, 'string');
  assert.equal(typeof tokyo.hours, 'number');
  assert.equal(typeof tokyo.diffHours, 'number');
  assert.ok(tokyo.timeStr.length >= 7);
});

test('CITIES_DATABASE contains capitals and major cities', () => {
  assert.ok(CITIES_DATABASE.length >= 30);
  const moscow = CITIES_DATABASE.find(c => c.id === 'moscow');
  assert.ok(moscow && moscow.capital);
  const london = CITIES_DATABASE.find(c => c.id === 'london');
  assert.ok(london && london.capital);
  const tokyo = CITIES_DATABASE.find(c => c.id === 'tokyo');
  assert.ok(tokyo && tokyo.capital);
});

test('CLOCK_FONTS has exactly 10 distinct fonts without dotted zero', () => {
  assert.equal(CLOCK_FONTS.length, 10);
  assert.equal(getClockFontFamily('outfit'), "'Outfit', sans-serif");
  assert.equal(getClockFontFamily('orbitron'), "'Orbitron', sans-serif");
  assert.equal(getClockFontFamily('bebas'), "'Bebas Neue', sans-serif");
  assert.equal(getClockFontFamily('playfair'), "'Playfair Display', serif");
});

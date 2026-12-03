#!/usr/bin/env node
/**
 * ClanPulse smoke test.
 *
 * Проверяет три вещи, которые ломались чаще всего:
 *  1) живой сайт на GitHub Pages (есть ли ключевые маркеры);
 *  2) живой бот на Render (/health и /status JSON + команды);
 *  3) Supabase REST для таблиц Пульса (если задан SUPABASE_KEY).
 *
 * Запуск:  node tools/smoke.mjs
 * Env:     SITE_URL, BOT_URL, SUPABASE_URL, SUPABASE_KEY, SMOKE_TIMEOUT_MS
 * Код 1 — есть провалы, код 0 — всё хорошо.
 */
const SITE = process.env.SITE_URL || 'https://angrybambrbs.github.io/clanpulse/';
const BOT = (process.env.BOT_URL || 'https://clanpulse-bot.onrender.com').replace(/\/$/, '');
const SUPABASE = (process.env.SUPABASE_URL || 'https://jzfaggufycangmgwuuks.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_KEY || '';
const TIMEOUT = Number(process.env.SMOKE_TIMEOUT_MS || 20000);

let failed = 0;
const ok = (name, extra = '') => console.log(`✔ ${name}${extra ? ' — ' + extra : ''}`);
const bad = (name, extra = '') => { failed++; console.log(`✖ ${name}${extra ? ' — ' + extra : ''}`); };
const skip = (name, why = '') => console.log(`– ${name}${why ? ' — ' + why : ''} (пропущено)`);
const wait = (name, why = '') => console.log(`! ${name}${why ? ' — ' + why : ''}`);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function http(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    signal: AbortSignal.timeout(TIMEOUT),
    headers: { 'Cache-Control': 'no-cache', ...(opts.headers || {}) },
  });
  return { status: res.status, text: await res.text(), type: res.headers.get('content-type') || '' };
}

async function checkSite() {
  const markers = ['Пульс', 'viewPulse', 'og:image', 'discord.gg/YJPju8fydm'];
  let last = null;
  // После push Pages обновляется не мгновенно — ждём до ~2 минут.
  for (let attempt = 0; attempt < 9; attempt++) {
    try {
      last = await http(SITE);
      const missing = markers.filter(m => !last.text.includes(m));
      if (last.status === 200 && !missing.length) {
        ok('сайт', `${SITE} · ${last.text.length} байт · маркеры на месте`);
        return;
      }
      if (last.status === 200) last.missing = missing;
    } catch (e) {
      last = { status: 0, text: '', error: e.message };
    }
    if (attempt < 8) await sleep(15000);
  }
  if (!last) return bad('сайт', 'нет ответа');
  if (last.status !== 200) return bad('сайт', `status=${last.status}${last.error ? ' · ' + last.error : ''}`);
  bad('сайт', 'нет маркеров: ' + (last.missing || []).join(', '));
}

async function checkBot() {
  try {
    const health = await http(BOT + '/health');
    if (health.status === 200 && health.text.trim() === 'ok') ok('бот /health');
    else bad('бот /health', `status=${health.status} body=${health.text.slice(0, 40)}`);
  } catch (e) {
    bad('бот /health', e.message);
  }

  try {
    const res = await http(BOT + '/status');
    let data = null;
    try { data = JSON.parse(res.text); } catch (e) { /* не JSON */ }
    if (res.status !== 200 || !data) {
      return bad('бот /status', `status=${res.status} content-type=${res.type} body=${res.text.slice(0, 60)}`);
    }
    ok('бот /status — JSON', `commit=${data.commit || '?'}`);
    data.ready ? ok('бот готов (ready)') : bad('бот готов (ready)', 'ready=false');
    const commands = data.commands || {};
    const names = Array.isArray(commands.names) ? commands.names : [];
    names.length >= 20 ? ok('slash-команды', String(names.length)) : bad('slash-команды', `count=${names.length}`);
    const required = ['help', 'top', 'me', 'event', 'next', 'link'];
    const missing = required.filter(n => !names.includes(n));
    missing.length
      ? bad('ключевые команды', 'нет: ' + missing.join(', '))
      : ok('ключевые команды', required.join(', '));
  } catch (e) {
    bad('бот /status', e.message);
  }
}

async function checkBotSource() {
  // Ловит регрессию «бот.js заменили старой версией»: живой /status может быть старым,
  // а исходник на GitHub — уже сломанным (или наоборот).
  const raw = 'https://raw.githubusercontent.com/angrybambrbs/ClanPulse_BOT/main/discord-bot/bot.js';
  try {
    const res = await http(raw);
    if (res.status !== 200) return bad('исходник bot.js', `status=${res.status}`);
    const markers = ['renderSignupCard', 'SLASH_MAP', 'handleEventComponent', 'fetchPulseRank', 'fetchAttendance', "req.url === '/status'"];
    const missing = markers.filter(m => !res.text.includes(m));
    const lines = res.text.split('\n').length;
    if (missing.length) return bad('исходник bot.js', 'потеряны маркеры: ' + missing.join(', '));
    if (lines < 1200) return bad('исходник bot.js', `подозрительно мало строк: ${lines}`);
    ok('исходник bot.js', `${lines} строк · маркеры Wave 1 на месте`);
  } catch (e) {
    bad('исходник bot.js', e.message);
  }
}

async function httpSoft(url, opts = {}, tries = 3) {
  // GitHub-раннеры иногда не укладываются в таймаут до Supabase (eu-central-1),
  // хотя сайт и бот при этом живы. Повторяем только сетевые обрывы.
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      return await http(url, opts);
    } catch (e) {
      last = e;
      if (i < tries - 1) await sleep(1500 * (i + 1));
    }
  }
  throw last;
}

async function checkDb() {
  if (!KEY) return skip('Supabase REST', 'не задан SUPABASE_KEY');
  const headers = { apikey: KEY, Authorization: 'Bearer ' + KEY };
  for (const table of ['activity_events', 'event_slots', 'event_signups']) {
    try {
      // select=id вместо *: строки бывают тяжёлыми, а проверить нужно только доступ.
      const res = await httpSoft(`${SUPABASE}/rest/v1/${table}?select=id&limit=1`, { headers });
      (res.status === 200 || res.status === 206)
        ? ok(`Supabase ${table}`)
        : bad(`Supabase ${table}`, `status=${res.status} ${res.text.slice(0, 80)}`);
    } catch (e) {
      bad(`Supabase ${table}`, e.message);
    }
  }
  // Счётчики лендинга: RPC site_stats должен быть доступен anon (был 401 из-за грантов).
  try {
    const res = await httpSoft(`${SUPABASE}/rest/v1/rpc/site_stats`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: '{}',
    });
    let data = null;
    try { data = JSON.parse(res.text); } catch (e) { /* не JSON */ }
    if (res.status === 200 && data && Number.isFinite(Number(data.clans))) {
      ok('Supabase site_stats', `кланов ${data.clans}, игроков ${data.players}, событий ${data.events}`);
    } else {
      bad('Supabase site_stats', `status=${res.status} ${res.text.slice(0, 80)} — нужен grant execute ... to anon`);
    }
  } catch (e) {
    bad('Supabase site_stats', e.message);
  }
  // Мониторинг ошибок: anon не должен видеть строки site_errors.
  // 200 + пустой массив — это норма (RLS отфильтровал), строки — утечка.
  // 404 значит, что миграция ещё не применена (не роняем CI, просто напоминаем).
  try {
    const res = await httpSoft(`${SUPABASE}/rest/v1/site_errors?select=id&limit=1`, { headers });
    if (res.status === 404) wait('мониторинг ошибок', 'таблица site_errors не создана — выполни supabase/site_errors.sql');
    else if (res.status === 401 || res.status === 403) ok('Supabase site_errors (RLS закрыт для чтения)');
    else if (res.status === 200) {
      let rows = null;
      try { rows = JSON.parse(res.text); } catch (e) { /* не JSON */ }
      if (Array.isArray(rows) && rows.length === 0) ok('Supabase site_errors (RLS скрывает строки)');
      else bad('Supabase site_errors', 'anon видит записи об ошибках — проверь RLS и гранты');
    } else wait('мониторинг ошибок', `status=${res.status} ${res.text.slice(0, 60)}`);
  } catch (e) {
    wait('мониторинг ошибок', e.message);
  }
}

console.log('ClanPulse smoke\n');
await checkSite();
await checkBot();
await checkBotSource();
await checkDb();
console.log('');

if (failed) {
  console.log(`Провалено проверок: ${failed}`);
  process.exit(1);
}
console.log('Все проверки прошли.');

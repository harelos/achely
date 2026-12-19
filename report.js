// Achely report engine 3.0 (19.12.2026). Runs 100% on the phone: no network, no library, no server.
//   AchelyReport.stats(entries, days, now)  -> the numbers (app cards and the PDF use the same ones)
//   AchelyReport.layout(stats, opts)        -> pages of draw ops in PDF points (US Letter 612 x 792, origin top-left)
//   AchelyReport.pdf(pages, meta)           -> Uint8Array, a real PDF 1.4 file (vector, Helvetica, WinAnsi)
//   AchelyReport.svg(page, opts)            -> one page as SVG: the in-app / paywall preview is the SAME layout as the file
(function () {
  'use strict';
  var DAY = 86400000;
  var W = 612, H = 792, M = 48;
  var BANDS = [[1, 3, 'Mild'], [4, 6, 'Moderate'], [7, 10, 'Severe']];
  var HELP = { '30': 30, '60': 60, '120': 120 };
  var HELP_LABEL = { '30': 'Within 30 min', '60': 'Within 1 hour', '120': 'Within 2 hours', no: "Didn't help" };
  var RELIEF = { '30': 'in 30 min', '60': 'in 1 h', '120': 'in 2 h', no: 'no relief' };

  // ---------- dates (local time of the phone) ----------
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function midnight(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function addDays(t, n) { var d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(t, year) { var d = new Date(t); return MON[d.getMonth()] + ' ' + d.getDate() + (year ? ', ' + d.getFullYear() : ''); }
  function fmtTime(t) { var d = new Date(t), h = d.getHours(), m = d.getMinutes(); return ((h % 12) || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function band(i) { return i >= 7 ? 2 : i >= 4 ? 1 : 0; }
  function r1(x) { return Math.round(x * 10) / 10; }

  // ---------- numbers ----------
  function stats(entries, days, now) {
    now = now || Date.now();
    var start = addDays(midnight(now), -(days - 1));
    var list = (entries || []).filter(function (e) { return e && e.t >= start && e.t <= now; })
      .slice().sort(function (a, b) { return a.t - b.t; });
    var n = list.length;
    var worst = {}; // dayKey -> worst severity
    list.forEach(function (e) { var k = dayKey(e.t); worst[k] = Math.max(worst[k] || 0, e.i); });
    var hdays = Object.keys(worst).length;
    var sum = list.reduce(function (a, e) { return a + e.i; }, 0);
    var maxI = n ? Math.max.apply(null, list.map(function (e) { return e.i; })) : 0;
    // months (calendar months inside the period)
    var months = [], mi = {};
    list.forEach(function (e) {
      var d = new Date(e.t), k = d.getFullYear() + '-' + pad(d.getMonth() + 1);
      if (!mi[k]) { mi[k] = { key: k, label: MON[d.getMonth()] + ' ' + d.getFullYear(), days: {}, n: 0, sum: 0, max: 0 }; months.push(mi[k]); }
      var m = mi[k]; m.days[dayKey(e.t)] = 1; m.n++; m.sum += e.i; m.max = Math.max(m.max, e.i);
    });
    // every month of the period gets a row, also months with no attack
    var allMonths = [], cur = new Date(start); cur.setDate(1);
    while (cur.getTime() <= now) {
      var k2 = cur.getFullYear() + '-' + pad(cur.getMonth() + 1);
      var first = Math.max(start, cur.getTime()), nxt = new Date(cur); nxt.setMonth(nxt.getMonth() + 1);
      var last = Math.min(now, nxt.getTime() - 1);
      var m2 = mi[k2] || { key: k2, label: MON[cur.getMonth()] + ' ' + cur.getFullYear(), days: {}, n: 0, sum: 0, max: 0 };
      m2.from = first; m2.to = last; m2.partial = first > cur.getTime() || nxt.getTime() - 1 > now;
      m2.hdays = Object.keys(m2.days).length; m2.avg = m2.n ? r1(m2.sum / m2.n) : null;
      allMonths.push(m2); cur = nxt;
    }
    // triggers: share of attacks that had each trigger, overall and per severity band
    var tc = {}, bandN = [0, 0, 0];
    list.forEach(function (e) { bandN[band(e.i)]++; (e.trigs || []).forEach(function (t) {
      var x = tc[t] || (tc[t] = { name: t, n: 0, band: [0, 0, 0], sumWith: 0 }); x.n++; x.band[band(e.i)]++; x.sumWith += e.i; }); });
    var triggers = Object.keys(tc).map(function (k) {
      var x = tc[k], without = n - x.n;
      return { name: x.name, n: x.n, pct: n ? Math.round(100 * x.n / n) : 0,
        band: x.band.map(function (c, b) { return bandN[b] ? Math.round(100 * c / bandN[b]) : null; }),
        avgWith: r1(x.sumWith / x.n), avgWithout: without ? r1((sum - x.sumWith) / without) : null };
    }).sort(function (a, b) { return b.n - a.n || (a.name < b.name ? -1 : 1); });
    // medication response (the 1-tap "Did it help?" answer after an attack)
    var mc = {};
    list.forEach(function (e) { (e.meds || []).forEach(function (m) {
      var x = mc[m] || (mc[m] = { name: m, taken: 0, answered: 0, helped: 0, mins: [] }); x.taken++;
      if (e.help && e.help.v) { x.answered++; if (HELP[e.help.v]) { x.helped++; x.mins.push(HELP[e.help.v]); } } }); });
    var meds = Object.keys(mc).map(function (k) {
      var x = mc[k]; x.mins.sort(function (a, b) { return a - b; });
      x.median = x.mins.length ? x.mins[Math.floor((x.mins.length - 1) / 2)] : null;
      x.helpedPct = x.answered ? Math.round(100 * x.helped / x.answered) : null; return x;
    }).sort(function (a, b) {
      var am = a.median == null ? 1e9 : a.median, bm = b.median == null ? 1e9 : b.median;
      return am - bm || (b.helpedPct || 0) - (a.helpedPct || 0) || b.taken - a.taken || (a.name < b.name ? -1 : 1);
    });
    var treated = list.filter(function (e) { return e.meds && e.meds.length; }).length;
    var locs = {}; list.forEach(function (e) { locs[e.loc] = (locs[e.loc] || 0) + 1; });
    return { days: days, start: start, now: now, list: list, n: n, hdays: hdays, per30: r1(hdays / days * 30),
      avg: n ? r1(sum / n) : null, max: maxI, worst: worst, months: allMonths, triggers: triggers, bandN: bandN,
      meds: meds, treated: treated, locs: locs };
  }

  // ---------- Helvetica metrics (Adobe AFM widths, ASCII 32..126) ----------
  var WR = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  var WB = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  var SPECIAL = { '\u2014': [0x97, 1000], '\u2013': [0x96, 556], '\u2026': [0x85, 1000], '\u2022': [0x95, 350], '\u2019': [0x92, 222], '\u2018': [0x91, 222], '\u201C': [0x93, 333], '\u201D': [0x94, 333], '\u20AC': [0x80, 556], '\u2212': [0x2D, 584] };
  // text -> list of [WinAnsi code, width/1000]; anything WinAnsi cannot show loses its accent or becomes "?"
  function codes(s, bold) {
    var out = [], tab = bold ? WB : WR;
    String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').split('').forEach(function (ch) {
      var c = ch.charCodeAt(0);
      if (c >= 32 && c <= 126) { out.push([c, tab[c - 32]]); return; }
      if (SPECIAL[ch]) { out.push(SPECIAL[ch]); return; }
      if (c >= 160 && c <= 255) { out.push([c, 556]); return; }
      var base = ch.normalize ? ch.normalize('NFD').replace(/[\u0300-\u036F]/g, '') : '';
      if (base && base.charCodeAt(0) >= 32 && base.charCodeAt(0) <= 126) { out.push([base.charCodeAt(0), tab[base.charCodeAt(0) - 32]]); return; }
      if (c >= 0xD800 && c <= 0xDBFF) return; // first half of an emoji: drop, the second half becomes "?"
      out.push([63, tab[63 - 32]]);
    });
    return out;
  }
  function widthOf(s, size, bold) { return codes(s, bold).reduce(function (a, x) { return a + x[1]; }, 0) * size / 1000; }
  function fit(s, size, bold, maxW) { // cut to the width with "\u2026"
    s = String(s == null ? '' : s);
    if (widthOf(s, size, bold) <= maxW) return s;
    var lo = 0, hi = s.length;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (widthOf(s.slice(0, mid) + '\u2026', size, bold) <= maxW) lo = mid; else hi = mid - 1; }
    return s.slice(0, lo).replace(/\s+$/, '') + '\u2026';
  }
  function wrap(s, size, bold, maxW, maxLines) {
    var words = String(s || '').split(/\s+/).filter(Boolean), lines = [], line = '';
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (widthOf(t, size, bold) <= maxW || !line) line = t; else { lines.push(line); line = w; } });
    if (line) lines.push(line);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = fit(lines[maxLines - 1] + ' \u2026', size, bold, maxW); }
    return lines.map(function (l) { return fit(l, size, bold, maxW); });
  }

  // ---------- layout ----------
  var INK = '#1A1A1A', MUT = '#5A5A5A', RULE = '#C9C9C9', SOFT = '#F2F2F2';
  var HEAT = ['#EDEDED', '#F3DDAE', '#E9A963', '#CF6B3F', '#8F2F22']; // none, 1-3, 4-6, 7-8, 9-10
  function heat(i) { return !i ? HEAT[0] : i <= 3 ? HEAT[1] : i <= 6 ? HEAT[2] : i <= 8 ? HEAT[3] : HEAT[4]; }

  function layout(S, opts) {
    opts = opts || {};
    var pages = [], ops, y;
    function page() { ops = []; pages.push(ops); y = M; }
    function T(x, yy, s, size, o) { o = o || {}; ops.push({ k: 't', x: x, y: yy, s: String(s), size: size, b: !!o.b, c: o.c || INK, a: o.a || 'l' }); }
    function R(x, yy, w, h, fill, stroke) { ops.push({ k: 'r', x: x, y: yy, w: w, h: h, f: fill || null, s: stroke || null }); }
    function L(x1, y1, x2, y2, c, lw) { ops.push({ k: 'l', x1: x1, y1: y1, x2: x2, y2: y2, c: c || RULE, w: lw || 0.75 }); }
    function head(n, title, note) {
      T(M, y + 12, n + '. ' + title, 12, { b: true });
      if (note) T(W - M, y + 12, note, 8.5, { c: MUT, a: 'r' });
      y += 20;
    }
    function table(cols, rows, o) { // cols: [{h, w, a}] ; rows: [[cells]]
      o = o || {}; var rh = o.rh || 17, size = o.size || 9, x;
      R(M, y, W - 2 * M, rh, SOFT); x = M;
      cols.forEach(function (c) { var tx = c.a === 'r' ? x + c.w - 6 : x + 6; T(tx, y + rh - 5.5, fit(c.h, 8.5, true, c.w - 10), 8.5, { b: true, a: c.a }); x += c.w; });
      y += rh;
      rows.forEach(function (r) {
        if (o.onRow) o.onRow();
        x = M;
        r.forEach(function (cell, i) {
          var c = cols[i], v = cell && typeof cell === 'object' ? cell : { s: cell };
          var tx = c.a === 'r' ? x + c.w - 6 : x + 6;
          T(tx, y + rh - 5.5, fit(v.s == null ? '' : v.s, size, !!v.b, c.w - 10), size, { a: c.a, b: v.b, c: v.c });
          x += c.w;
        });
        L(M, y + rh, W - M, y + rh, '#E2E2E2', 0.5);
        y += rh;
      });
    }

    // ---- page 1: summary ----
    page();
    T(M, y + 16, 'Headache Diary \u2014 Doctor Summary', 19, { b: true });
    y += 30;
    var period = fmtDate(S.start, true) + ' \u2013 ' + fmtDate(S.now, true) + ' (' + S.days + ' days)';
    T(M, y + 10, 'Patient: ' + (opts.name ? opts.name : '______________________'), 9.5, { c: INK });
    T(W - M, y + 10, 'Period: ' + period, 9.5, { a: 'r' });
    y += 15;
    T(M, y + 10, 'Self-reported by the patient with the Achely app. Not a diagnosis.', 8.5, { c: MUT });
    T(W - M, y + 10, 'Generated ' + fmtDate(S.now, true) + ', ' + fmtTime(S.now), 8.5, { c: MUT, a: 'r' });
    y += 18; L(M, y, W - M, y, INK, 1); y += 14;

    // 1. overview
    head(1, 'Headache days and severity');
    var boxes = [
      ['Headache days', String(S.hdays), 'of ' + S.days + ' days \u00B7 ' + S.per30 + ' per 30 days'],
      ['Attacks logged', String(S.n), S.n ? 'avg ' + r1(S.n / S.days * 7) + ' per week' : 'none in this period'],
      ['Average severity', S.avg == null ? '\u2013' : S.avg + '/10', S.n ? 'worst ' + S.max + '/10' : ''],
      ['Treated with medication', S.n ? String(S.treated) : '\u2013', S.n ? Math.round(100 * S.treated / S.n) + '% of attacks' : '']
    ];
    var bw = (W - 2 * M - 30) / 4;
    boxes.forEach(function (b, i) {
      var bx = M + i * (bw + 10);
      R(bx, y, bw, 54, null, RULE);
      T(bx + 9, y + 14, fit(b[0], 8.5, false, bw - 14), 8.5, { c: MUT });
      T(bx + 9, y + 36, b[1], 18, { b: true });
      T(bx + 9, y + 48, fit(b[2], 8, false, bw - 14), 8, { c: MUT });
    });
    y += 66;
    table([{ h: 'Month', w: 156 }, { h: 'Headache days', w: 90, a: 'r' }, { h: 'Attacks', w: 80, a: 'r' }, { h: 'Average severity', w: 105, a: 'r' }, { h: 'Worst', w: 85, a: 'r' }],
      S.months.map(function (m) {
        return [m.label + (m.partial ? ' (' + fmtDate(m.from) + '\u2013' + new Date(m.to).getDate() + ')' : ''), String(m.hdays), String(m.n), m.avg == null ? '\u2013' : m.avg + '/10', m.n ? m.max + '/10' : '\u2013'];
      }));
    y += 18;

    // 2. calendar heatmap: one column per week (Mon..Sun), worst severity of the day in the cell
    head(2, 'Severity calendar', 'worst attack of each day, 1\u201310');
    var first = S.start, dow = (new Date(first).getDay() + 6) % 7; // 0 = Monday
    var gridStart = addDays(first, -dow), weeks = Math.ceil((dow + S.days) / 7);
    var cell = Math.min(17, Math.floor((W - 2 * M - 34) / weeks) - 3), gap = 3, gx = M + 30, gy = y + 12;
    ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach(function (d, i) { if (d) T(M, gy + i * (cell + gap) + cell - 5, d, 7.5, { c: MUT }); });
    var lastMonth = -1;
    for (var w = 0; w < weeks; w++) {
      for (var d = 0; d < 7; d++) {
        var t = addDays(gridStart, w * 7 + d), cx = gx + w * (cell + gap), cy = gy + d * (cell + gap);
        if (d === 0 || t === S.start) {
          var mo = new Date(Math.max(t, S.start)).getMonth();
          if (mo !== lastMonth && t <= S.now) { T(cx, y + 7, MON[mo], 7.5, { c: MUT }); lastMonth = mo; }
        }
        if (t < S.start || t > S.now) continue;
        var wv = S.worst[dayKey(t)] || 0;
        R(cx, cy, cell, cell, heat(wv));
        if (wv) T(cx + cell / 2, cy + cell / 2 + 2.6, String(wv), 7.5, { b: true, a: 'c', c: wv >= 7 ? '#FFFFFF' : INK });
      }
    }
    var lx = gx + weeks * (cell + gap) + 14, ly = gy;
    [['No headache', 0], ['1\u20133 mild', 2], ['4\u20136 moderate', 5], ['7\u20138 severe', 7], ['9\u201310 worst', 9]].forEach(function (lg, i) {
      R(lx, ly + i * 15, 10, 10, heat(lg[1])); T(lx + 15, ly + i * 15 + 8.5, lg[0], 8, { c: MUT });
    });
    y = gy + 7 * (cell + gap) + 14;

    // 3. triggers
    head(3, 'Most frequent triggers', 'share of attacks where the patient tagged it');
    var top = S.triggers.slice(0, 3);
    if (!top.length) { T(M, y + 10, S.n ? 'No triggers tagged in this period.' : 'No attacks logged in this period.', 9.5, { c: MUT }); y += 20; }
    top.forEach(function (tr) {
      T(M, y + 11, tr.name + ' present in ' + tr.pct + '% of attacks', 10, { b: true });
      T(W - M, y + 11, tr.n + ' of ' + S.n + ' attacks \u00B7 avg severity ' + tr.avgWith + (tr.avgWithout == null ? '' : ' vs ' + tr.avgWithout + ' without'), 8.5, { c: MUT, a: 'r' });
      R(M, y + 16, W - 2 * M, 5, SOFT); R(M, y + 16, (W - 2 * M) * tr.pct / 100, 5, '#CF6B3F');
      y += 29;
    });
    y += 6;

    // 4. medication response
    head(4, 'Medication response', '"Did it help?" answered by the patient after the attack');
    if (!S.meds.length) { T(M, y + 10, 'No medication logged in this period.', 9.5, { c: MUT }); y += 20; }
    else {
      table([{ h: 'Medication', w: 156 }, { h: 'Taken', w: 70, a: 'r' }, { h: 'Answered', w: 80, a: 'r' }, { h: 'Helped', w: 90, a: 'r' }, { h: 'Typical relief', w: 120, a: 'r' }],
        S.meds.slice(0, 5).map(function (m, i) {
          var fastest = i === 0 && m.median != null && S.meds.filter(function (x) { return x.median != null; }).length > 1;
          return [{ s: m.name + (fastest ? '  (fastest)' : ''), b: fastest }, String(m.taken), String(m.answered),
            m.helpedPct == null ? '\u2013' : m.helpedPct + '%', m.median == null ? '\u2013' : (m.median === 30 ? 'within 30 min' : m.median === 60 ? 'within 1 hour' : 'within 2 hours')];
        }));
      if (S.meds.length > 5) { T(M, y + 12, '+ ' + (S.meds.length - 5) + ' more medication(s) in the attack log.', 8.5, { c: MUT }); y += 16; }
    }

    // ---- page 2+: chronological log ----
    page();
    head(5, 'Attack log, oldest first', S.n + ' attacks');
    var cols = [{ h: 'Date', w: 54 }, { h: 'Time', w: 52 }, { h: 'Sev.', w: 32, a: 'r' }, { h: 'Location', w: 64 }, { h: 'Triggers', w: 108 }, { h: 'Medication', w: 82 }, { h: 'Relief', w: 62 }, { h: 'Note', w: 62 }];
    var rows = S.list.map(function (e) {
      return [fmtDate(e.t), fmtTime(e.t), { s: e.i + '/10', b: e.i >= 7 }, e.loc || '', (e.trigs || []).join(', '), (e.meds || []).join(', '),
        e.help && e.help.v ? RELIEF[e.help.v] : ((e.meds || []).length ? 'no answer' : ''), e.note || ''];
    });
    if (!rows.length) { T(M, y + 10, 'No attacks logged in this period.', 9.5, { c: MUT }); }
    var per = Math.floor((H - M - 40 - y) / 17) - 1, i0 = 0;
    while (i0 < rows.length) {
      var chunk = rows.slice(i0, i0 + per);
      table(cols, chunk, { size: 8.5, rh: 17 });
      i0 += per;
      if (i0 < rows.length) { page(); head(5, 'Attack log (continued)'); per = Math.floor((H - M - 40 - y) / 17) - 1; }
    }
    // notes longer than the column: full text under the table when there is room
    var longNotes = S.list.filter(function (e) { return e.note && widthOf(e.note, 8.5) > 52; });
    if (longNotes.length) {
      y += 14;
      if (y > H - M - 80) { page(); }
      head(6, 'Notes in full');
      longNotes.forEach(function (e) {
        var lines = wrap(e.note, 8.5, false, W - 2 * M - 110, 3);
        if (y + lines.length * 12 + 6 > H - M - 30) { page(); head(6, 'Notes (continued)'); }
        T(M, y + 9, fmtDate(e.t) + ', ' + fmtTime(e.t), 8.5, { b: true });
        lines.forEach(function (l, k) { T(M + 110, y + 9 + k * 12, l, 8.5); });
        y += lines.length * 12 + 6;
      });
    }
    // footers
    pages.forEach(function (p, k) {
      p.push({ k: 'l', x1: M, y1: H - 38, x2: W - M, y2: H - 38, c: RULE, w: 0.5 });
      p.push({ k: 't', x: M, y: H - 26, s: 'Achely \u00B7 made on the patient\u2019s phone; the diary never left the device.', size: 7.5, b: false, c: MUT, a: 'l' });
      p.push({ k: 't', x: W - M, y: H - 26, s: 'Page ' + (k + 1) + ' of ' + pages.length, size: 7.5, b: false, c: MUT, a: 'r' });
    });
    return pages;
  }

  // ---------- PDF writer ----------
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(function (v) { return +v.toFixed(3); }).join(' '); }
  function num(v) { return +(+v).toFixed(2); }
  function pdfStr(s, bold) {
    return '(' + codes(s, bold).map(function (x) {
      var c = x[0];
      if (c === 40 || c === 41 || c === 92) return '\\' + String.fromCharCode(c);
      if (c < 32 || c > 126) return '\\' + ('00' + c.toString(8)).slice(-3);
      return String.fromCharCode(c);
    }).join('') + ')';
  }
  function content(ops) {
    var out = [];
    ops.forEach(function (o) {
      if (o.k === 'r') {
        if (o.f) out.push(rgb(o.f) + ' rg ' + num(o.x) + ' ' + num(H - o.y - o.h) + ' ' + num(o.w) + ' ' + num(o.h) + ' re f');
        if (o.s) out.push(rgb(o.s) + ' RG 0.75 w ' + num(o.x) + ' ' + num(H - o.y - o.h) + ' ' + num(o.w) + ' ' + num(o.h) + ' re S');
      } else if (o.k === 'l') {
        out.push(rgb(o.c) + ' RG ' + num(o.w) + ' w ' + num(o.x1) + ' ' + num(H - o.y1) + ' m ' + num(o.x2) + ' ' + num(H - o.y2) + ' l S');
      } else if (o.k === 't') {
        var tw = widthOf(o.s, o.size, o.b), x = o.a === 'r' ? o.x - tw : o.a === 'c' ? o.x - tw / 2 : o.x;
        out.push('BT /' + (o.b ? 'F2' : 'F1') + ' ' + num(o.size) + ' Tf ' + rgb(o.c) + ' rg ' + num(x) + ' ' + num(H - o.y) + ' Td ' + pdfStr(o.s, o.b) + ' Tj ET');
      }
    });
    return out.join('\n');
  }
  function pdfDate(t) { var d = new Date(t); return 'D:' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()); }
  function pdf(pages, meta) {
    meta = meta || {};
    var objs = [];
    var n = pages.length, pageIds = [], i;
    for (i = 0; i < n; i++) pageIds.push(5 + i * 2);
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = '<< /Type /Pages /Kids [' + pageIds.map(function (id) { return id + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    pages.forEach(function (ops, k) {
      var c = content(ops);
      objs[5 + k * 2] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + k * 2) + ' 0 R >>';
      objs[6 + k * 2] = '<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream';
    });
    var info = objs.length;
    objs[info] = '<< /Title ' + pdfStr(meta.title || 'Headache Diary - Doctor Summary') + ' /Producer (Achely) /Creator (Achely) /CreationDate (' + pdfDate(meta.now || Date.now()) + ') >>';
    var out = '%PDF-1.4\n%\u00E2\u00E3\u00CF\u00D3\n', offs = [];
    for (i = 1; i < objs.length; i++) { offs[i] = out.length; out += i + ' 0 obj\n' + objs[i] + '\nendobj\n'; }
    var xref = out.length;
    out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for (i = 1; i < objs.length; i++) out += ('0000000000' + offs[i]).slice(-10) + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R /Info ' + info + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    var bytes = new Uint8Array(out.length);
    for (i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  }

  // ---------- SVG preview (same ops) ----------
  function xml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svg(ops, o) {
    o = o || {};
    var paper = o.paper || '#FFFFFF', parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '"' + (o.width ? ' width="' + o.width + '"' : '') + '>', '<rect width="' + W + '" height="' + H + '" fill="' + paper + '"/>'];
    ops.forEach(function (p) {
      if (p.k === 'r') parts.push('<rect x="' + num(p.x) + '" y="' + num(p.y) + '" width="' + num(p.w) + '" height="' + num(p.h) + '" fill="' + (p.f || 'none') + '"' + (p.s ? ' stroke="' + p.s + '" stroke-width="0.75"' : '') + '/>');
      else if (p.k === 'l') parts.push('<line x1="' + num(p.x1) + '" y1="' + num(p.y1) + '" x2="' + num(p.x2) + '" y2="' + num(p.y2) + '" stroke="' + p.c + '" stroke-width="' + p.w + '"/>');
      else if (p.k === 't') {
        var tw = widthOf(p.s, p.size, p.b), x = p.a === 'r' ? p.x - tw : p.a === 'c' ? p.x - tw / 2 : p.x;
        parts.push('<text x="' + num(x) + '" y="' + num(p.y) + '" font-family="Helvetica,Arial,sans-serif" font-size="' + p.size + '"' + (p.b ? ' font-weight="700"' : '') + ' fill="' + p.c + '">' + xml(p.s) + '</text>');
      }
    });
    parts.push('</svg>');
    return parts.join('');
  }
  function svgDataUrl(ops, o) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(ops, o)); }

  window.AchelyReport = { stats: stats, layout: layout, pdf: pdf, svg: svg, svgDataUrl: svgDataUrl, widthOf: widthOf, fit: fit,
    HELP_LABEL: HELP_LABEL, dayKey: dayKey, fmtDate: fmtDate, fmtTime: fmtTime, W: W, H: H };
})();

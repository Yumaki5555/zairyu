/* 数でみる在留外国人：トップページの「グラフの画像を作る（X投稿用）」（2026年10月 作った人の希望で、ページのいちばん上に）
   ① 何のグラフ（国籍・地域／在留資格／地域／国籍×在留資格）② どこの・だれの（地域・国籍・在留資格）③ いつ（開始・終了）を選ぶと、
   X投稿用の画像（share.js の compose）をその場で作り直して見せる。数の取り出し方はダッシュボード（dash.js）と同じものを使う。
   決まり：データのない時点・組み合わせは推測で埋めない（「該当する統計データがありません」と理由を出す）。
   選べる時点は、選んだものの数がある時点だけにする（例：市区町村の国籍×在留資格は2023年12月末から）。
   画像の見た目・タイトル・投稿文は、ほかのページの「画像を保存」と同じ（share.js）。サイト名とアドレスは、はじめは入れない。
   確定統計より新しい法務省の半期速報（data/sokuho.json）は、発表にある数（全国の国籍・地域／在留資格／都道府県）だけ選べる。
   速報と確定統計は混ぜない：終了が速報のときは、開始も速報の時点（2020年末から）で、どちらの数も速報（2026年10月 作った人の希望で、増減・移り変わりにも）。
   画像と投稿文には「（速報）」と速報の出典を書く。
   はじめは閉じている（make_site.py の xmaker()）。開いたときにデータを読み込み、選ぶ部分を作る */
(function () {
  'use strict';
  var K = window.KZ, D = window.KZDATA, X = window.KZX;
  var root = document.getElementById('xmaker');
  if (!root || !K || !D || !X) { return; }
  var esc = K.esc, M = null, SK = null; // SK：半期速報（読めなかったときは null のまま。速報は選べない）
  var SP_SRC = '出入国在留管理庁「在留外国人数について」（報道発表・速報）'; // 半期速報のページ（sokuho.js）と同じ出典
  var SP_DIM = { nat: '国籍・地域', visa: '在留資格', area: '都道府県' }, SP_OUT = { '総数': 1, 'その他': 1, '中長期在留者': 1, '未定・不詳': 1 };
  var TOP = 5; // 折れ線の本数（多い順）
  var XTOP = 8, XMAX = 10; // 国籍ごとの主な在留資格：はじめに入れる国籍・地域の数（その地域で多い順）と、入れられる数
  var NMAX = 7; // ①が国籍・地域のとき、くらべる国籍・地域として選べる数（折れ線の色の数）
  // 特定技能の1号・2号（全国の数だけ。data/japan-sub.json）。②の在留資格で選べる（①が国籍・地域か国籍×在留資格のとき）ほか、
  // ①が在留資格か国籍×在留資格のときは「特定技能を1号・2号に分ける」で特定技能を2つに分けて並べる。ダッシュボードは特定技能をまとめたまま
  var TK = '特定技能', SUBS = ['特定技能1号', '特定技能2号'], SUBD = null;
  var KINDS = [['nat', '国籍・地域', '国籍・地域ごとの人数'], ['visa', '在留資格', '在留資格ごとの人数'],
    ['area', '地域', '都道府県・市区町村ごとの人数（地図）'], ['nx', '国籍×在留資格', '「ベトナム（技能実習）」のような組み合わせ'],
    ['cross', '国籍ごとの主な在留資格', '国籍・地域を選んで、それぞれの多い在留資格3つの割合をくらべる']];
  var FORMS = {
    one: { nat: [['pie', '円グラフ'], ['bar', '棒（多い順）']], visa: [['pie', '円グラフ'], ['bar', '棒（多い順）']],
      area: [['map', '地図'], ['bar', '棒（多い順）']], nx: [['bar', '棒（多い順）']], cross: [['stack', '積み上げ棒']] },
    span: { nat: [['line', '折れ線（多い5つ）'], ['diff', '増減（棒）']], visa: [['line', '折れ線（多い5つ）'], ['diff', '増減（棒）']],
      area: [['map', '増減の地図'], ['diff', '増減（棒）'], ['line', '折れ線（地域の合計）']], nx: [['line', '折れ線（多い5組）'], ['diff', '増減（棒）']] }
  };
  var SIZES = [['wide', '横長 16:9'], ['square', '正方形'], ['tall', '縦長 4:5']];
  // xn：国籍ごとの主な在留資格に入れる国籍・地域（null は「その地域で多い順に XTOP」。そのときの名前は auto）
  // np：①が国籍・地域のときに、くらべる国籍・地域（空なら多い順）
  var S = { kind: 'nat', pref: '', muni: '', nat: '', visa: '', from: '', to: '', form: '', sort: 'now', size: 'wide', xn: null, tk: false, np: [] }, auto = [];
  var snapped = ''; // 終了を速報にしたとき、速報より古い開始を動かした（もとの開始。③の説明に一度だけ出す）
  // 増減の棒の並び順（はじめは終了の時点の人数が多い順）。トップページの「10年前からの増減」と同じ4つ
  var SORTS = [['now', ''], ['up', '増加人数順'], ['down', '減少人数順'], ['rate', '増減率順']];

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (html != null) { e.innerHTML = html; } return e; }
  function wl(w) { return D.wl(w); }
  function months(w) { return +w.slice(0, 4) * 12 + +w.slice(5, 7); }
  function ymd(w) { return w.slice(0, 4) + '年' + (w.slice(5) === '12' ? '末' : +w.slice(5) + '月末'); } // 2025年末・2025年6月末
  function spanText(from, to) { var m = months(to) - months(from), y = Math.floor(m / 12), r = m % 12; return (y ? y + '年' : '') + (r ? r + 'か月' : '') + '間'; }

  // ---------- 選んだもの
  function nats() { return S.kind !== 'nat' && S.kind !== 'cross' && S.nat ? [S.nat] : []; } // 国籍で分けるときは、国籍のしぼりこみは使わない
  function visas() { return S.kind !== 'visa' && S.kind !== 'cross' && S.visa ? [S.visa] : []; }
  function xnList() { return S.xn || auto; } // 国籍ごとの主な在留資格に入れる国籍・地域
  function areaObj() { // 地域で分ける（地図）ときは、都道府県まで（都道府県を選ぶと、その市区町村の地図）
    if (S.kind !== 'area' && S.muni) { var m = D.muni(S.muni); if (m) { return { type: 'muni', pref: m.pref, key: m.key, name: m.pref + m.name }; } }
    if (S.pref) { return { type: 'pref', pref: S.pref, key: S.pref, name: S.pref }; }
    return { type: 'japan', key: '', name: '全国' };
  }
  function lv() { return S.kind === 'area' ? (S.pref ? 'muni' : 'pref') : areaObj().type; } // どの細かさの表を使うか
  function cross() { return S.kind === 'nx' || S.kind === 'cross' || (S.kind === 'nat' && visas().length) || (S.kind === 'visa' && nats().length) || (nats().length && visas().length); }
  // ---------- 特定技能の1号・2号（全国だけ）
  function subOk() { return !!SUBD && lv() === 'japan' && (S.kind === 'nat' || S.kind === 'nx'); } // ②の在留資格で1号・2号を選べるとき
  function subVisa() { return SUBS.indexOf(S.visa) >= 0 && subOk() ? S.visa : ''; } // ②で選んだ号（なければ ''）
  function tkOk() { return !!SUBD && lv() === 'japan' && (S.kind === 'visa' || S.kind === 'nx') && !subVisa() && !isSp(S.to); } // 「特定技能を1号・2号に分ける」を出すとき
  function tkOn() { return S.tk && tkOk(); }
  function subAt(nl, v, w) { // 全国の、その号の人数（nl：国籍・地域。空なら全体）。号の行がない時点は null
    var i;
    if (!nl.length) { i = M.P.indexOf(w); return i < 0 ? null : SUBD.v[v][i]; }
    i = M.MP.indexOf(w);
    if (i < 0 || w < SUBD.from[v]) { return null; }
    return nl.reduce(function (s, n) { var r = SUBD.x[n]; return s + (r && r[v][i] || 0); }, 0);
  }
  function copyWith(o, items) { var c = {}; Object.keys(o).forEach(function (k) { c[k] = o[k]; }); c.items = items; return c; }
  function series(a, nl, vl) { // D.getSeries に、全国の特定技能1号・2号を足したもの
    var v = vl.filter(function (x) { return SUBS.indexOf(x) >= 0; })[0];
    if (!v || a.type !== 'japan') { return D.getSeries(a, nl, vl); }
    return Promise.resolve({ per: M.P, val: M.P.map(function (w) { return subAt(nl, v, w); }), hid: {} });
  }
  function breakdown(a, dim, when, filter) { // D.getBreakdown に、全国の特定技能1号・2号を足したもの
    var v = subVisa();
    if (dim === 'nat' && v) { // 国籍・地域ごとの、特定技能1号（2号）の人数
      var i = M.MP.indexOf(when);
      if (i < 0 || when < SUBD.from[v]) { return Promise.resolve({ items: [], total: null, why: v + 'の数は' + wl(SUBD.from[v]) + 'からです' }); }
      var items = Object.keys(SUBD.x).map(function (n) { return [n, SUBD.x[n][v][i] || 0]; }).filter(function (x) { return x[1] > 0; })
        .sort(function (p, q) { return q[1] - p[1]; });
      return Promise.resolve({ items: items, total: items.reduce(function (s, x) { return s + x[1]; }, 0) });
    }
    if (dim !== 'visa' || !tkOn()) { return D.getBreakdown(a, dim, when, filter); }
    return D.getBreakdown(a, dim, when, filter).then(function (b) { // 特定技能を1号・2号に分ける（合わせると特定技能の数）
      var out = [];
      b.items.forEach(function (x) {
        if (x[0] !== TK) { out.push(x); return; }
        SUBS.forEach(function (s) { var c = subAt(filter, s, when); if (c) { out.push([s, c]); } });
      });
      return copyWith(b, out.sort(function (p, q) { return q[1] - p[1]; }));
    });
  }
  function combos(a, when, nl, vl) { // D.getCombos に、全国の特定技能1号・2号を足したもの
    var v = subVisa(), i = M.MP.indexOf(when);
    if (v) { // 国籍・地域×特定技能1号（2号）
      if (i < 0 || when < SUBD.from[v]) { return Promise.resolve({ items: [], why: v + 'の数は' + wl(SUBD.from[v]) + 'からです' }); }
      var items = Object.keys(SUBD.x).filter(function (n) { return !nl.length || nl.indexOf(n) >= 0; }).map(function (n) { return [n, v, SUBD.x[n][v][i] || 0]; })
        .filter(function (x) { return x[2] > 0; }).sort(function (p, q) { return q[2] - p[2]; });
      return Promise.resolve({ items: items, total: items.reduce(function (s, x) { return s + x[2]; }, 0) });
    }
    if (!tkOn()) { return D.getCombos(a, when, nl, vl); }
    return D.getCombos(a, when, nl, vl).then(function (c) { // 特定技能を1号・2号に分ける
      if (i < 0) { return c; }
      var out = [];
      c.items.forEach(function (x) {
        if (x[1] !== TK) { out.push(x); return; }
        SUBS.forEach(function (s) { var r = SUBD.x[x[0]], y = r && r[s][i] || 0; if (y) { out.push([x[0], s, y]); } });
      });
      return copyWith(c, out.sort(function (p, q) { return q[2] - p[2]; }));
    });
  }

  function periods() { // 選んだものの数がある時点
    var l = lv();
    if (subVisa()) { return M.MP.filter(function (w) { return w >= SUBD.from[subVisa()]; }); } // 特定技能1号は2019年6月末から、2号は2022年6月末から
    if (cross()) { return l === 'japan' ? M.MP : l === 'pref' ? M.pxPeriods : M.mxPeriods; }
    var lo = '';
    if (S.kind === 'nat' || nats().length) { lo = M.oldNatFrom; }
    if (S.kind === 'visa' || visas().length) { var v = l === 'muni' ? M.muniVisaFrom : M.oldVisaFrom; if (v > lo) { lo = v; } }
    return (l === 'muni' ? M.MP : M.P).filter(function (w) { return w >= lo; });
  }
  function spList() { return SK ? SK.W.filter(function (w) { return w > M.P[M.P.length - 1]; }) : []; } // 確定統計がまだない時点の速報
  function spAvail() { return SP_DIM[S.kind] && !S.pref && !nats().length && !visas().length ? spList() : []; } // 速報の発表にある数（全国・ほかの条件なし）
  function isSp(w) { return spList().indexOf(w) >= 0; }
  function spRel(w) { return SK.releases[SK.W.indexOf(w)]; }
  function spVal(name, w) { // 速報の数：その時点の発表の数。なければ、終了の時点の発表にのった前の時点の数（半期速報のページと同じ）。どちらもなければ null
    var dim = SP_DIM[S.kind], a = SK.sp[dim][name], i = SK.W.indexOf(w), b = SK.before[S.to] && SK.before[S.to][dim] && SK.before[S.to][dim][name];
    return a && i >= 0 && a[i] != null ? a[i] : b && b[w] != null ? b[w] : null;
  }
  function spLine(list, from, to) { // list：[{ name, key }]（key '総数' は全国の合計）→ lineOf と同じ形の折れ線（速報の半期ごとの時点）
    var per = SK.W.filter(function (w) { return w >= from && w <= to; });
    return { per: per, series: list.map(function (it, k) { return { name: it.name, vals: per.map(function (w) { return spVal(it.key, w); }), hid: {}, cls: String(k + 1) }; }) };
  }
  function spItems(w) { // 速報の、その時点の名前と人数（多い順。総数・その他・中長期在留者・未定・不詳は除く）
    var tab = SK.sp[SP_DIM[S.kind]], i = SK.W.indexOf(w);
    return Object.keys(tab).filter(function (n) { return !SP_OUT[n] && tab[n][i] != null; }).map(function (n) { return [n, tab[n][i]]; }).sort(function (p, q) { return q[1] - p[1]; });
  }
  function spBreakdown(w) { return { items: spItems(w), total: SK.sp[SP_DIM[S.kind]]['総数'][SK.W.indexOf(w)] }; } // getBreakdown と同じ形
  function spRegions(w, from) { // regionValues と同じ形（都道府県ごと。終了と開始の時点だけ）
    var per = from ? [from, w] : [w];
    return D.prefRegions().map(function (r) { return { key: r.key, name: r.name, s: { per: per, val: per.map(function (x) { return spVal(r.key, x); }), hid: {} } }; });
  }
  function forms() { // くらべる国籍・地域を選んだときの折れ線は「多い5つ」ではない
    var f = FORMS[S.from ? 'span' : 'one'][S.kind];
    return S.kind === 'nat' && S.np.length ? f.map(function (x) { return x[0] === 'line' ? ['line', '折れ線（選んだ国籍・地域）'] : x; }) : f;
  }
  function clamp() {
    if (S.kind === 'cross') { S.from = ''; } // 国籍ごとの主な在留資格は1時点だけ
    if (SUBS.indexOf(S.visa) >= 0 && S.kind !== 'visa' && S.kind !== 'cross' && !subOk()) { S.visa = TK; } // 1号・2号は全国の数だけ（地域を選んだ・地図のときは特定技能に）
    var per = periods();
    if (per.concat(spAvail()).indexOf(S.to) < 0) { S.to = per[per.length - 1]; }
    if (S.from && ((isSp(S.to) ? SK.W : per).indexOf(S.from) < 0 || S.from >= S.to)) { S.from = ''; } // 終了が速報なら、開始も速報の時点
    if (!forms().some(function (f) { return f[0] === S.form; })) { S.form = forms()[0][0]; }
  }

  // ---------- 図の中身（share.js の chart）をつくる → { chart, meta, note } か { why }。タイトルは share.js が chart と meta から作る（「地域｜…」の形）
  function cut(s, from, to) { // 移り変わりのうち、開始〜終了の分
    var i0 = s.per.indexOf(from), i1 = s.per.indexOf(to), hid = {};
    for (var i = i0; i <= i1; i++) { if (s.hid[i]) { hid[i - i0] = 1; } }
    return { per: s.per.slice(i0, i1 + 1), vals: s.val.slice(i0, i1 + 1).map(function (v, j) { return hid[j] ? null : v; }), hid: hid };
  }
  function lineOf(a, list, from, to) { // list：[{ name, nats, visas }] → 折れ線
    return Promise.all(list.map(function (it) { return series(a, it.nats, it.visas); })).then(function (ss) {
      var per = null;
      var series = list.map(function (it, k) { var c = cut(ss[k], from, to); per = c.per; return { name: it.name, vals: c.vals, hid: c.hid, cls: String(k + 1) }; });
      return { per: per, series: series };
    });
  }
  function beforeOf(a, list, from) { // list：[{ nats, visas }] → 開始の時点の数。0人とデータなし（null）を分ける（ダッシュボードの移り変わりと同じ取り出し方）
    return Promise.all(list.map(function (it) { return series(a, it.nats, it.visas); })).then(function (ss) {
      return ss.map(function (s) { var i = s.per.indexOf(from); return i < 0 || s.hid[i] ? null : s.val[i]; });
    });
  }
  function diffChart(rows, what, area, from, to) { // rows：[[名前, 今, 前 or null]] → 増減の棒（S.sort の並び順。比べられないものはいつもいちばん下）
    var key = { now: function (r) { return r[2]; }, up: function (r) { return r[1]; }, down: function (r) { return r[1] == null ? null : -r[1]; }, rate: function (r) { return r[4]; } }[S.sort];
    var out = rows.filter(function (r) { return r[1] != null; }).map(function (r) {
      var d = r[2] == null ? null : r[1] - r[2];
      return [r[0], d, r[1], r[2], r[2] ? d / r[2] * 100 : null];
    }).sort(function (p, q) {
      var x = key(p), y = key(q);
      if (x === null || y === null) { return x === y ? q[2] - p[2] : (x === null ? 1 : -1); }
      return y - x || q[2] - p[2];
    });
    return { kind: 'diff', rows: out, what: what, area: area, from: from, when: to, sort: S.sort, count: out.length };
  }
  function build() {
    var a = areaObj(), from = S.from, to = S.to, form = S.form, n = nats(), v = visas();
    var meta = { nat: n, visa: v };
    if (S.kind === 'cross') { // 国籍ごとの主な在留資格：選んだ国籍・地域それぞれの在留資格の内わけのうち多い3つ（棒の全体＝その国籍・地域の人数）。並びは人数の多い順
      var pick = S.xn ? Promise.resolve(S.xn) : D.getBreakdown(a, 'nat', to).then(function (b) {
        return b.items.filter(function (x) { return x[0] !== 'その他' && !M.natOld[x[0]]; }).slice(0, XTOP).map(function (x) { return x[0]; });
      });
      return pick.then(function (list) {
        if (!S.xn) { auto = list; }
        if (!list.length) { return { ask: '②の「国籍・地域を足す」で、入れる国籍・地域を選んでください。' }; }
        return Promise.all(list.map(function (nm) { return D.getBreakdown(a, 'visa', to, [nm]); })).then(function (bs) {
          var bars = [], none = [];
          list.forEach(function (nm, i) {
            var total = bs[i].items.reduce(function (s, x) { return s + x[1]; }, 0); // 国籍・地域の人数（在留資格の「その他」もふくむ）
            if (!total) { none.push(nm); return; }
            bars.push({ name: nm, total: total, segs: bs[i].items.filter(function (x) { return x[0] !== 'その他'; }).slice(0, 3).map(function (x) { return { name: x[0], v: x[1] }; }) });
          });
          if (!bars.length) { return { why: bs[0] && bs[0].why || 'この地域・時点には、選んだ国籍・地域の人の数がありません' }; }
          bars.sort(function (p, q) { return q.total - p.total; });
          return { chart: { kind: 'cross', bars: bars, area: a.name, when: to }, meta: meta,
            note: none.length ? none.join('・') + 'は、この地域・時点の数がないため入れていません。' : '' };
        });
      });
    }
    if (S.kind === 'nat' || S.kind === 'visa') {
      var dim = S.kind, filter = dim === 'nat' ? v : n, dimName = dim === 'nat' ? '国籍・地域' : '在留資格', sp = isSp(to);
      return (sp ? Promise.resolve(spBreakdown(to)) : breakdown(a, dim, to, filter)).then(function (b) {
        if (!b.items.length) { return { why: b.why }; }
        var items = b.items.filter(function (x) { return x[0] !== 'その他'; });
        var total = b.total != null ? b.total : b.items.reduce(function (s, x) { return s + x[1]; }, 0);
        // くらべる国籍・地域を選んだときは、その国籍・地域だけ（並びは終了の時点の人数が多い順）。数がないものは入れずに、下の説明に書く
        var picked = dim === 'nat' && S.np.length ? S.np : null, pnote = '';
        if (picked) {
          var miss = picked.filter(function (nm) { return !items.some(function (x) { return x[0] === nm; }); });
          items = items.filter(function (x) { return picked.indexOf(x[0]) >= 0; });
          if (miss.length) { pnote = miss.join('・') + 'は、' + (sp ? '速報の発表にのっていない' : 'この地域・時点の数がない') + 'ため入れていません。'; }
          if (!items.length) { return { why: pnote }; }
        }
        var bnote = (b.partial ? b.partial + '。' : '') + pnote;
        if (!from && form === 'pie') {
          var parts = picked ? D.topWithOther(items, total, items.length) : D.topWithOther(b.items, total, 7);
          return { chart: { kind: 'pie', parts: parts, total: total, area: a.name, when: to, dim: dim, items: (picked ? items : b.items).slice(0, 10) }, meta: meta, note: bnote };
        }
        if (!from) { // 選んだ国籍・地域だけの棒は、その地域の順位ではないので、順位の字と「ランキング」を付けない
          var pnames = picked && items.slice(0, 3).map(function (x) { return x[0]; }).join('・') + (items.length > 3 ? 'など' : '');
          return { chart: { kind: 'rank', rows: items.slice(0, 10).map(function (x) { return [x[0], x[1]]; }), f: D.METRICS.count.f, metric: '人数', when: to, area: a.name, what: a.name + 'の' + dimName, rt: dim, noRank: !!picked },
            meta: meta, note: bnote, autoTitle: picked ? a.name + '｜在留外国人数（' + pnames + '）' : undefined };
        }
        if (form === 'diff') {
          return (sp ? Promise.resolve(items.map(function (x) { return spVal(x[0], from); })) :
            beforeOf(a, items.map(function (x) { return { nats: dim === 'nat' ? [x[0]] : n, visas: dim === 'visa' ? [x[0]] : v }; }), from)).then(function (bs) {
            return { chart: diffChart(items.map(function (x, i) { return [x[0], x[1], bs[i]]; }), dimName, a.name, from, to), meta: meta, note: bnote };
          });
        }
        var list = items.slice(0, picked ? NMAX : TOP).map(function (x) { return { name: x[0], key: x[0], nats: dim === 'nat' ? [x[0]] : n, visas: dim === 'visa' ? [x[0]] : v }; });
        return (sp ? Promise.resolve(spLine(list, from, to)) : lineOf(a, list, from, to)).then(function (l) {
          return { chart: { kind: 'line', per: l.per, series: l.series, index: false, area: a.name, when: to, from: from, dim: dim }, meta: meta,
            note: (picked ? '選んだ国籍・地域の移り変わりです。' : '終了の時点に多い' + TOP + 'つの移り変わりです。') + bnote };
        });
      });
    }
    if (S.kind === 'nx') {
      return combos(a, to, n, v).then(function (c) {
        if (!c.items.length) { return { why: c.why || '該当する統計データがありません' }; }
        var items = c.items.filter(function (x) { return x[0] !== 'その他' && x[1] !== 'その他'; });
        var nm = function (x) { return x[0] + '（' + x[1] + '）'; };
        var what = a.name + 'の国籍・地域×在留資格';
        if (!from) {
          return { chart: { kind: 'rank', rows: items.slice(0, 10).map(function (x) { return [nm(x), x[2]]; }), f: D.METRICS.count.f, metric: '人数', when: to, area: a.name, what: what, rt: 'nx' },
            meta: meta };
        }
        if (form === 'diff') {
          return beforeOf(a, items.map(function (x) { return { nats: [x[0]], visas: [x[1]] }; }), from).then(function (bs) {
            return { chart: diffChart(items.map(function (x, i) { return [nm(x), x[2], bs[i]]; }), '国籍・地域×在留資格', a.name, from, to), meta: meta };
          });
        }
        return lineOf(a, items.slice(0, TOP).map(function (x) { return { name: nm(x), nats: [x[0]], visas: [x[1]] }; }), from, to).then(function (l) {
          return { chart: { kind: 'line', per: l.per, series: l.series, index: false, area: a.name, when: to, from: from, dim: 'nx' }, meta: meta,
            note: '終了の時点に多い' + TOP + '組の移り変わりです。' };
        });
      });
    }
    // 地域（地図）
    var l = lv(), place = l === 'pref' ? '都道府県' : S.pref + 'の市区町村';
    if (from && form === 'line') {
      return (isSp(to) ? Promise.resolve(spLine([{ name: a.name, key: '総数' }], from, to)) : lineOf(a, [{ name: a.name, nats: n, visas: v }], from, to)).then(function (r) {
        return { chart: { kind: 'line', per: r.per, series: r.series, index: false, area: a.name, when: to, from: from }, meta: meta };
      });
    }
    var regs = l === 'pref' ? D.prefRegions() : D.muniRegions(S.pref, false);
    return (isSp(to) ? Promise.resolve(spRegions(to, from)) : D.regionValues(regs, 'count', to, n, v)).then(function (vals) {
      var rows = vals.map(function (x) {
        var i = x.s.per.indexOf(to), j = from ? x.s.per.indexOf(from) : -1;
        return { key: x.key, name: x.name, now: i >= 0 && !x.s.hid[i] ? x.s.val[i] : null, before: j >= 0 && !x.s.hid[j] ? x.s.val[j] : null };
      });
      if (!rows.some(function (r) { return r.now != null; })) { return { why: vals[0] && vals[0].why || '該当する統計データがありません' }; }
      if (form === 'bar') {
        return { chart: { kind: 'rank', rows: rows.filter(function (r) { return r.now != null; }).sort(function (p, q) { return q.now - p.now; }).slice(0, 10).map(function (r) { return [r.name, r.now]; }),
          f: D.METRICS.count.f, metric: '人数', when: to, area: l === 'pref' ? '全国' : S.pref, what: place, rt: l }, meta: meta };
      }
      if (form === 'diff') {
        return { chart: diffChart(rows.map(function (r) { return [r.name, r.now, r.before]; }), l === 'pref' ? '都道府県' : '市区町村', l === 'pref' ? '全国' : S.pref, from, to), meta: meta };
      }
      var roma = (M.prefs.filter(function (p) { return p[0] === S.pref; })[0] || [])[1];
      return new Promise(function (res) { K.loadShape(l === 'pref' ? 'assets/map/japan.json' : 'assets/map/pref-' + roma + '.json', res); }).then(function (shape) {
        var values = {}, names = {};
        rows.forEach(function (r) { values[r.key] = from ? (r.now != null && r.before != null ? r.now - r.before : null) : r.now; names[r.key] = r.name; });
        var f = from ? function (x) { return D.signed(x) + '人'; } : D.METRICS.count.f;
        var map = D.drawMap(shape, values, { f: f, names: names });
        var sorted = rows.filter(function (r) { return values[r.key] != null; }).sort(function (p, q) { return values[q.key] - values[p.key]; }).slice(0, 10).map(function (r) { return [r.name, values[r.key]]; });
        return { chart: { kind: 'map', shape: shape, values: values, names: names, f: f, short: D.shortOf(from ? 'diff1' : 'count'), sorted: sorted, metric: from ? '増減の人数' : '人数',
          when: to, from: from || undefined, area: l === 'pref' ? '全国' : S.pref, pop: false, cls: map._cls, legend: map._legend, level: l, rankHead: from ? '増えた順' : '多い順' },
          meta: meta };
      });
    });
  }

  // ---------- 画面の部品
  var ctl = el('div', 'xm-ctl'), out = el('div', 'xm-out');
  var prev = el('div', 'xm-prev'); prev.setAttribute('aria-live', 'polite');
  var noteP = el('p', 'xm-help xm-note');
  var sizeRow = el('div', 'xm-row');
  var tIn = el('input'); tIn.type = 'text';
  var tLab = el('label', 'dctl xm-title'); tLab.appendChild(el('span', 'dlab', 'タイトル（自動で作ります。書き直せます）')); tLab.appendChild(tIn);
  var siteCb = el('input'); siteCb.type = 'checkbox';
  var siteLab = el('label', 'dcheck'); siteLab.appendChild(siteCb); siteLab.appendChild(document.createTextNode(' サイト名を入れる（右下。アドレスは入れません）'));
  var acts = el('div', 'dtools xm-acts');
  var bSave = el('button', 'dbtn', 'PNGで保存'), bCopy = el('button', 'dbtn dbtn-sub', '画像をコピー'), bShare = el('button', 'dbtn dbtn-sub', '共有・写真に保存');
  [bSave, bCopy, bShare].forEach(function (b) { b.type = 'button'; acts.appendChild(b); });
  bShare.hidden = !(navigator.canShare && window.File && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var msg = el('p', 'dhelp xm-msg'); msg.setAttribute('role', 'status');
  var txt = el('textarea', 'xtext'); txt.rows = 4;
  var pLab = el('label', 'dctl'); pLab.appendChild(el('span', 'dlab', '投稿文（自動で作ります。書き直せます）')); pLab.appendChild(txt);
  var acts2 = el('div', 'dtools xm-acts'), bText = el('button', 'dbtn dbtn-sub', '投稿文をコピー'), aX = el('a', 'dbtn dbtn-sub', 'Xの投稿画面を開く');
  bText.type = 'button'; aX.target = '_blank'; aX.rel = 'noopener'; acts2.appendChild(bText); acts2.appendChild(aX);
  var xNote = el('p', 'xm-help', 'Xの投稿画面には画像は自動でつきません。先に「PNGで保存」か「画像をコピー」をして、投稿画面に画像を貼り付けてください。');
  var more = el('p', 'xm-more'), moreA = el('a', null, 'もっと細かく選ぶ・数を表で見る（ダッシュボード）→'); more.appendChild(moreA);
  [prev, noteP, sizeRow, tLab, siteLab, acts, msg, pLab, acts2, xNote, more].forEach(function (x) { out.appendChild(x); });
  var grid = el('div', 'xm-grid'); grid.appendChild(ctl); grid.appendChild(out); // 画面に入れるのは、データを読み込んでから（start）

  function pickRow(key, label, opts, value, onPick, wide) { // ボタンを並べる（選んでいるものは色と「✓」）
    var g = el('div', 'xm-pick' + (wide ? ' xm-kinds' : '')); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
    opts.forEach(function (o) {
      var b = el('button', null, '<b>' + esc(o[1]) + '</b>' + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '')); b.type = 'button';
      b.dataset.k = key + ':' + o[0]; b.setAttribute('aria-pressed', o[0] === value ? 'true' : 'false');
      b.addEventListener('click', function () { if (b.getAttribute('aria-pressed') !== 'true') { onPick(o[0]); } }); // 画像の形は並びを作り直さないので、いまの印で見る
      g.appendChild(b);
    });
    return g;
  }
  function selRow(key, label, groups, value, onPick) { // groups：[[見出し or '', [[値, 名前]]]]
    var s = el('select'); s.dataset.k = key;
    groups.forEach(function (g) {
      var host = s;
      if (g[0]) { host = el('optgroup'); host.label = g[0]; s.appendChild(host); }
      g[1].forEach(function (o) { var op = el('option'); op.value = o[0]; op.textContent = o[1]; host.appendChild(op); });
    });
    s.value = value;
    s.addEventListener('change', function () { onPick(s.value); });
    var l = el('label', 'dctl'); l.appendChild(el('span', 'dlab', esc(label))); l.appendChild(s);
    return l;
  }
  function step(no, title, sub) {
    var f = el('fieldset', 'xm-step'), lg = el('legend', null, '<span class="xm-no">' + no + '</span>' + esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : ''));
    f.appendChild(lg); return f;
  }
  function set(patch, snap) { snapped = snap || ''; Object.keys(patch).forEach(function (k) { S[k] = patch[k]; }); clamp(); render(); }
  function toWhen(w) { // 終了（時点）を選ぶ。速報を選んだとき、開始が速報より古ければ、いちばん古い速報の時点にする
    if (isSp(w) && S.from && SK.W.indexOf(S.from) < 0) { set({ to: w, from: SK.W[0] }, S.from); } else { set({ to: w }); }
  }
  function goSp(w) { // 「最新の速報で作る」：速報は全国の数だけなので、②の条件を外す（①が速報にない図なら国籍・地域に）
    S.pref = ''; S.muni = ''; S.nat = ''; S.visa = '';
    if (!SP_DIM[S.kind]) { S.kind = 'nat'; S.form = ''; }
    toWhen(w);
  }

  function natGroups() { // 地域区分（州）ごと。今はない国の古い名前は入れない
    var by = {}, order = M.regions.map(function (r) { return r[0]; });
    D.natList().forEach(function (x) { if (M.natOld[x]) { return; } var r = (M.natRegion[x] || ['その他'])[0]; (by[r] = by[r] || []).push([x, x]); });
    return [['', [['', 'すべて']]]].concat(order.concat(['その他']).filter(function (r) { return by[r]; }).map(function (r) { return [r, by[r]]; }));
  }
  // 国籍・地域を選ぶ欄：入れた国籍・地域（押すと外れる）と、足す欄。o：{ k（data-k の頭）, list, max, label, aria, onSet, reset：[ボタンの字, 押したとき] or null }
  function natPicker(o) {
    var list = o.list, box = el('div', 'xm-xn'), full = list.length >= o.max;
    box.appendChild(el('span', 'dlab', esc(o.label)));
    if (list.length) {
      var g = el('div', 'xm-pick xm-chips'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', o.aria);
      list.forEach(function (n) {
        var b = el('button', null, '<b>' + esc(n) + '</b><span aria-hidden="true">×</span>'); b.type = 'button'; b.dataset.k = o.k + ':' + n;
        b.setAttribute('aria-label', n + 'を外す');
        b.addEventListener('click', function () { o.onSet(list.filter(function (x) { return x !== n; })); });
        g.appendChild(b);
      });
      box.appendChild(g);
    }
    var rest = natGroups().slice(1).map(function (gr) { return [gr[0], gr[1].filter(function (x) { return list.indexOf(x[0]) < 0; })]; }).filter(function (gr) { return gr[1].length; });
    var add = selRow(o.k + 'add', full ? '国籍・地域を足す（' + o.max + 'まで。先に外してください）' : '国籍・地域を足す', [['', [['', '選んでください']]]].concat(rest), '', function (x) {
      if (x && list.length < o.max) { o.onSet(list.concat([x])); }
    });
    add.querySelector('select').disabled = full;
    box.appendChild(add);
    if (o.reset) {
      var r = el('button', 'dbtn dbtn-sub xm-reset', esc(o.reset[0])); r.type = 'button'; r.dataset.k = o.k + 'reset';
      r.addEventListener('click', o.reset[1]);
      box.appendChild(r);
    }
    return box;
  }
  function xnPicker() { // 国籍ごとの主な在留資格：入れる国籍・地域
    return natPicker({ k: 'xn', list: xnList(), max: XMAX, label: '入れる国籍・地域（' + XMAX + 'まで。押すと外れます）', aria: '入れる国籍・地域',
      onSet: function (l) { set({ xn: l }); }, reset: S.xn ? ['この地域で多い順の' + XTOP + 'つに戻す', function () { set({ xn: null }); }] : null });
  }
  function npPicker() { // ①が国籍・地域のとき：くらべる国籍・地域（えらばなければ多い順）
    return natPicker({ k: 'np', list: S.np, max: NMAX,
      label: S.np.length ? 'くらべる国籍・地域（' + NMAX + 'まで。押すと外れます）' : 'くらべる国籍・地域（えらばなければ、多い順に入ります）', aria: 'くらべる国籍・地域',
      onSet: function (l) { set({ np: l }); }, reset: S.np.length ? ['えらぶのをやめる（多い順に戻す）', function () { set({ np: [] }); }] : null });
  }
  function controls() {
    var f1 = step(1, '何のグラフ？');
    f1.appendChild(pickRow('kind', '何のグラフ', KINDS, S.kind, function (k) { set({ kind: k, form: '' }); }, true));
    var f2 = step(2, 'どこの・だれの', '（えらばなくてもよい）'), g2 = el('div', 'xm-sels');
    g2.appendChild(selRow('pref', S.kind === 'area' ? '地図の範囲' : '地域', [['', [['', S.kind === 'area' ? '全国（都道府県ごと）' : '全国']]], ['都道府県', M.prefs.map(function (p) { return [p[0], p[0] + (S.kind === 'area' ? '（市区町村ごと）' : '')]; })]],
      S.pref, function (x) { set({ pref: x, muni: '' }); }));
    if (S.kind !== 'area' && S.pref) {
      g2.appendChild(selRow('muni', '市区町村', [['', [['', S.pref + 'の全体']]], ['', D.munisOf(S.pref).map(function (m) { return [m.key, (m.kind === '区' ? '　' : '') + m.name]; })]],
        S.muni, function (x) { set({ muni: x }); }));
    }
    if (S.kind !== 'nat' && S.kind !== 'cross') { g2.appendChild(selRow('nat', '国籍・地域', natGroups(), S.nat, function (x) { set({ nat: x }); })); }
    if (S.kind !== 'visa' && S.kind !== 'cross') {
      var vo = []; // 全国で、①が国籍・地域か国籍×在留資格のときは、特定技能のすぐ下に1号・2号
      D.visaList().forEach(function (x) { vo.push([x, x]); if (x === TK && subOk()) { SUBS.forEach(function (s) { vo.push([s, '　' + s]); }); } });
      g2.appendChild(selRow('visa', '在留資格', [['', [['', 'すべて']]], ['', vo]], S.visa, function (x) { set({ visa: x }); }));
    }
    f2.appendChild(g2);
    if (tkOk()) { // 特定技能を1号・2号に分ける（全国の数だけ）
      var tkCb = el('input'); tkCb.type = 'checkbox'; tkCb.checked = S.tk; tkCb.dataset.k = 'tk';
      tkCb.addEventListener('change', function () { set({ tk: tkCb.checked }); });
      var tkLab = el('label', 'dcheck xm-tk'); tkLab.appendChild(tkCb); tkLab.appendChild(document.createTextNode(' 特定技能を1号・2号に分ける'));
      f2.appendChild(tkLab);
    }
    if (subVisa() || tkOk()) { f2.appendChild(el('p', 'xm-help', esc('特定技能の1号・2号は全国の数だけです（1号は' + wl(SUBD.from[SUBS[0]]) + 'から、2号は' + wl(SUBD.from[SUBS[1]]) + 'から）。'))); }
    if (S.kind === 'cross') { f2.appendChild(xnPicker()); }
    if (S.kind === 'nat') { f2.appendChild(npPicker()); }
    var per = periods(), opts = per.map(function (w) { return [w, wl(w)]; }), spM = isSp(S.to), spl = spList();
    var f3 = step(3, 'いつ？'), g3 = el('div', 'xm-sels');
    if (spl.length) { // 最新の速報へのボタン（見つけやすいように③のいちばん上。速報で作っているときは、確定した統計に戻すボタン）
      var last = spl[spl.length - 1];
      var sb = el('button', 'dbtn xm-spbtn' + (spM ? ' dbtn-sub' : ''), esc(spM ? '確定した統計（' + wl(per[per.length - 1]) + '）に戻す' : '最新の速報（' + wl(last) + '）で作る'));
      sb.type = 'button'; sb.dataset.k = 'spgo';
      sb.addEventListener('click', function () { if (spM) { set({ to: per[per.length - 1] }); } else { goSp(last); } });
      f3.appendChild(sb);
      if (!spM && !spAvail().length) { f3.appendChild(el('p', 'xm-help xm-sphelp', '速報は全国の国籍・地域／在留資格／都道府県の数だけです。押すと、それに合わせて①②を変えます。')); }
    }
    if (S.kind !== 'cross') { // 国籍ごとの主な在留資格は1時点だけ。終了が速報なら、開始も速報の時点
      var fo = spM ? SK.W.filter(function (w) { return w < S.to; }).map(function (w) { return [w, wl(w) + '（速報）']; }) : opts.slice(0, -1);
      g3.appendChild(selRow('from', '開始', [['', [['', 'なし（1時点）']]], [spM ? '法務省の速報' : '', fo]], S.from, function (x) {
        set(x && x >= S.to ? { from: x, to: per[per.length - 1] } : { from: x }); // 終了より後を選んだときは、終了をいちばん新しい時点に
      }));
    }
    var sp = spAvail(), spAll = spl.map(function (w) { return wl(w) + '（速報）'; }).join('・');
    g3.appendChild(selRow('to', S.from ? '終了' : '時点', [['', opts]].concat(sp.length ? [['法務省の速報', sp.map(function (w) { return [w, wl(w) + '（速報）']; })]] : []), S.to, toWhen)); // 開始より前を選んだときは、1時点だけに（clamp）
    f3.appendChild(g3);
    var help = [];
    if (S.kind !== 'cross') { help.push(S.from ? wl(S.from) + 'から' + wl(S.to) + 'まで（' + spanText(S.from, S.to) + '）の移り変わり・増減です。' : '開始をえらぶと、開始から終了までの移り変わり・増減になります。'); }
    if (snapped) { help.push('速報の数は' + wl(SK.W[0]) + 'からのため、開始を' + wl(snapped) + 'から' + wl(SK.W[0]) + 'に変えました。'); }
    help.push(spM ? '終了が速報のときは、開始も速報の数でくらべます（' + wl(SK.W[0]) + 'から）。' : '選べるのは数がある時点だけです（' + wl(per[0]) + 'から）。');
    if (spAll) {
      help.push(sp.length ? spAll + 'は、法務省が' + spRel(sp[sp.length - 1]).pub.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1年$2月$3日') + 'に発表した速報の数です。' :
        spAll + 'は、' + (SP_DIM[S.kind] ? '' : '①で「国籍・地域」「在留資格」「地域」のどれかを選び、') + '②で何も選ばないとき（全国）だけ選べます（法務省の速報の発表にある数だけのため）。');
    }
    f3.appendChild(el('p', 'xm-help', help.map(esc).join('<br>')));
    var nodes = [f1, f2, f3];
    if (forms().length > 1) {
      var f4 = step(4, 'グラフの形'); f4.appendChild(pickRow('form', 'グラフの形', forms(), S.form, function (x) { set({ form: x }); })); nodes.push(f4);
      if (S.form === 'diff') { // 増減の棒の並び順（画像にも、この並び順で入る）
        f4.appendChild(el('span', 'dlab xm-sortlab', '並び順'));
        f4.appendChild(pickRow('sort', '並び順', SORTS.map(function (o) { return [o[0], o[1] || ymd(S.to) + 'の人数順']; }), S.sort, function (x) { set({ sort: x }); }));
      }
    }
    var focusKey = document.activeElement && ctl.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    ctl.replaceChildren.apply(ctl, nodes);
    if (focusKey) { var back = ctl.querySelector('[data-k="' + focusKey + '"]'); if (back) { back.focus(); } } // 選びなおしても、押した所から続けて操作できる
    sizeRow.replaceChildren(el('span', 'dlab', '画像の形'), pickRow('size', '画像の形', SIZES, S.size, function (x) { S.size = x; draw(); sizeRow.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === 'size:' + x ? 'true' : 'false'); }); }));
  }
  function dashLink() {
    var q = new URLSearchParams();
    if (isSp(S.to)) { q.set('dim', SP_DIM[S.kind]); q.set('w', S.to); if (S.from) { q.set('from', S.from); q.set('to', S.to); } return 'sokuho.html#' + q.toString(); } // 速報は半期速報のページへ
    if (S.pref) { q.set('pref', S.pref); }
    if (S.kind !== 'area' && S.muni) { q.set('muni', S.muni); }
    if (nats().length) { q.set('nat', nats()[0]); }
    if (visas().length) { q.set('visa', SUBS.indexOf(visas()[0]) >= 0 ? TK : visas()[0]); } // ダッシュボードは特定技能をまとめたまま
    if ((S.kind === 'nat' || S.kind === 'visa') && S.from) { q.set('v', 'trend'); q.set('cmp', S.kind); q.set('from', S.from); q.set('to', S.to); }
    else if (S.kind === 'nat' || S.kind === 'visa') { q.set('v', S.kind); q.set('when', S.to); }
    else if (S.kind === 'area') { q.set('v', 'map'); q.set('when', S.to); }
    else if (S.kind === 'cross') { q.set('v', 'visa'); q.set('when', S.to); if (xnList()[0]) { q.set('nat', xnList()[0]); } } // いちばん上の国籍・地域の在留資格の内わけ
    else { q.set('v', 'rank'); q.set('rt', 'nx'); q.set('when', S.to); }
    return 'dash.html#' + q.toString();
  }

  // ---------- 画像
  var cur = null, canvas = null, busy = Promise.resolve(), token = 0;
  function sizeOf() { return X.SIZES.filter(function (s) { return s[0] === S.size; })[0]; }
  function draw() {
    if (!cur) { return; }
    canvas = X.compose([cur], sizeOf(), tIn.value, { site: siteCb.checked });
    canvas.className = 'xcanvas'; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', '画像の見本：' + tIn.value);
    prev.replaceChildren(canvas);
    if (!txt.dataset.edited) { txt.value = X.postText(cur, tIn.value); }
    aX.href = 'https://x.com/intent/post?text=' + encodeURIComponent(txt.value);
    var text = canvas._text;
    busy = X.glyphs(text).then(function (got) { if (got) { draw(); } }); // まず手元の字で描き、足りない字を読み込んだら描き直す
  }
  function enable(on) { [bSave, bCopy, bShare, bText].forEach(function (b) { b.disabled = !on; }); aX.classList.toggle('xm-off', !on); }
  function render() {
    var my = ++token, sp = isSp(S.to);
    controls();
    moreA.href = dashLink();
    moreA.textContent = sp ? '速報の数を表で見る（法務省・半期速報のページ）→' : 'もっと細かく選ぶ・数を表で見る（ダッシュボード）→';
    prev.replaceChildren(el('span', 'xm-wait', '画像を作っています…'));
    noteP.textContent = ''; msg.textContent = ''; enable(false);
    build().then(function (r) {
      if (my !== token) { return; }
      if (S.kind === 'cross' && !S.xn) { controls(); } // はじめに入れた国籍・地域（その地域で多い順）を②に出す
      if (r.why || r.ask) {
        cur = null; canvas = null;
        prev.replaceChildren(el('p', 'dnodata', esc(r.ask || '該当する統計データがありません。' + r.why)));
        tIn.value = ''; txt.value = ''; return;
      }
      cur = { chart: r.chart, meta: r.meta, autoTitle: r.autoTitle };
      if (sp) { cur.src = SP_SRC; cur.status = '速報'; } // 画像の時点の横と投稿文に「（速報）」、出典は報道発表
      tIn.value = X.autoTitle(cur); delete txt.dataset.edited;
      noteP.textContent = (!sp ? '' : (S.from ? '開始も終了も法務省の速報の数です（その時点の発表にないものは、' + wl(S.to) + 'の発表にのった数）。' : '法務省の速報（' + wl(S.to) + '）の数です。') +
        'くわしい表（確定統計）は、あとで e-Stat に出ます。' +
        (S.kind === 'nat' ? '発表にのっている国籍・地域は多い' + spItems(S.to).length + 'までです' + (!S.from && S.form === 'pie' ? '（「その他」は総数からグラフの国籍・地域を引いた数）。' : '。') : '')) + (r.note || '');
      enable(true); draw();
    }).catch(function (e) {
      if (my !== token) { return; }
      console.error(e);
      prev.replaceChildren(el('p', 'dnodata', 'データを読み込めませんでした。しばらくしてから、もう一度選んでください。'));
    });
  }
  tIn.addEventListener('input', draw);
  siteCb.addEventListener('change', draw);
  txt.addEventListener('input', function () { txt.dataset.edited = '1'; aX.href = 'https://x.com/intent/post?text=' + encodeURIComponent(txt.value); });
  function fileName() { return tIn.value.replace(/[\\/:*?"<>|？\s]+/g, '_').slice(0, 60) + '_' + S.size + '.png'; }
  function withBlob(cb) { busy.then(function () { canvas.toBlob(cb, 'image/png'); }); }
  bSave.addEventListener('click', function () {
    withBlob(function (b) {
      var a = el('a'); a.href = URL.createObjectURL(b); a.download = fileName();
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      msg.textContent = '保存しました（' + a.download + '）。見つからないときは、ブラウザの「ダウンロード」を見てください。';
    });
  });
  bCopy.addEventListener('click', function () {
    if (!navigator.clipboard || !window.ClipboardItem) { msg.textContent = 'このブラウザでは画像をコピーできません。「PNGで保存」を使ってください。'; return; }
    withBlob(function (b) {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(function () { msg.textContent = '画像をコピーしました。投稿画面に貼り付けられます。'; },
        function () { msg.textContent = '画像をコピーできませんでした。「PNGで保存」を使ってください。'; });
    });
  });
  bShare.addEventListener('click', function () {
    withBlob(function (b) {
      var f = new File([b], fileName(), { type: 'image/png' });
      if (!navigator.canShare({ files: [f] })) { msg.textContent = 'このブラウザでは共有できません。「PNGで保存」を使ってください。'; return; }
      navigator.share({ files: [f], title: tIn.value }).then(function () { msg.textContent = '共有の画面を開きました。'; }, function () { /* やめたとき */ });
    });
  });
  bText.addEventListener('click', function () {
    var done = function () { msg.textContent = '投稿文をコピーしました。'; };
    if (navigator.clipboard) { navigator.clipboard.writeText(txt.value).then(done, function () { txt.select(); }); } else { txt.select(); }
  });

  // ほかのページの「国籍・地域を選んで画像を作る」から来たとき（index.html?xm=cross&pref=…&muni=…&nat=中国,ベトナム#xmaker）は、
  // その地域・国籍・地域を選んだ「国籍ごとの主な在留資格」で始める（名前が分からないものは使わない）
  function preset(q) {
    if (q.get('xm') !== 'cross') { return false; }
    var p = q.get('pref') || '', mu = q.get('muni') || '';
    var ns = (q.get('nat') || '').split(',').filter(function (x, i, arr) { return x && D.natList().indexOf(x) >= 0 && arr.indexOf(x) === i; }).slice(0, XMAX);
    S.kind = 'cross'; S.form = ''; S.to = '';
    S.pref = M.prefs.some(function (x) { return x[0] === p; }) ? p : '';
    S.muni = S.pref && D.muni(mu) && D.muni(mu).pref === S.pref ? mu : '';
    S.xn = ns.length ? ns : null;
    return true;
  }
  var started = false, want = null; // want：読み込みが終わる前に押された入口の条件
  function start() { // はじめて開いたときに、データを読み込んで選ぶ部分を作る（閉じたままなら読み込まない）
    if (started) { return; }
    started = true;
    var spLoad = fetch('data/sokuho.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); // 読めなくても、確定統計だけで動かす
    var subLoad = fetch('data/japan-sub.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); // 読めなければ、1号・2号は選べないだけ
    Promise.all([D.ready(), spLoad, subLoad]).then(function (r) {
      M = r[0]; SK = r[1]; SUBD = r[2];
      root.querySelector('.xm-body').replaceChildren(grid);
      preset(want || new URLSearchParams(location.search)); want = null; clamp(); render();
    }, function () { root.querySelector('.xm-body').replaceChildren(el('p', 'dnodata', 'データを読み込めませんでした。')); });
  }
  root.addEventListener('toggle', function () { if (root.open) { start(); } });
  document.addEventListener('click', function (ev) { // このページの中の入口（国籍・地域ごとの主な在留資格のカード）は、読み込み直さずに開いて切り替える
    var a = ev.target.closest && ev.target.closest('a.xmlink');
    if (!a) { return; }
    ev.preventDefault();
    var q = new URL(a.href, location.href).searchParams;
    if (!M) { want = q; } else if (preset(q)) { clamp(); render(); }
    root.open = true; start();
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  function openByUrl() { if (new URLSearchParams(location.search).get('xm') || location.hash === '#xmaker') { root.open = true; } } // ほかのページの入口・#xmaker から来たときは開いておく
  window.addEventListener('hashchange', openByUrl);
  openByUrl();
  if (root.open) { start(); }
})();

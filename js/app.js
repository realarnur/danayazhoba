/* «Сөз зергері» — интерактивті платформа логикасы */
{
const D = window.DATA;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ic = (id, cls = "") => `<svg class="${cls}"><use href="#${id}"/></svg>`;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dayNum = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function shuffle(a, r = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- сақтау (тек осы құрылғыда) ---------- */
const KEY = "soz-zergeri-v1";
const fresh = () => ({
  nick: "", color: "#2fbf71", welcomed: false,
  learned: [], saved: [], vitamins: 0, points: 0, stars: 0,
  games: {}, badges: [], tests: [], last: null,
  challenge: [false, false, false, false, false, false, false],
  dict: D.dictSeed.map(d => ({ ...d })), sentences: [], built: 0
});
let S = fresh();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(fresh(), JSON.parse(raw)); } catch (e) { /* жад қолжетімсіз */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* жад қолжетімсіз */ } }

/* ---------- көмекші UI ---------- */
let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); }
function plus(el, txt) {
  const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
  const p = document.createElement("span"); p.className = "plus"; p.textContent = txt;
  p.style.left = (r.left + r.width / 2 - 24) + "px"; p.style.top = (r.top - 10) + "px";
  document.body.appendChild(p); setTimeout(() => p.remove(), 1000);
}
function vitamin(n = 1, el) {
  S.vitamins += n; save(); updateHeader();
  const v = $(".vit"); v.classList.remove("pop"); void v.offsetWidth; v.classList.add("pop");
  if (el) plus(el, `+${n} дәрумен`);
}
function addBadge(name) { if (!S.badges.includes(name)) { S.badges.push(name); save(); return true; } return false; }

function openModal(html) { $("#modal-body").innerHTML = html; $("#modal").hidden = false; const f = $("#modal-body input, #modal-body button"); if (f) f.focus(); }
function closeModal() { $("#modal").hidden = true; }
$("#modal-x").onclick = closeModal;
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

/* ---------- дауыстап оқу ---------- */
function speak(text) {
  try {
    if (!("speechSynthesis" in window)) { toast("Бұл құрылғыда дыбыстау мүмкіндігі жоқ"); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const vs = speechSynthesis.getVoices();
    const v = vs.find(v => /^kk/i.test(v.lang)) || vs.find(v => /^ru/i.test(v.lang));
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "kk-KZ";
    u.rate = .85; speechSynthesis.speak(u);
  } catch (e) { toast("Дыбыстау мүмкін болмады"); }
}

/* ---------- деңгейлер ---------- */
const levelOf = n => D.levels.find(l => n >= l.min && n <= l.max) || D.levels[D.levels.length - 1];
const awardOf = sc20 => D.awards.find(a => sc20 >= a.min && sc20 <= a.max);
const gamesDone = () => D.games.filter(g => S.games[g.id]).length;
const sentCount = () => S.sentences.length + S.built;

function updateHeader() {
  $("#vit-count").textContent = S.vitamins;
  const a = $("#btn-profile"); a.style.background = S.color;
  $("#avatar-letter").textContent = S.nick ? S.nick.trim().charAt(0).toUpperCase() : "?";
  $("#hero-learned").textContent = S.learned.length;
}

/* =====================================================
   РОУТЕР
   ===================================================== */
const pages = ["home", "alem", "test", "dariger", "sheber", "zertteu"];
function route() {
  let r = (location.hash || "#home").slice(1);
  if (!pages.includes(r)) r = "home";
  pages.forEach(p => { $("#page-" + p).hidden = p !== r; });
  $$("[data-r]").forEach(a => a.classList.toggle("on", a.dataset.r === r));
  ({ home: renderHome, alem: renderWords, test: renderTestStart, dariger: renderHub, sheber: renderWorkshop, zertteu: renderResearch })[r]();
  scrollTo(0, 0);
}
addEventListener("hashchange", route);

/* =====================================================
   БАСТЫ БЕТ
   ===================================================== */
function chartRows(rows, a, b, la, lb, cb = "c-after") {
  return `<div class="legend"><span><i class="c-before"></i>${la}</span><span><i class="${cb}"></i>${lb}</span></div>` +
    rows.map(r => {
      const d = r[b] - r[a];
      return `<div class="crow"><div class="crow-h"><b>${esc(r.k)}</b><span class="delta ${d < 0 ? "neg" : ""}">${d >= 0 ? "+" : ""}${d} п.т.</span></div>
      <div class="cbar"><div class="tr"><i class="c-before" style="width:${r[a]}%"></i></div><span class="v">${r[a]}%</span></div>
      <div class="cbar"><div class="tr"><i class="${cb}" style="width:${r[b]}%"></i></div><span class="v">${r[b]}%</span></div></div>`;
    }).join("");
}
function renderHome() {
  const i = dayNum % D.words.length;
  $("#home-word").innerHTML = `<div class="wgrid" style="grid-template-columns:minmax(0,1fr)">${wordCard(i)}</div>`;
  $("#home-chart").innerHTML = chartRows(D.research, "before", "after", "Тәжірибеге дейін", "Тәжірибеден кейін");
}

/* =====================================================
   1. СӨЗ ӘЛЕМІ
   ===================================================== */
let wFilter = "all", wQuery = "";
const todayFive = () => shuffle(D.words.map((_, i) => i), rng(dayNum + 7)).slice(0, 5);
function wordCard(i) {
  const w = D.words[i], learned = S.learned.includes(i), saved = S.saved.includes(i);
  const [mean, ...rest] = w.alts;
  return `<article class="wcard ${learned ? "learned" : ""}" data-i="${i}">
    <div class="flip" data-act="flip" tabindex="0" role="button" aria-label="${esc(w.s)} — карточканы аудару">
      <div class="flip-in">
        <div class="face front"><span class="num">${i + 1}</span><span class="slang">${esc(w.s)}</span><span class="hint">Әдеби баламасын көру үшін бас</span></div>
        <div class="face back">
          <span class="lbl">Мағынасы</span><span class="mean">${esc(mean)}</span>
          ${rest.length ? `<span class="lbl">Әдеби баламалары</span><div class="alts">${rest.map(a => `<span>${esc(a)}</span>`).join("")}</div>` : ""}
          <p class="ex">${esc(w.ex)}</p>
        </div>
      </div>
    </div>
    <div class="wact">
      <button class="ibtn" data-act="speak" type="button" aria-label="Тыңдау" title="Тыңдау">${ic("i-speaker")}</button>
      <button class="ibtn ${saved ? "on" : ""}" data-act="save" type="button" aria-label="Жеке сөздікке сақтау" title="Сақтау">${ic("i-bookmark")}</button>
      <button class="lbtn ${learned ? "on" : ""}" data-act="learn" type="button">${ic("i-check")}${learned ? "Үйрендім" : "Үйрендім деп белгіле"}</button>
      <button class="ibtn" data-act="more" type="button" aria-label="Толық карточка" title="Толық карточка">${ic("i-right")}</button>
    </div>
  </article>`;
}
function renderWords() {
  const q = wQuery.trim().toLowerCase();
  let idx = D.words.map((_, i) => i);
  if (wFilter === "today") idx = todayFive();
  if (wFilter === "learned") idx = idx.filter(i => S.learned.includes(i));
  if (wFilter === "saved") idx = idx.filter(i => S.saved.includes(i));
  if (q) idx = idx.filter(i => { const w = D.words[i]; return (w.s + " " + w.alts.join(" ") + " " + w.ex).toLowerCase().includes(q); });
  const empty = wFilter === "learned" && !q ? "Әзірге үйренген сөз жоқ. Карточканы оқып, «Үйрендім» батырмасын бас!"
    : wFilter === "saved" && !q ? "Сақталған сөз жоқ. Бетбелгі белгішесін басып, сөзді жеке сөздікке қос."
    : "Мұндай сөз табылмады. Басқаша жазып көр.";
  $("#word-grid").innerHTML = idx.length ? idx.map(wordCard).join("") : `<p class="empty">${empty}</p>`;
  const n = S.learned.length;
  $("#alem-count").textContent = n; $("#alem-bar").style.width = (n / 30 * 100) + "%";
}
function wordDetail(i) {
  const w = D.words[i], [mean, ...rest] = w.alts, learned = S.learned.includes(i), saved = S.saved.includes(i);
  openModal(`<div class="dcard" data-i="${i}">
    <h2>Сөздік карточкасы</h2>
    <div class="drow"><span>Сленг сөз</span><span class="dslang">${esc(w.s)}</span></div>
    <div class="drow"><span>Мағынасы</span><b>${esc(mean)}</b></div>
    <div class="drow"><span>Әдеби баламалары</span><b>${esc(rest.length ? rest.join(", ") : mean)}</b></div>
    <div class="drow"><span>Көркем сөйлем</span><span>${esc(w.ex)}</span></div>
    <div class="btn-row">
      <button class="btn btn-sky btn-sm" data-act="speak" type="button">${ic("i-speaker")}Тыңдау</button>
      <button class="btn btn-sm ${saved ? "btn-sun" : ""}" data-act="save" type="button">${ic("i-bookmark")}${saved ? "Сақталды" : "Жеке сөздікке қосу"}</button>
      <button class="btn btn-sm ${learned ? "btn-green" : ""}" data-act="learn" type="button">${ic("i-check")}Үйрендім</button>
    </div></div>`);
}
function wordAction(act, i, el) {
  const w = D.words[i];
  if (act === "flip") { el.classList.toggle("open"); return; }
  if (act === "speak") { speak(w.s + ". " + w.alts.join(", ") + ". " + w.ex); return; }
  if (act === "more") { wordDetail(i); return; }
  if (act === "save") {
    if (S.saved.includes(i)) { S.saved = S.saved.filter(x => x !== i); S.dict = S.dict.filter(d => d.from !== i); toast(`«${w.s}» жеке сөздіктен алынды`); }
    else { S.saved.push(i); if (!S.dict.some(d => d.w.toLowerCase() === w.s.toLowerCase())) S.dict.push({ w: w.s, b: w.alts.slice(0, 2).join(", "), s: w.ex, from: i }); toast(`«${w.s}» жеке сөздікке қосылды`); }
  }
  if (act === "learn") {
    if (S.learned.includes(i)) { S.learned = S.learned.filter(x => x !== i); toast(`«${w.s}» үйренілгендерден алынды`); }
    else {
      const before = levelOf(S.learned.length).tree;
      S.learned.push(i); vitamin(1, el);
      const after = levelOf(S.learned.length).tree;
      toast(before !== after ? `Жарайсың! Сөз ағашың енді — «${after}»!` : `Жарайсың! «${w.s}» — үйренілген сөз. Сөз ағашыңа жаңа жапырақ қосылды!`);
    }
  }
  save(); updateHeader();
  if (!$("#modal").hidden) wordDetail(i);
  const r = (location.hash || "#home").slice(1);
  if (r === "alem") renderWords(); else if (r === "home") renderHome();
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const host = b.closest("[data-i]"); if (!host || !(host.classList.contains("wcard") || host.classList.contains("dcard"))) return;
  wordAction(b.dataset.act, +host.dataset.i, b);
});
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("flip")) { e.preventDefault(); e.target.classList.toggle("open"); }
});
$("#word-search").addEventListener("input", e => { wQuery = e.target.value; renderWords(); });
$$(".chip[data-f]").forEach(c => c.onclick = () => {
  wFilter = c.dataset.f; $$(".chip[data-f]").forEach(x => x.classList.toggle("on", x === c)); renderWords();
});
$("#btn-random").onclick = () => wordDetail(Math.floor(Math.random() * D.words.length));

/* =====================================================
   2. БІЛІМІҢДІ СЫНА
   ===================================================== */
let T = null;
const SUF = { 0: "іне", 1: "іне", 2: "сіне", 3: "іне", 4: "іне", 5: "іне", 6: "сына", 7: "сіне", 8: "іне", 9: "ына" };
const ord = n => n + "-" + (n === 0 ? "іне" : n % 10 === 0 ? (n === 10 ? "ына" : "сына") : SUF[n % 10]);
const MONTHS = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
const fmtDate = iso => { const d = new Date(iso); return `${d.getFullYear()} ж. ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
function updateTestHead() {
  $("#test-last").textContent = S.last ? `${S.last.score}/20 · ${S.last.pct}%` : "—";
  $("#test-bar").style.width = (S.last ? S.last.pct : 0) + "%";
}
function renderTestStart() {
  updateTestHead();
  const hist = S.tests.length ? `<ul class="hist">${S.tests.map((t, k) => `<li><span>${k === 0 ? "Бастапқы" : k === S.tests.length - 1 ? "Қорытынды" : "Аралық"} · ${esc(fmtDate(t.date))}</span><b>${t.score}/20 · ${t.pct}%</b></li>`).join("")}</ul>`
    : `<p class="small">Әзірге сақталған нәтиже жоқ. Алғашқы сақталған нәтиже — бастапқы тест болады.</p>`;
  $("#test-root").innerHTML = `<div class="tgrid">
    <div class="panel tstart">
      <h2>Тест 20 сұрақтан тұрады</h2>
      <p class="small">Әр сұраққа үш жауап нұсқасы беріледі. Әр дұрыс жауапқа 1 балл. Соңында қателеріңді көріп, қайта тапсыра аласың.</p>
      <div class="facts">
        <div class="fact"><b>15</b><span>1-деңгей: баламаны тап</span></div>
        <div class="fact"><b>5</b><span>2-деңгей: сөйлемді түзет</span></div>
        <div class="fact"><b>1</b><span>балл әр жауапқа</span></div>
      </div>
      <div class="btn-row"><button class="btn btn-sun btn-lg" id="t-start" type="button">${ic("i-play")}Тестті бастау</button></div>
    </div>
    <div class="panel">
      <div class="panel-h"><h2 class="h3">Марапат дәрежелері</h2>${ic("i-trophy", "ic")}</div>
      <table class="atable"><tbody>${D.awards.map(a => `<tr><td>${a.min}–${a.max}</td><td>${a.res}</td><td><span class="medal m-${a.color}">${ic("i-star")}${a.title}</span></td></tr>`).join("")}</tbody></table>
      <div class="panel-h" style="margin-top:18px"><h2 class="h3">Менің нәтижелерім</h2></div>
      ${hist}
    </div></div>`;
  $("#t-start").onclick = () => startTest(D.test.map((_, i) => i), "full");
}
function startTest(qs, mode) { T = { qs, i: 0, ans: [], mode, ord: qs.map(qi => shuffle(D.test[qi].o.map((_, k) => k))) }; renderQ(); }
function renderQ() {
  const qi = T.qs[T.i], q = D.test[qi], n = T.qs.length;
  $("#test-root").innerHTML = `<div class="qbox">
    <div class="qtop"><span>${T.mode === "errors" ? "Қателермен жұмыс · " : ""}${T.i + 1}-сұрақ / ${n}</span><span class="tag">${ic("i-check")} ${T.ans.filter(a => a.ok).length} балл</span></div>
    <div class="qprog"><i style="width:${T.i / n * 100}%"></i></div>
    <div class="qcard">
      <span class="qlvl">${q.lvl === 2 ? "2-деңгей · Сөйлемді әдеби тілге айналдыр" : "1-деңгей · Әдеби баламасын тап"}</span>
      <p class="qtext">${esc(q.q)}</p>
      <div class="opts">${T.ord[T.i].map((k, j) => `<button class="opt" data-k="${k}" type="button"><span class="let">${"ABC"[j]}</span>${esc(q.o[k])}</button>`).join("")}</div>
      <div class="fb" id="fb"></div>
    </div></div>`;
  $$(".opt").forEach(b => b.onclick = () => answer(+b.dataset.k));
}
function answer(k) {
  const qi = T.qs[T.i], q = D.test[qi], ok = k === q.a;
  T.ans.push({ qi, k, ok });
  $$(".opt").forEach(b => { const j = +b.dataset.k; b.disabled = true; if (j === q.a) b.classList.add("ok"); else if (j === k) b.classList.add("bad"); });
  const last = T.i === T.qs.length - 1;
  const fb = $("#fb"); fb.className = "fb " + (ok ? "ok" : "bad");
  fb.innerHTML = `<span>${ok ? "Дұрыс! Жарайсың!" : `Қате. Дұрыс жауабы: «${esc(q.o[q.a])}»`}</span><button class="btn btn-sky" id="t-next" type="button">${last ? "Нәтижені көру" : "Келесі"}${ic("i-right")}</button>`;
  $("#t-next").focus();
  $("#t-next").onclick = () => { if (last) finishTest(); else { T.i++; renderQ(); } };
}
function catPct(ans) {
  const c = {};
  ["tanu", "balama", "qoldanu"].forEach(cat => {
    const xs = ans.filter(a => D.test[a.qi].cat === cat);
    c[cat] = xs.length ? Math.round(xs.filter(a => a.ok).length / xs.length * 100) : 0;
  });
  return c;
}
function finishTest() {
  const n = T.qs.length, score = T.ans.filter(a => a.ok).length, pct = Math.round(score / n * 100);
  const full = T.mode === "full";
  const aw = awardOf(full ? score : Math.round(pct / 5));
  let result = null;
  if (full) {
    result = { date: new Date().toISOString(), score, total: n, pct, cats: catPct(T.ans) };
    S.last = result; addBadge(aw.title); save(); updateTestHead();
  }
  const R = 96, C = 2 * Math.PI * R;
  const wrong = T.ans.filter(a => !a.ok).map(a => a.qi);
  const head = score === n ? "Керемет!" : score >= n * .7 ? "Жарайсың!" : score >= n / 2 ? "Жақсы бастама!" : "Үйренуді жалғастыр!";
  $("#test-root").innerHTML = `<div class="panel">
    <div class="result">
      <div class="ring">
        <svg viewBox="0 0 240 240"><circle cx="120" cy="120" r="${R}" stroke="#e3f4ff" stroke-width="24"/><circle cx="120" cy="120" r="${R}" stroke="${pct >= 70 ? "#2fbf71" : pct >= 50 ? "#ffd23f" : "#ff7fa0"}" stroke-width="24" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}" transform="rotate(-90 120 120)" style="transition:stroke-dashoffset 1s"/></svg>
        <div class="rv"><b>${pct}%</b><span>${score}/${n} балл</span></div>
      </div>
      <div>
        <h2 class="h2">${head}</h2>
        <p class="rmsg">Сен ${n} сұрақтың ${ord(score)} дұрыс жауап бердің. Нәтижең: <b>${pct}%</b>.${full ? ` Жаңа дәрежең: <b>«${aw.title}»</b>! ` : " "}Сен бүгін әдеби сөздерді қолдануға тағы бір қадам жақындадың!</p>
        ${full ? `<span class="medal m-${aw.color}">${ic("i-trophy")}${aw.title}</span>` : ""}
        <div class="btn-row">
          <button class="btn btn-pink" id="t-err" type="button" ${wrong.length ? "" : "disabled"}>${ic("i-pen")}Қателермен жұмыс</button>
          <button class="btn btn-sun" id="t-again" type="button">${ic("i-refresh")}Қайта тапсыру</button>
          ${full ? `<button class="btn btn-green" id="t-save" type="button">${ic("i-bookmark")}Нәтижемді сақтау</button>` : ""}
        </div>
      </div>
    </div>
    <h3 class="h3" style="margin-top:28px">Дұрыс және қате жауаптарың</h3>
    <ol class="review">${T.ans.map(a => { const q = D.test[a.qi]; return `<li class="${a.ok ? "r-ok" : "r-bad"}"><span class="mk">${ic(a.ok ? "i-check" : "i-x")}</span><div><div class="rq">${esc(q.q)}</div><div class="ra">${a.ok ? `Сенің жауабың: <em>${esc(q.o[a.k])}</em>` : `Сенің жауабың: <del>${esc(q.o[a.k])}</del> · Дұрысы: <em>${esc(q.o[q.a])}</em>`}</div></div></li>`; }).join("")}</ol>
  </div>`;
  $("#t-err").onclick = () => startTest(wrong, "errors");
  $("#t-again").onclick = () => startTest(D.test.map((_, i) => i), "full");
  const sv = $("#t-save");
  if (sv) sv.onclick = () => {
    S.tests.push(result); save(); sv.disabled = true;
    sv.innerHTML = `${ic("i-check")}Сақталды`;
    toast(S.tests.length === 1 ? "Бастапқы нәтиже сақталды. Ойындардан кейін қайта тапсыр!" : "Қорытынды нәтиже сақталды. «Зерттеу» бетінде салыстыр!");
  };
  scrollTo({ top: 0 });
}

/* =====================================================
   3. СӨЗ ДӘРІГЕРІ — ойындар
   ===================================================== */
let G = null;
function docSay(t, mood = "") { const s = $("#doc-say"); s.textContent = t; s.className = "say " + mood; }
function updateGamesHead() { const n = gamesDone(); $("#games-count").textContent = n; $("#games-bar").style.width = (n / 5 * 100) + "%"; }
function renderHub() {
  G = null; updateGamesHead();
  docSay(gamesDone() === 5 ? "Сен барлық ойынды аяқтадың! Енді қай ойынды қайталайсың?" : "Сәлем! Мен — Сөз дәрігерімін. Ойынды таңда да, сленгпен «ауырған» сөздерді бірге емдейік!");
  const cols = ["#ffd23f", "#2fbf71", "#2fa9f5", "#ff7fa0"];
  const pills = Array.from({ length: Math.min(S.vitamins, 60) }, (_, k) => `<i class="jp" style="--c:${cols[k % 4]}"></i>`).join("");
  $("#game-root").innerHTML = `<div class="ghub">
    <div class="glist">${D.games.map((g, k) => `<button class="gtile ${S.games[g.id] ? "done" : ""}" data-g="${g.id}" type="button">
      <span class="gn">${k + 1}-ойын</span><b>${g.name}</b><p>${g.task}</p><span class="rw">${ic(g.id === "three" ? "i-star" : g.id === "detect" ? "i-trophy" : "i-pill")}${g.reward}</span></button>`).join("")}</div>
    <div class="jar"><div class="jar-lid"></div><div class="jar-in">${pills}</div><b>${S.vitamins}</b><span>дәрумен жиналды</span>
      <div class="mini"><span>${ic("i-trophy")} ${S.points} ұпай</span><span>${ic("i-star")} ${S.stars} жұлдыз</span></div></div>
  </div>`;
  $$(".gtile").forEach(b => b.onclick = () => startGame(b.dataset.g));
}
function gameFrame(id, score, body) {
  const g = D.games.find(x => x.id === id), k = D.games.indexOf(g);
  return `<div class="gbar"><button class="btn btn-sm" id="g-back" type="button">${ic("i-left")}Ойындар</button><h2>${k + 1}. ${g.name}</h2><div class="gscore">${score}</div></div><div class="gstage">${body}</div>`;
}
function bindBack() { $("#g-back").onclick = renderHub; }
function startGame(id) { ({ match: gMatch, detect: gDetect, memory: gMemory, rescue: gRescue, three: gThree })[id](); $("#page-dariger").scrollIntoView({ block: "start" }); }
function finishGame(id, extra) {
  const g = D.games.find(x => x.id === id);
  S.games[id] = true; addBadge(g.badge); save(); updateGamesHead();
  docSay(`Керемет! Сен «${g.name}» ойынын аяқтадың!`, "ok");
  openModal(`<div class="celebr"><svg class="doc-fig"><use href="#doctor"/></svg><h2 style="padding:0">Жарайсың!</h2>
    <p>${extra}</p><span class="medal m-sun">${ic("i-trophy")}${g.badge}</span>
    <div class="btn-row" style="justify-content:center"><button class="btn btn-sun" id="c-again" type="button">${ic("i-refresh")}Қайта ойнау</button><button class="btn btn-green" id="c-hub" type="button">Ойындарға оралу</button></div></div>`);
  $("#c-again").onclick = () => { closeModal(); startGame(id); };
  $("#c-hub").onclick = () => { closeModal(); renderHub(); };
}

/* 1-ойын. Сөз дәрігері — сәйкестендіру */
function gMatch() {
  G = { sel: null, done: 0, err: 0, right: shuffle(D.match.map((_, i) => i)) };
  docSay("Сол жақтан сленг сөзді, оң жақтан оның әдеби шипасын таңда!");
  const draw = () => {
    $("#game-root").innerHTML = gameFrame("match", `<span>${ic("i-pill")} ${G.done}/8</span>`,
      `<div class="mcols"><div class="mcol l"><h3>Сленг</h3>${D.match.map((p, i) => `<button class="mbtn" data-l="${i}" type="button">${esc(p[0])}</button>`).join("")}</div>
       <div class="mcol r"><h3>Әдеби шипа</h3>${G.right.map(i => `<button class="mbtn" data-r="${i}" type="button">${esc(D.match[i][1])}</button>`).join("")}</div></div>`);
    bindBack();
    $$("[data-l]").forEach(b => b.onclick = () => { if (b.classList.contains("ok")) return; $$("[data-l]").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); G.sel = +b.dataset.l; });
    $$("[data-r]").forEach(b => b.onclick = () => {
      if (b.classList.contains("ok")) return;
      if (G.sel === null) { docSay("Алдымен сол жақтан сленг сөзді таңда."); return; }
      const lb = $(`[data-l="${G.sel}"]`);
      if (+b.dataset.r === G.sel) {
        lb.classList.remove("sel"); lb.classList.add("ok"); b.classList.add("ok"); lb.disabled = b.disabled = true;
        G.done++; G.sel = null; vitamin(1, b); $(".gscore").innerHTML = `<span>${ic("i-pill")} ${G.done}/8</span>`;
        docSay(["Дұрыс! Міне, саған дәрумен!", "Тамаша ем! Тағы бір дәрумен!", "Керемет! Сөз сауықты!"][G.done % 3], "ok");
        if (G.done === 8) setTimeout(() => finishGame("match", `Сен 8 сөзді емдеп, 8 дәрумен жинадың${G.err ? "" : " — бірде-бір қатесіз"}!`), 500);
      } else {
        G.err++; [b, lb].forEach(x => { x.classList.remove("bad"); void x.offsetWidth; x.classList.add("bad"); setTimeout(() => x.classList.remove("bad"), 450); });
        docSay("Бұл шипа сәйкес келмейді. Қайта таңдап көр!", "bad");
      }
    });
  };
  draw();
}

/* 2-ойын. Сленг детективі */
function gDetect() {
  G = { i: 0, step: 1, score: 0 };
  const clean = t => t.replace(/[^\p{L}]/gu, "").toLowerCase();
  const draw = () => {
    const it = D.detect[G.i];
    const toks = it.t.split(" ");
    docSay(G.step === 1 ? "Сөйлемнің ішінде сленг сөз жасырынып тұр. Тауып, үстінен бас!" : "Табылды! Енді оны әдеби сөзбен алмастыр.");
    $("#game-root").innerHTML = gameFrame("detect", `<span>${G.i + 1}/6</span><span>${ic("i-trophy")} ${G.score} ұпай</span>`,
      `<p class="center small">${G.step === 1 ? "1-қадам: сленг сөзді тап" : "2-қадам: әдеби баламасын таңда"}</p>
       <div class="sent" id="sent">${toks.map((t, k) => `<button class="tok ${G.step === 2 && clean(t) === it.w ? "found" : ""}" data-k="${k}" type="button">${esc(t)}</button>`).join("")}</div>
       <div class="choice" id="choice">${G.step === 2 ? shuffle([it.a, ...it.o]).map(o => `<button class="btn" data-o="${esc(o)}" type="button">${esc(o)}</button>`).join("") : ""}</div>
       <div class="gnext" id="gnext"></div>`);
    bindBack();
    if (G.step === 1) $$(".tok").forEach(b => b.onclick = () => {
      if (clean(b.textContent) === it.w) { G.step = 2; draw(); }
      else { b.classList.remove("bad"); void b.offsetWidth; b.classList.add("bad"); docSay("Бұл — әдеби сөз. Сленгті іздеуді жалғастыр!", "bad"); }
    });
    else $$("[data-o]").forEach(b => b.onclick = () => {
      if (b.dataset.o === it.a) {
        $$("[data-o]").forEach(x => x.disabled = true); b.classList.add("ok");
        const tb = $$(".tok").find(x => clean(x.textContent) === it.w);
        const orig = tb.textContent, word = /^\p{Lu}/u.test(orig) ? cap(it.a) : it.a.toLowerCase();
        tb.textContent = word + orig.replace(/^[\p{L}]+/u, ""); tb.className = "tok fixed";
        G.score += 10; S.points += 10; vitamin(1, b);
        $(".gscore").innerHTML = `<span>${G.i + 1}/6</span><span>${ic("i-trophy")} ${G.score} ұпай</span>`;
        docSay("Дұрыс! +10 ұпай. Сөйлем енді әдеби тілде!", "ok");
        const last = G.i === D.detect.length - 1;
        $("#gnext").innerHTML = `<button class="btn btn-sky" id="d-next" type="button">${last ? "Аяқтау" : "Келесі сөйлем"}${ic("i-right")}</button>`;
        $("#d-next").onclick = () => { if (last) finishGame("detect", `Сен барлық сленгті тауып, ${G.score} ұпай жинадың!`); else { G.i++; G.step = 1; draw(); } };
      } else { b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 450); docSay("Бұл баламаның мағынасы басқа. Қайта ойлан!", "bad"); }
    });
  };
  draw();
}

/* 3-ойын. Сөз жұбын тап */
function gMemory() {
  const cards = shuffle(D.memory.flatMap((p, k) => [{ k, t: p[0], sl: 1 }, { k, t: p[1], sl: 0 }]));
  G = { open: [], done: 0, moves: 0, lock: false };
  docSay("Екі карточканы аш: сленг сөз бен оның әдеби баламасын тап. Есіңде сақта!");
  $("#game-root").innerHTML = gameFrame("memory", `<span id="mm">Қадам: 0</span><span id="mp">${ic("i-pill")} 0/6</span>`,
    `<div class="mem">${cards.map((c, i) => `<button class="mcard" data-i="${i}" type="button" aria-label="Карточка"><span class="flip-in"><span class="face front">?</span><span class="face back ${c.sl ? "sl" : ""}">${esc(c.t)}</span></span></button>`).join("")}</div>`);
  bindBack();
  $$(".mcard").forEach(b => b.onclick = () => {
    if (G.lock || b.classList.contains("open")) return;
    b.classList.add("open"); G.open.push(b);
    if (G.open.length < 2) return;
    G.moves++; $("#mm").textContent = "Қадам: " + G.moves;
    const [a, c] = G.open, ca = cards[+a.dataset.i], cc = cards[+c.dataset.i];
    if (ca.k === cc.k && ca.sl !== cc.sl) {
      a.classList.add("matched"); c.classList.add("matched"); G.open = []; G.done++;
      vitamin(1, c); $("#mp").innerHTML = `${ic("i-pill")} ${G.done}/6`;
      docSay(`Жұп табылды: «${D.memory[ca.k][0]} – ${D.memory[ca.k][1].toLowerCase()}»!`, "ok");
      if (G.done === 6) setTimeout(() => finishGame("memory", `Сен 6 жұпты ${G.moves} қадамда таптың! Есте сақтау қабілетің мықты.`), 600);
    } else {
      G.lock = true; docSay("Бұл екеуі жұп емес. Орнын есіңде сақта!", "bad");
      setTimeout(() => { a.classList.remove("open"); c.classList.remove("open"); G.open = []; G.lock = false; }, 950);
    }
  });
}

/* 4-ойын. Сөйлемді құтқар */
function gRescue() {
  G = { i: 0, ok: 0 };
  const slangs = D.words.map(w => w.s.toLowerCase());
  const draw = () => {
    const it = D.rescue[G.i];
    const html = esc(it.t).replace("...", `<span class="blank" id="blank">?</span>`);
    docSay("Сөйлем сленгтен ауырып тұр! Бос орынға әдеби сөзді қойып, оны құтқар.");
    $("#game-root").innerHTML = gameFrame("rescue", `<span>${G.i + 1}/5</span><span>${ic("i-pill")} ${G.ok}</span>`,
      `<div class="sent" style="display:block;text-align:center">${html}</div>
       <div class="choice">${it.o.map(o => `<button class="btn" data-o="${esc(o)}" type="button">${esc(o)}</button>`).join("")}</div><div class="gnext" id="gnext"></div>`);
    bindBack();
    $$("[data-o]").forEach(b => b.onclick = () => {
      const o = b.dataset.o;
      if (o === it.a) {
        $$("[data-o]").forEach(x => x.disabled = true); b.classList.add("ok");
        const bl = $("#blank"); bl.textContent = it.t.startsWith("...") ? cap(o) : o; bl.className = "blank ok";
        G.ok++; vitamin(1, b); docSay("Сөйлем құтқарылды! Міне, дәрумен!", "ok");
        const last = G.i === D.rescue.length - 1;
        $("#gnext").innerHTML = `<button class="btn btn-sky" id="r-next" type="button">${last ? "Аяқтау" : "Келесі сөйлем"}${ic("i-right")}</button>`;
        $("#r-next").onclick = () => { if (last) finishGame("rescue", "Сен 5 сөйлемді сленгтен құтқардың!"); else { G.i++; draw(); } };
      } else {
        b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 450);
        docSay(slangs.includes(o) ? `«${o}» — сленг сөз! Әдеби сөзді таңда.` : "Бұл сөз сөйлемге сәйкес келмейді. Қайта көр!", "bad");
      }
    });
  };
  draw();
}

/* 5-ойын. Бір ой – үш нұсқа */
function gThree() {
  G = { i: 0, found: [] };
  const draw = () => {
    const it = D.three[G.i];
    docSay(`«${it.w}» сөзінің үш әдеби баламасын тап. Үшеуін тапсаң — үш жұлдыз!`);
    $("#game-root").innerHTML = gameFrame("three", `<span>${G.i + 1}/5</span><span>${ic("i-star")} ${S.stars}</span>`,
      `<div class="stars">${[0, 1, 2].map(k => `<svg class="${k < G.found.length ? "on" : ""}"><use href="#i-star"/></svg>`).join("")}</div>
       <p class="big-word">${esc(it.w)}</p><p class="center small" style="margin-bottom:18px">Үш дұрыс баламаны таңда</p>
       <div class="choice">${shuffle([...it.a, ...it.o], rng(G.i + 3)).map(o => `<button class="btn ${G.found.includes(o) ? "ok" : ""}" data-o="${esc(o)}" type="button" ${G.found.includes(o) ? "disabled" : ""}>${esc(o)}</button>`).join("")}</div>
       <div class="gnext" id="gnext"></div>`);
    bindBack();
    $$("[data-o]").forEach(b => b.onclick = () => {
      const o = b.dataset.o;
      if (it.a.includes(o)) {
        G.found.push(o); vitamin(1, b);
        if (G.found.length === 3) {
          S.stars += 3; save(); draw(); $$("[data-o]").forEach(x => x.disabled = true);
          docSay("Үш жұлдыз! Сен бір ойды үш түрлі айта аласың!", "ok");
          const last = G.i === D.three.length - 1;
          $("#gnext").innerHTML = `<button class="btn btn-sky" id="t3-next" type="button">${last ? "Аяқтау" : "Келесі сөз"}${ic("i-right")}</button>`;
          $("#t3-next").onclick = () => { if (last) finishGame("three", "Сен 5 сөздің барлық баламасын тауып, 15 жұлдыз жинадың!"); else { G.i++; G.found = []; draw(); } };
        } else { draw(); docSay(`Дұрыс! Тағы ${3 - G.found.length} балама қалды.`, "ok"); }
      } else { b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 450); docSay(`«${o}» — «${it.w}» сөзінің баламасы емес.`, "bad"); }
    });
  };
  draw();
}

/* =====================================================
   4. ШЕБЕРХАНА
   ===================================================== */
let wodI = dayNum % D.dayWords.length, buildI = 0, buildPick = [], editI = -1, delArm = -1;

function treeSVG(n) {
  const r = rng(42), stage = levelOf(n);
  const gx = 200, gy = 330;
  let g = "";
  if (n < 5) {
    const h = 34 + n * 9;
    g += `<path d="M${gx} ${gy} Q${gx - 6} ${gy - h / 2} ${gx} ${gy - h}" stroke="#2f8a4f" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    g += `<path d="M${gx} ${gy - h} q-30 -6 -38 -28 q26 0 38 28z" fill="#5fdc95" stroke="#1f2f46" stroke-width="3.5"/>`;
    g += `<path d="M${gx} ${gy - h} q30 -10 40 -32 q-28 2 -40 32z" fill="#2fbf71" stroke="#1f2f46" stroke-width="3.5"/>`;
    for (let k = 0; k < n; k++) { const y = gy - 14 - k * 9, s = k % 2 ? 1 : -1; g += `<ellipse cx="${gx + s * 12}" cy="${y}" rx="11" ry="6" transform="rotate(${s * -25} ${gx + s * 12} ${y})" fill="#7fe0a5" stroke="#1f2f46" stroke-width="2.5"/>`; }
  } else {
    const h = Math.min(70 + n * 3.6, 180), w = Math.min(10 + n * .9, 36), R = Math.min(48 + n * 2.6, 128);
    const cy = gy - h - R * .35;
    g += `<path d="M${gx - w} ${gy} Q${gx - w * .4} ${gy - h * .5} ${gx - w * .35} ${gy - h} L${gx + w * .35} ${gy - h} Q${gx + w * .4} ${gy - h * .5} ${gx + w} ${gy}Z" fill="#a8744c" stroke="#1f2f46" stroke-width="4" stroke-linejoin="round"/>`;
    g += `<path d="M${gx} ${gy - h * .55} L${gx - R * .45} ${gy - h - R * .1} M${gx} ${gy - h * .7} L${gx + R * .5} ${gy - h - R * .05}" stroke="#a8744c" stroke-width="${w * .45}" stroke-linecap="round"/>`;
    const blobs = [[-.55, .15, .55], [.55, .1, .55], [0, -.35, .62], [-.3, -.1, .55], [.3, -.15, .55], [0, .15, .6]];
    blobs.forEach(([dx, dy, s], k) => { g += `<circle cx="${gx + dx * R}" cy="${cy + dy * R}" r="${s * R}" fill="${["#2fbf71", "#27a862", "#5fdc95", "#45cc80", "#3cc47a", "#52d58b"][k]}" stroke="#1f2f46" stroke-width="3.5"/>`; });
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * .78, x = gx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .8, rot = Math.round(r() * 180);
      g += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="9" ry="5" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#a6f0c4" stroke="#1b8a50" stroke-width="2"/>`;
    }
    if (n >= 20) for (let k = 0; k < Math.min(n - 19, 10); k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * .7, x = gx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .8;
      g += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${[0, 72, 144, 216, 288].map(t => `<circle cx="0" cy="-6" r="5" fill="#fff" stroke="#e0476f" stroke-width="1.5" transform="rotate(${t})"/>`).join("")}<circle r="4" fill="#ffd23f"/></g>`;
    }
    if (n >= 30) for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + .3, d = R * (.35 + (k % 3) * .18), x = gx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .8;
      g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="#ff5a5f" stroke="#1f2f46" stroke-width="3"/><path d="M${x.toFixed(1)} ${(y - 11).toFixed(1)} q3 -7 8 -8" stroke="#1f2f46" stroke-width="2.5" fill="none"/>`;
    }
  }
  return `<svg viewBox="0 0 400 360" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Сөз ағашы: ${stage.tree}, ${n} сөз">
    <circle cx="340" cy="60" r="28" fill="#ffd23f" stroke="#f2a900" stroke-width="4"/>
    <g fill="#fff"><circle cx="70" cy="62" r="16"/><circle cx="92" cy="54" r="22"/><circle cx="114" cy="64" r="15"/><rect x="58" y="62" width="64" height="18" rx="9"/></g>
    <path d="M0 326 Q100 300 200 316 T400 312 V360 H0Z" fill="#7fe0a5"/><path d="M0 344 Q120 326 220 338 T400 336 V360 H0Z" fill="#2fbf71"/>
    <ellipse cx="200" cy="332" rx="${n < 5 ? 34 : 70}" ry="8" fill="#1f2f46" opacity=".12"/>
    <g class="tg">${g}</g></svg>`;
}

function renderWorkshop() {
  const n = S.learned.length, lv = levelOf(n);
  $("#sh-level").textContent = lv.title; $("#sh-bar").style.width = (n / 30 * 100) + "%";
  $("#tree-box").innerHTML = treeSVG(n);
  $("#tree-stage").textContent = `${lv.tree} · ${n} сөз`;
  $("#tree-steps").innerHTML = D.levels.map(l => `<div class="${n >= l.min ? "on" : ""}">${l.tree}<small>${l.min === l.max ? l.min : l.min + "–" + l.max}</small></div>`).join("");

  const best = S.last ? S.last.pct + "%" : "—";
  const stats = [["Үйренген сөздер", `${n}/30`], ["Жиналған дәрумендер", S.vitamins], ["Тест нәтижесі", best], ["Аяқталған ойындар", `${gamesDone()}/5`], ["Құрастырған сөйлемдер", sentCount()], ["Алған марапаттар", S.badges.length]];
  $("#stats").innerHTML = stats.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${esc(v)}</b></div>`).join("") + `<div class="stat wide"><span>Қазіргі дәрежесі</span><b>${lv.title}</b></div>`;
  const allB = [...D.games.map(g => g.badge), "Әдеби тіл челленджі", ...D.awards.map(a => a.title).reverse()];
  const uniq = [...new Set(allB)];
  $("#badges").innerHTML = uniq.map(b => `<span class="badge ${S.badges.includes(b) ? "" : "off"}">${ic(S.badges.includes(b) ? "i-trophy" : "i-lock")}${esc(b)}</span>`).join("");

  renderWod(); renderChallenge(); renderBuilder(); renderDict(); renderCert();
}

function renderWod() {
  const [p, m] = D.dayWords[wodI];
  $("#wod-day").textContent = `${wodI + 1}-күн`;
  const mine = S.sentences.filter(s => s.p === p);
  $("#wod").innerHTML = `<div class="wod-nav"><button class="ibtn" id="wod-prev" type="button" aria-label="Алдыңғы">${ic("i-left")}</button><div class="grow"><p class="wod-phrase">${esc(p)}</p></div><button class="ibtn" id="wod-next" type="button" aria-label="Келесі">${ic("i-right")}</button></div>
    <p class="wod-mean">Мағынасы: ${esc(m)}</p>
    <label class="wod-label" for="wod-text">Осы сөзбен сөйлем құра</label>
    <textarea id="wod-text" maxlength="200" placeholder="Мысалы: ${esc(p)}…"></textarea>
    <div class="btn-row"><button class="btn btn-green" id="wod-save" type="button">${ic("i-check")}Сөйлемді сақтау</button><button class="btn btn-sky" id="wod-say" type="button">${ic("i-speaker")}Тыңдау</button></div>
    ${mine.length ? `<ul class="mysent">${mine.map(s => `<li>${esc(s.t)}</li>`).join("")}</ul>` : ""}`;
  $("#wod-prev").onclick = () => { wodI = (wodI + 9) % 10; renderWod(); };
  $("#wod-next").onclick = () => { wodI = (wodI + 1) % 10; renderWod(); };
  $("#wod-say").onclick = () => speak(p + ". " + m);
  $("#wod-save").onclick = e => {
    const t = $("#wod-text").value.trim();
    if (t.split(/\s+/).length < 2) { toast("Кемінде екі сөзден тұратын сөйлем жаз"); return; }
    S.sentences.push({ p, t }); save(); vitamin(1, e.currentTarget); toast("Тамаша сөйлем! Ол сенің жетістіктеріңе қосылды."); renderWorkshop();
  };
}

function renderChallenge() {
  const done = S.challenge.filter(Boolean).length;
  $("#ch-count").textContent = `${done}/7`;
  $("#challenge").innerHTML = D.challenge.map((t, k) => `<li class="${S.challenge[k] ? "done" : ""}"><span class="d">${S.challenge[k] ? ic("i-check") : `${k + 1}<small>күн</small>`}</span><p>${esc(t)}</p>
    <button class="btn btn-sm ${S.challenge[k] ? "" : "btn-sun"}" data-ch="${k}" type="button">${S.challenge[k] ? "Болдырмау" : "Орындадым"}</button></li>`).join("");
  $$("[data-ch]").forEach(b => b.onclick = () => {
    const k = +b.dataset.ch; S.challenge[k] = !S.challenge[k];
    if (S.challenge[k]) { vitamin(1, b); if (S.challenge.every(Boolean) && addBadge("Әдеби тіл челленджі")) toast("Жеті күндік челлендж аяқталды! Жаңа марапат!"); }
    save(); renderWorkshop();
  });
}

function renderBuilder() {
  const target = D.build[buildI], toks = target.split(" ");
  const pool = shuffle(toks.map((t, k) => k), rng(buildI * 31 + 5));
  $("#build-n").textContent = `${buildI + 1}/${D.build.length}`;
  $("#builder").innerHTML = `<p class="small" style="margin-bottom:12px">Сөздерді дұрыс ретпен басып, әдеби тілдегі сөйлемді құрастыр.</p>
    <div class="bline" id="bline">${buildPick.map(k => `<button class="wchip" data-b="${k}" type="button">${esc(toks[k])}</button>`).join("")}</div>
    <div class="bpool">${pool.filter(k => !buildPick.includes(k)).map(k => `<button class="wchip" data-p="${k}" type="button">${esc(toks[k])}</button>`).join("")}</div>
    <div class="btn-row"><button class="btn btn-green" id="b-check" type="button" ${buildPick.length === toks.length ? "" : "disabled"}>${ic("i-check")}Тексеру</button><button class="btn" id="b-reset" type="button">${ic("i-refresh")}Қайта бастау</button><button class="btn btn-sky" id="b-skip" type="button">Келесі${ic("i-right")}</button></div>`;
  $$("[data-p]").forEach(b => b.onclick = () => { buildPick.push(+b.dataset.p); renderBuilder(); });
  $$("[data-b]").forEach(b => b.onclick = () => { buildPick = buildPick.filter(k => k !== +b.dataset.b); renderBuilder(); });
  $("#b-reset").onclick = () => { buildPick = []; renderBuilder(); };
  $("#b-skip").onclick = () => { buildI = (buildI + 1) % D.build.length; buildPick = []; renderBuilder(); };
  $("#b-check").onclick = e => {
    const got = buildPick.map(k => toks[k]).join(" ");
    const line = $("#bline");
    if (got === target) {
      line.classList.add("ok"); S.built++; save(); vitamin(1, e.currentTarget); toast("Дұрыс! Сөйлем әдеби тілде құрастырылды.");
      setTimeout(() => { buildI = (buildI + 1) % D.build.length; buildPick = []; renderWorkshop(); }, 900);
    } else { line.classList.remove("bad"); void line.offsetWidth; line.classList.add("bad"); toast("Сөздердің ретін тағы бір тексер"); }
  };
}

function renderDict() {
  $("#dict-n").textContent = S.dict.length + " сөз";
  $("#dict-body").innerHTML = S.dict.length ? S.dict.map((d, k) => `<tr><td data-l="Жаңа сөз">${esc(d.w)}</td><td data-l="Әдеби баламасы">${esc(d.b)}</td><td data-l="Менің сөйлемім">${esc(d.s || "—")}</td>
    <td data-l=""><div class="acts"><button class="ibtn" data-dsay="${k}" type="button" aria-label="Оқу">${ic("i-speaker")}</button><button class="ibtn" data-dedit="${k}" type="button" aria-label="Өзгерту">${ic("i-pen")}</button><button class="ibtn ${delArm === k ? "warn" : ""}" data-ddel="${k}" type="button" aria-label="${delArm === k ? "Өшіруді растау" : "Өшіру"}">${ic(delArm === k ? "i-check" : "i-trash")}</button></div></td></tr>`).join("")
    : `<tr><td colspan="4" class="small" style="text-align:center;padding:20px">Сөздігің бос. Жоғарыдағы формадан алғашқы сөзіңді қос!</td></tr>`;
  $$("[data-dsay]").forEach(b => b.onclick = () => { const d = S.dict[+b.dataset.dsay]; speak(`${d.w}. ${d.b}. ${d.s || ""}`); });
  $$("[data-dedit]").forEach(b => b.onclick = () => {
    editI = +b.dataset.dedit; const d = S.dict[editI];
    $("#d-w").value = d.w; $("#d-b").value = d.b; $("#d-s").value = d.s || "";
    $("#d-submit span").textContent = "Өзгерісті сақтау"; $("#d-w").focus();
  });
  $$("[data-ddel]").forEach(b => b.onclick = () => {
    const k = +b.dataset.ddel;
    if (delArm === k) { const d = S.dict.splice(k, 1)[0]; if (d.from !== undefined) S.saved = S.saved.filter(x => x !== d.from); delArm = -1; save(); toast("Сөз өшірілді"); }
    else { delArm = k; toast("Өшіру үшін тағы бір рет бас"); setTimeout(() => { if (delArm === k) { delArm = -1; renderDict(); } }, 3500); }
    renderDict();
  });
}
$("#dict-form").addEventListener("submit", e => {
  e.preventDefault();
  const w = $("#d-w").value.trim(), b = $("#d-b").value.trim(), s = $("#d-s").value.trim();
  if (!w || !b) return;
  if (editI >= 0) { Object.assign(S.dict[editI], { w, b, s }); editI = -1; toast("Өзгеріс сақталды"); }
  else { S.dict.push({ w, b, s }); toast(`«${w}» сөздігіңе қосылды`); if (s) S.sentences.push({ p: w, t: s }); }
  $("#dict-form").reset(); $("#d-submit span").textContent = "Қосу"; save(); renderWorkshop();
});

const ORN = `<svg class="orn" viewBox="0 0 90 90"><path d="M8 82V30a22 22 0 0 1 22-22h52M20 82V36a16 16 0 0 1 16-16h46M36 48a12 12 0 1 1 12 12M30 30c10 0 18 8 18 18"/></svg>`;
function certReqs() {
  return [
    ["30 сөзді үйрен", `${S.learned.length}/30 сөз`, S.learned.length >= 30],
    ["Тестті тапсыр", S.last ? `Нәтиже: ${S.last.pct}%` : "Әлі тапсырылмаған", !!S.last],
    ["5 ойынды аяқта", `${gamesDone()}/5 ойын`, gamesDone() === 5],
    ["7 күндік челленджді орында", `${S.challenge.filter(Boolean).length}/7 күн`, S.challenge.every(Boolean)]
  ];
}
function renderCert() {
  const reqs = certReqs(), left = reqs.filter(r => !r[2]).length;
  $("#cert-req").innerHTML = reqs.map(([t, s, ok]) => `<li class="${ok ? "ok" : ""}"><span class="mk">${ok ? ic("i-check") : ""}</span><div>${t}<small>${s}</small></div></li>`).join("") +
    (left ? "" : `<li style="background:transparent;border:0;padding:0"><button class="btn btn-sky" id="cert-print" type="button">${ic("i-print")}Сертификатты басып шығару</button></li>`);
  const name = S.nick || "Жас зергер";
  const date = fmtDate(new Date().toISOString());
  $("#cert-wrap").className = "cert-wrap" + (left ? " locked" : "");
  $("#cert-wrap").innerHTML = `<div class="cert">${ORN.replace("orn", "orn o1")}${ORN.replace("orn", "orn o2")}${ORN.replace("orn", "orn o3")}${ORN.replace("orn", "orn o4")}
    <h3>Сертификат</h3><p class="ct">«Сөз зергері»</p><p>Осы сертификат</p><span class="cn">${esc(name)}</span>
    <p>«Сленгтен әдеби сөзге» платформасының барлық негізгі тапсырмаларын сәтті орындағаны үшін берілді. Ол сөзді таниды, мағынасын түсінеді және әдеби тілде сөйлейді!</p>
    <div class="cfoot"><span>${esc(date)}</span><svg class="seal"><use href="#doctor"/></svg><span>Сөз дәрігері</span></div></div>
    ${left ? `<div class="cert-lock">${ic("i-lock")}<span>Сертификатқа дейін тағы ${left} тапсырма қалды</span></div>` : ""}`;
  const pb = $("#cert-print");
  if (pb) pb.onclick = () => { document.body.classList.add("printing"); try { window.print(); } catch (e) { /* басып шығару қолжетімсіз */ } setTimeout(() => document.body.classList.remove("printing"), 500); };
}

/* =====================================================
   ЗЕРТТЕУ
   ===================================================== */
function renderResearch() {
  $("#res-chart").innerHTML = chartRows(D.research, "before", "after", "Тәжірибеге дейін", "Тәжірибеден кейін");
  const t = S.tests, names = { tanu: "Сленгті тану", balama: "Әдеби баламасын білу", qoldanu: "Сөйлемде қолдану" };
  if (t.length >= 2) {
    const a = t[0], b = t[t.length - 1];
    const rows = Object.keys(names).map(k => ({ k: names[k], before: a.cats[k], after: b.cats[k] }));
    $("#my-chart").innerHTML = `<p class="small" style="margin-bottom:12px">Бастапқы тест: ${esc(fmtDate(a.date))} · ${a.pct}%. Қорытынды тест: ${esc(fmtDate(b.date))} · ${b.pct}%.</p>` +
      chartRows(rows, "before", "after", "Бастапқы тест", "Қорытынды тест", "c-mine");
  } else if (t.length === 1) {
    const a = t[0];
    $("#my-chart").innerHTML = `<p class="small" style="margin-bottom:12px">Бастапқы нәтиже сақталды (${esc(fmtDate(a.date))}). Ойындар мен тапсырмалардан кейін тестті қайта тапсырып, нәтижені сақта — салыстыру диаграммасы осында пайда болады.</p>` +
      Object.keys(names).map(k => `<div class="crow"><div class="crow-h"><b>${names[k]}</b></div><div class="cbar"><div class="tr"><i class="c-before" style="width:${a.cats[k]}%"></i></div><span class="v">${a.cats[k]}%</span></div></div>`).join("") +
      `<div class="btn-row"><a class="btn btn-sun" href="#test">${ic("i-quiz")}Қорытынды тест тапсыру</a></div>`;
  } else {
    $("#my-chart").innerHTML = `<p class="empty" style="padding:24px">Әзірге сақталған тест жоқ. Тест тапсырып, «Нәтижемді сақтау» батырмасын бас — бұл бастапқы нәтиже болады.</p><div class="btn-row"><a class="btn btn-sun" href="#test">${ic("i-quiz")}Бастапқы тест тапсыру</a></div>`;
  }
}

/* =====================================================
   ПРОФИЛЬ (тек бүркеншік ат)
   ===================================================== */
const COLORS = ["#2fbf71", "#2fa9f5", "#ffb703", "#ff7fa0", "#8c6cf0", "#ff8a3d"];
let resetArm = false;
function profile(first) {
  let col = S.color; resetArm = false;
  openModal(`<h2>${first ? "Сөз әлеміне қош келдің!" : "Менің профилім"}</h2>
    <p class="small">${first ? "Өзіңе бүркеншік ат ойлап тап. Ол сертификатта жазылады." : "Бүркеншік атыңды немесе түсіңді өзгерте аласың."}</p>
    <form id="pf" autocomplete="off">
      <div class="field"><label for="pf-nick">Бүркеншік атың</label><input id="pf-nick" maxlength="20" value="${esc(S.nick)}" placeholder="Мысалы: Жұлдызша"></div>
      <div class="field"><label>Түсіңді таңда</label><div class="colors">${COLORS.map(c => `<button type="button" data-c="${c}" class="${c === col ? "on" : ""}" style="background:${c}" aria-label="Түс"></button>`).join("")}</div></div>
      <p class="privacy">Толық аты-жөніңді, телефон нөміріңді немесе мекенжайыңды жазба. Барлық нәтиже тек осы құрылғыда сақталады.</p>
      <div class="btn-row"><button class="btn btn-green" type="submit">${ic("i-check")}${first ? "Бастау" : "Сақтау"}</button>${first ? `<button class="btn" type="button" id="pf-skip">Кейінірек</button>` : ""}</div>
    </form>
    ${first ? "" : `<hr style="border:0;border-top:2px dashed var(--line);margin:22px 0 14px">
    <p class="small"><b>Ұстаздар мен көрермендерге:</b> платформаның толтырылған күйін көрсету үшін демо деректерді жүктеуге болады.</p>
    <div class="btn-row"><button class="btn btn-sm btn-sun" id="pf-demo" type="button">Демо деректер</button><button class="btn btn-sm" id="pf-reset" type="button">${ic("i-trash")}Прогресті тазалау</button></div>`}`);
  $$(".colors button").forEach(b => b.onclick = () => { col = b.dataset.c; $$(".colors button").forEach(x => x.classList.toggle("on", x === b)); });
  $("#pf").onsubmit = e => { e.preventDefault(); S.nick = $("#pf-nick").value.trim().slice(0, 20); S.color = col; S.welcomed = true; save(); updateHeader(); closeModal(); route(); toast(S.nick ? `Сәлем, ${S.nick}! Кел, бірге үйренейік!` : "Сақталды"); };
  const sk = $("#pf-skip"); if (sk) sk.onclick = () => { S.welcomed = true; save(); closeModal(); };
  const dm = $("#pf-demo"); if (dm) dm.onclick = () => {
    const keep = { nick: S.nick, color: S.color };
    S = Object.assign(fresh(), keep, {
      welcomed: true, learned: Array.from({ length: 18 }, (_, i) => i), saved: [3, 13], vitamins: 25, points: 60, stars: 9,
      games: { match: true, detect: true, memory: true, rescue: true },
      badges: ["Ең мықты сөз дәрігері", "Сленг детективі", "Сөз шебері"],
      tests: [
        { date: new Date(Date.now() - 12 * 864e5).toISOString(), score: 10, total: 20, pct: 50, cats: { tanu: 75, balama: 45, qoldanu: 40 } },
        { date: new Date().toISOString(), score: 17, total: 20, pct: 85, cats: { tanu: 100, balama: 82, qoldanu: 80 } }
      ],
      challenge: [true, true, true, true, false, false, false],
      sentences: [{ p: "Айдан анық", t: "Оның ертең келетіні айдан анық." }, { p: "Бой жазу", t: "Сабақтан кейін саябақта бой жаздық." }], built: 10
    });
    S.last = S.tests[1]; save(); updateHeader(); closeModal(); route(); toast("Демо деректер жүктелді");
  };
  const rs = $("#pf-reset"); if (rs) rs.onclick = () => {
    if (!resetArm) { resetArm = true; rs.classList.add("btn-pink"); rs.innerHTML = `${ic("i-trash")}Растау: бәрін өшіру`; return; }
    S = Object.assign(fresh(), { welcomed: true, nick: S.nick, color: S.color }); save(); updateHeader(); closeModal(); route(); toast("Прогресс тазаланды");
  };
}
$("#btn-profile").onclick = () => profile(false);

/* ---------- іске қосу ---------- */
updateHeader();
route();
if (!S.welcomed) setTimeout(() => profile(true), 600);
try { if ("speechSynthesis" in window) speechSynthesis.getVoices(); } catch (e) { /* */ }
}

'use strict';

/* ========== Données & stockage ========== */
const STORE_KEY = 'budget-famille-v1';

const DEFAULT_CATEGORIES = [
  { id: 'alim', name: 'Courses', icon: '🛒', color: '#0f766e', type: 'expense' },
  { id: 'loisirs', name: 'Loisirs', icon: '🎉', color: '#d97706', type: 'expense' },
  { id: 'babysitter', name: 'Baby-sitter', icon: '👶', color: '#db2777', type: 'expense' },
  { id: 'carburant', name: 'Carburant', icon: '⛽', color: '#7c3aed', type: 'expense' },
  { id: 'logement', name: 'Logement', icon: '🏠', color: '#2563eb', type: 'expense' },
  { id: 'alimentation', name: 'Alimentation', icon: '🍴', color: '#ea580c', type: 'expense', subs: [
    { id: 'fastfood', name: 'Fast food', icon: '🍔' },
    { id: 'sucre', name: 'Plaisirs sucrés', icon: '🍩' },
    { id: 'resto', name: 'Resto', icon: '🍽️' },
  ] },
  { id: 'virement', name: 'Virement', icon: '🔄', color: '#0284c7', type: 'both', subs: [
    { id: 'perso', name: 'Perso', icon: '👤' },
    { id: 'remboursement', name: 'Remboursement', icon: '↩️' },
  ] },
  { id: 'abonnements', name: 'Abonnements', icon: '📺', color: '#e11d48', type: 'expense' },
  { id: 'factures', name: 'Factures', icon: '💡', color: '#0891b2', type: 'expense' },
  { id: 'transport', name: 'Transport', icon: '🚗', color: '#4f46e5', type: 'expense', subs: [
    { id: 'entretien', name: 'Entretien', icon: '🔧' },
  ] },
  { id: 'assurances', name: 'Assurances', icon: '🛡️', color: '#9333ea', type: 'expense' },
  { id: 'sante', name: 'Santé', icon: '💊', color: '#dc2626', type: 'expense' },
  { id: 'dons', name: 'Dons', icon: '🤝', color: '#65a30d', type: 'expense' },
  { id: 'autre', name: 'Autre', icon: '📦', color: '#64748b', type: 'expense' },
  { id: 'salaire', name: 'Salaire', icon: '💼', color: '#15803d', type: 'income' },
  { id: 'autre-rev', name: 'Autre revenu', icon: '💶', color: '#059669', type: 'income' },
];

const PALETTE = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#d97706', '#0891b2', '#65a30d', '#dc2626', '#4f46e5', '#64748b'];

function freshState() {
  return { v: 7, currency: 'EUR', categories: structuredClone(DEFAULT_CATEGORIES), tx: [], budgets: {}, goals: [], paydays: [] };
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return freshState();
    return validate(JSON.parse(raw));
  } catch (e) {
    console.warn('Lecture impossible, état neuf', e);
    return freshState();
  }
}

function validate(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.tx) || !Array.isArray(s.categories)) {
    throw new Error('Format de données invalide');
  }
  // Migration v1 → v2 : « Alimentation » devient « Courses », ajout Baby-sitter et Carburant
  if ((s.v || 1) < 2) {
    const alim = s.categories.find(c => c.id === 'alim');
    if (alim && alim.name === 'Alimentation') alim.name = 'Courses';
    for (const id of ['babysitter', 'carburant']) {
      if (!s.categories.some(c => c.id === id)) {
        s.categories.push(structuredClone(DEFAULT_CATEGORIES.find(c => c.id === id)));
      }
    }
  }
  // Migration v2 → v3 : ajout Abonnements
  if ((s.v || 1) < 3 && !s.categories.some(c => c.id === 'abonnements')) {
    s.categories.push(structuredClone(DEFAULT_CATEGORIES.find(c => c.id === 'abonnements')));
  }
  // Migration v3 → v4 : ajout Alimentation (Fast food, Plaisirs sucrés, Resto)
  if ((s.v || 1) < 4 && !s.categories.some(c => c.id === 'alimentation')) {
    s.categories.push(structuredClone(DEFAULT_CATEGORIES.find(c => c.id === 'alimentation')));
  }
  // Migration v4 → v5 : sous-catégories Assurances et Entretien dans Transport
  if ((s.v || 1) < 5) {
    const def = DEFAULT_CATEGORIES.find(c => c.id === 'transport');
    const tr = s.categories.find(c => c.id === 'transport');
    if (!tr) s.categories.push(structuredClone(def));
    else {
      tr.subs = Array.isArray(tr.subs) ? tr.subs : [];
      for (const d of def.subs) {
        if (!tr.subs.some(x => x.id === d.id || x.name.toLowerCase() === d.name.toLowerCase())) tr.subs.push({ ...d });
      }
    }
  }
  // Migration v5 → v6 : catégorie Virement (dépense et rentrée) avec Perso et Remboursement
  if ((s.v || 1) < 6 && !s.categories.some(c => c.id === 'virement')) {
    s.categories.push(structuredClone(DEFAULT_CATEGORIES.find(c => c.id === 'virement')));
  }
  // Migration v6 → v7 : Assurances devient une catégorie principale (elle était sous Transport)
  if ((s.v || 1) < 7) {
    if (!s.categories.some(c => c.id === 'assurances')) {
      s.categories.push(structuredClone(DEFAULT_CATEGORIES.find(c => c.id === 'assurances')));
    }
    const tr = s.categories.find(c => c.id === 'transport');
    const old = tr?.subs?.find(x => x.id === 'assurances' || x.name.toLowerCase() === 'assurances');
    if (old) {
      tr.subs = tr.subs.filter(x => x !== old);
      for (const t of s.tx) if (t.cat === 'transport' && t.sub === old.id) { t.cat = 'assurances'; delete t.sub; }
    }
  }
  return {
    v: 7,
    currency: typeof s.currency === 'string' ? s.currency : 'EUR',
    categories: s.categories,
    tx: s.tx.filter(t => t && Number.isFinite(t.amount) && /^\d{4}-\d{2}-\d{2}$/.test(t.date)),
    budgets: s.budgets && typeof s.budgets === 'object' ? s.budgets : {},
    goals: Array.isArray(s.goals) ? s.goals : [],
    paydays: cleanPaydays(s.paydays),
  };
}

// Jours de paie : dates AAAA-MM-JJ valides, triées, sans doublon
function cleanPaydays(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + 'T12:00:00'))))].sort();
}

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { toast('⚠️ Enregistrement impossible sur cet appareil'); }
}

let state = load();

/* ========== Utilitaires ========== */
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayIso = () => isoDate(new Date());
const monthKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate(); // m: 0-11

function fmt(cents, sign = false) {
  const v = cents / 100;
  const s = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: state.currency }).format(Math.abs(v));
  if (!sign) return (v < 0 ? '−' : '') + s;
  return (v < 0 ? '− ' : '+ ') + s;
}

function parseAmount(str) {
  const n = Number(String(str).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}
const centsToInput = c => (c / 100).toFixed(2).replace('.', ',');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const subOf = (cat, sub) => (sub && catById(cat).subs?.find(x => x.id === sub)) || null;
// Catégorie utilisable pour ce type d'opération (« both » = dépense et rentrée)
const forType = (c, t) => c.type === t || c.type === 'both';
const TYPE_LABEL = { expense: 'Dépense', income: 'Revenu', both: 'Dépense et rentrée' };
const catById = id => state.categories.find(c => c.id === id) || { id, name: 'Sans catégorie', icon: '❔', color: '#94a3b8', type: 'expense' };

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ========== Opérations récurrentes ========== */
// Une série = opérations partageant le même `rid`. Seule la dernière occurrence porte recurring=true
// et les règles : freq ('monthly' | 'yearly'), rday (jour voulu), rend (date de fin, facultative),
// inst {i, n} (échéance i sur n d'un paiement en plusieurs fois), ramt (montant des échéances suivantes).
// Les occurrences sont créées au fil du temps, jusqu'à aujourd'hui.
function nextOccurrence(t) {
  if (t.inst && t.inst.i >= t.inst.n) return null;
  const [y, m] = t.date.split('-').map(Number); // m : 1-12
  let ny, nm; // nm : 0-11
  if (t.freq === 'yearly') { ny = y + 1; nm = m - 1; }
  else { ny = m === 12 ? y + 1 : y; nm = m === 12 ? 0 : m; }
  const day = Math.min(t.rday || Number(t.date.slice(8)), daysIn(ny, nm));
  const date = `${ny}-${pad(nm + 1)}-${pad(day)}`;
  if (t.rend && date > t.rend) return null;
  return {
    date,
    amount: t.inst && t.ramt ? t.ramt : t.amount,
    inst: t.inst ? { i: t.inst.i + 1, n: t.inst.n } : undefined,
  };
}

function applyRecurring() {
  const today = todayIso();
  let added = 0;
  for (const t of [...state.tx]) {
    if (!t.recurring) continue;
    let cur = t;
    for (let guard = 0; guard < 240; guard++) {
      const next = nextOccurrence(cur);
      if (!next) { cur.recurring = false; break; } // série terminée
      if (next.date > today) break;
      const copy = { ...cur, ...next, id: uid() };
      cur.recurring = false;
      state.tx.push(copy);
      cur = copy;
      added++;
    }
  }
  if (added) save();
  return added;
}

// Occurrences futures d'une série dans la période `per`, postérieures à `after`
function upcomingIn(t, per, after) {
  const out = [];
  let cur = t;
  for (let g = 0; g < 240; g++) {
    const n = nextOccurrence(cur);
    if (!n || n.date >= per.end) break;
    if (n.date >= per.start && n.date > after) out.push(n);
    cur = { ...cur, ...n };
  }
  return out;
}

/* ========== Périodes de paie ========== */
// Une période va du jour de paie (inclus) à la veille de la paie suivante : { start, end (exclu) }.
// Sans jours de paie : mois calendaires. Avant la première ou après la dernière paie connue,
// les périodes sont estimées d'un mois (estimated = true).
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDate(d); };
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(y, m - 1 + n, 1);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(Math.min(d, daysIn(t.getFullYear(), t.getMonth())))}`;
}
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);

function periodFor(iso) {
  const pd = state.paydays || [];
  if (!pd.length) {
    const start = iso.slice(0, 8) + '01';
    return { start, end: addMonths(start, 1), pay: false };
  }
  if (iso < pd[0]) { // avant la première paie connue
    let k = 1;
    while (addMonths(pd[0], -k) > iso && k < 600) k++;
    return { start: addMonths(pd[0], -k), end: addMonths(pd[0], -(k - 1)), pay: true, estimated: true };
  }
  let i = 0;
  while (i + 1 < pd.length && pd[i + 1] <= iso) i++;
  if (i + 1 < pd.length) return { start: pd[i], end: pd[i + 1], pay: true };
  // après la dernière paie connue : prochaine paie inconnue
  let k = 0;
  while (addMonths(pd[i], k + 1) <= iso && k < 600) k++;
  return { start: addMonths(pd[i], k), end: addMonths(pd[i], k + 1), pay: true, estimated: true, unknownNext: true };
}

const FREQ_LABEL = { monthly: 'chaque mois', yearly: 'chaque année' };

// Petit libellé de série affiché dans les listes
function seriesTag(t) {
  if (t.inst) return ` <span class="tag">${t.inst.i}/${t.inst.n}</span>`;
  if (t.rid) return ` <span class="tag">↻ ${t.freq === 'yearly' ? 'annuel' : 'mensuel'}</span>`;
  return '';
}

/* ========== Navigation ========== */
let view = periodFor(todayIso());
let txFilter = 'all';
let currentView = 'home';

function setView(v) {
  currentView = v;
  document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === 'view-' + v));
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $('#fab').style.display = v === 'tx' ? '' : 'none';
  window.scrollTo(0, 0);
  render();
}

document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
$('#prevMonth').addEventListener('click', () => { view = periodFor(addDays(view.start, -1)); render(); });
$('#nextMonth').addEventListener('click', () => { view = periodFor(view.end); render(); });

/* ========== Rendu ========== */
// Opérations de la période affichée
function monthTx() {
  return state.tx.filter(t => t.date >= view.start && t.date < view.end);
}

const sortTx = arr => arr.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0));

function txItem(t) {
  const c = catById(t.cat), sc = subOf(t.cat, t.sub);
  const amt = t.type === 'expense' ? -t.amount : t.amount;
  const d = new Date(t.date + 'T12:00:00');
  return `<li data-id="${esc(t.id)}">
    <div class="tx-ico" style="background:${esc(c.color)}22">${esc(sc ? sc.icon : c.icon)}</div>
    <div class="tx-main"><div class="t">${esc(t.note || (sc ? sc.name : c.name))}${seriesTag(t)}</div>
      <div class="s">${esc(c.name)}${sc ? ' › ' + esc(sc.name) : ''} · ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</div></div>
    <div class="tx-amt ${amt < 0 ? 'neg' : 'pos'}">${fmt(amt, true)}</div>
  </li>`;
}

function renderHome() {
  const txs = monthTx();
  const inc = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const total = state.tx.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
  const remaining = inc - exp;
  $('#monthIncome').textContent = fmt(inc);
  $('#monthExpense').textContent = fmt(exp);
  $('#monthBalance').textContent = fmt(remaining);
  $('#monthBalance').className = 'big ' + (remaining < 0 ? 'neg' : '');
  $('#totalBalance').textContent = fmt(total);

  // Budgets : dépensé vs alloué
  const spent = spentByCat(txs);
  const budgeted = state.categories.filter(c => forType(c, 'expense') && state.budgets[c.id]);
  const budgetLeft = budgeted.reduce((s, c) => s + Math.max(0, state.budgets[c.id] - (spent[c.id] || 0)), 0);

  // Opérations récurrentes prévues plus tard dans la période affichée
  const today = todayIso();
  let upInc = 0, upExp = 0;
  for (const t of state.tx) {
    if (!t.recurring) continue;
    for (const n of upcomingIn(t, view, today)) t.type === 'income' ? (upInc += n.amount) : (upExp += n.amount);
  }
  const theo = remaining - budgetLeft + upInc - upExp;
  $('#theoBalance').textContent = fmt(theo);
  $('#theoBalance').className = 'big ' + (theo < 0 ? 'neg' : 'pos');
  let calc = `<li><span>Solde restant</span><span>${fmt(remaining)}</span></li>`;
  calc += `<li><span>Budgets non encore dépensés</span><span>${fmt(-budgetLeft)}</span></li>`;
  if (upInc) calc += `<li><span>Rentrées prévues à venir</span><span>${fmt(upInc, true)}</span></li>`;
  if (upExp) calc += `<li><span>Prélèvements et échéances à venir</span><span>${fmt(-upExp, true)}</span></li>`;
  calc += `<li class="sum"><span>${view.pay ? 'Veille de la paie' : 'Fin de mois'}</span><span>${fmt(theo)}</span></li>`;
  $('#theoCalc').innerHTML = calc;

  // Libellés et compte à rebours selon le mode (paie ou mois calendaire)
  $('#balLabel').textContent = view.pay ? 'Solde restant depuis la paie' : 'Solde restant ce mois';
  $('#theoLabel').textContent = view.pay ? 'Solde théorique avant la prochaine paie' : 'Solde théorique fin de mois';
  $('#theoHint').textContent = view.pay
    ? 'Ce qu\'il vous restera la veille de la paie si tous vos budgets sont entièrement dépensés.'
    : 'Ce qu\'il vous restera si tous vos budgets sont entièrement dépensés.';
  const isCurrent = today >= view.start && today < view.end;
  const left = daysBetween(today, view.end); // jours jusqu'à la paie (ou au 1er du mois suivant)
  let pill = '';
  if (isCurrent) {
    if (view.unknownNext) pill = 'Prochaine paie non renseignée';
    else if (view.pay) pill = left === 1 ? 'Paie demain' : `Paie dans ${left} jours`;
    else pill = left === 1 ? 'Dernier jour' : left === 2 ? '1 jour restant' : `${left - 1} jours restants`;
  }
  $('#daysLeft').textContent = pill;

  // Liste des budgets sur l'accueil : budgets définis + favoris à définir
  const shown = state.categories.filter(c => forType(c, 'expense') && (state.budgets[c.id] || FEATURED.includes(c.id)));
  $('#homeBudgets').innerHTML = shown.map(c => budgetRow(c, spent[c.id] || 0, true)).join('');

  // Donut
  const byCat = {};
  txs.filter(t => t.type === 'expense').forEach(t => { byCat[t.cat] = (byCat[t.cat] || 0) + t.amount; });
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const svg = $('#donut'), legend = $('#legend');
  $('#donutEmpty').hidden = entries.length > 0;
  $('.donut-wrap').style.display = entries.length ? '' : 'none';
  const r = 46, C = 2 * Math.PI * r;
  let off = 0, arcs = '';
  for (const [id, v] of entries) {
    const len = (v / exp) * C;
    arcs += `<circle r="${r}" cx="60" cy="60" fill="none" stroke="${esc(catById(id).color)}" stroke-width="16"
      stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`;
    off += len;
  }
  svg.innerHTML = arcs + `<text x="60" y="58" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">Dépenses</text>
    <text x="60" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${esc(fmt(exp))}</text>`;
  legend.innerHTML = entries.slice(0, 6).map(([id, v]) => {
    const c = catById(id);
    return `<li><i class="dot" style="background:${esc(c.color)}"></i><span class="name">${esc(c.name)}</span><span>${Math.round(v / exp * 100)} %</span></li>`;
  }).join('');

  const recent = sortTx(txs).slice(0, 5);
  $('#recentList').innerHTML = recent.length ? recent.map(txItem).join('') : '<li class="empty" style="justify-content:center;border:0">Touchez + pour ajouter une opération.</li>';
}

function renderTx() {
  const q = $('#search').value.trim().toLowerCase();
  let txs = monthTx();
  if (txFilter !== 'all') txs = txs.filter(t => t.type === txFilter);
  if (q) txs = txs.filter(t => (t.note || '').toLowerCase().includes(q) || catById(t.cat).name.toLowerCase().includes(q) || (subOf(t.cat, t.sub)?.name || '').toLowerCase().includes(q));
  txs = sortTx(txs);
  let html = '', lastDay = '';
  for (const t of txs) {
    if (t.date !== lastDay) {
      lastDay = t.date;
      html += `<li class="day">${new Date(t.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</li>`;
    }
    html += txItem(t);
  }
  $('#txList').innerHTML = html || '<li class="empty" style="justify-content:center;border:0">Aucune opération.</li>';
}

// Budgets mis en avant sur l'accueil même s'ils ne sont pas encore définis
const FEATURED = ['loisirs', 'alim', 'alimentation', 'babysitter', 'carburant', 'abonnements'];

function spentByCat(txs) {
  const spent = {};
  txs.filter(t => t.type === 'expense').forEach(t => { spent[t.cat] = (spent[t.cat] || 0) + t.amount; });
  return spent;
}

// Détail des dépenses du mois par sous-catégorie, ex. « 🍔 Fast food 12 € · 🍽️ Resto 40 € »
function subDetail(c) {
  if (!c.subs?.length) return '';
  const by = {};
  monthTx().filter(t => t.type === 'expense' && t.cat === c.id && t.sub).forEach(t => { by[t.sub] = (by[t.sub] || 0) + t.amount; });
  const parts = c.subs.filter(x => by[x.id]).map(x => `${esc(x.icon)} ${esc(x.name)} ${fmt(by[x.id])}`);
  return parts.length ? `<div class="bl-subs">${parts.join(' · ')}</div>` : '';
}

function budgetRow(c, s, home = false) {
  const b = state.budgets[c.id] || 0;
  if (!b) {
    const right = s ? `${fmt(s)} · Définir un budget` : 'Définir un budget';
    return `<li data-cat="${esc(c.id)}" class="todo"><div class="bl-head"><span>${esc(c.icon)} ${esc(c.name)}</span><span class="r">${right}</span></div>${subDetail(c)}</li>`;
  }
  const pct = Math.min(100, (s / b) * 100);
  const cls = s > b ? 'over' : pct > 80 ? 'warn' : '';
  const sub = s > b ? `Dépassé de ${fmt(s - b)}` : `Reste ${fmt(b - s)}`;
  return `<li data-cat="${esc(c.id)}" data-has="1"><div class="bl-head"><span>${esc(c.icon)} ${esc(c.name)}</span><span class="r">${fmt(s)} / ${fmt(b)}</span></div>
    <div class="bar"><i class="${cls}" style="width:${pct}%"></i></div><div class="bl-sub ${s > b ? 'over' : ''}">${sub}</div>${subDetail(c)}</li>`;
}

function renderBudget() {
  const spent = spentByCat(monthTx());
  const cats = state.categories.filter(c => forType(c, 'expense'));
  $('#budgetList').innerHTML = cats.map(c => budgetRow(c, spent[c.id] || 0)).join('');

  // Séries en cours, triées par prochaine date
  const shortDate = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const active = state.tx.filter(t => t.recurring).map(t => ({ t, next: nextOccurrence(t) })).filter(x => x.next)
    .sort((a, b) => a.next.date.localeCompare(b.next.date));
  $('#schedList').innerHTML = active.length ? active.map(({ t, next }) => {
    const c = catById(t.cat);
    let detail;
    if (t.inst) {
      const left = t.inst.n - t.inst.i;
      detail = `${left} échéance${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''} · prochaine le ${shortDate(next.date)}`;
    } else {
      detail = `${FREQ_LABEL[t.freq || 'monthly']} · prochain le ${shortDate(next.date)}${t.rend ? ` · jusqu'au ${shortDate(t.rend)}` : ''}`;
    }
    const amt = next.amount * (t.type === 'expense' ? -1 : 1);
    const title = t.inst ? `${t.note || c.name} (${fmt(t.total || 0)} en ${t.inst.n} fois)` : (t.note || c.name);
    return `<li data-id="${esc(t.id)}"><div class="tx-ico" style="background:${esc(c.color)}22">${esc(c.icon)}</div>
      <div class="tx-main"><div class="t">${esc(title)}</div><div class="s">${esc(detail)}</div></div>
      <div class="tx-amt ${amt < 0 ? 'neg' : 'pos'}">${fmt(amt, true)}</div></li>`;
  }).join('') : '<li class="empty" style="border:0;cursor:default;justify-content:center">Aucun prélèvement programmé.</li>';

  $('#goalList').innerHTML = state.goals.length ? state.goals.map(g => {
    const pct = g.target ? Math.min(100, (g.saved / g.target) * 100) : 0;
    return `<li data-goal="${esc(g.id)}"><div class="bl-head"><span>🎯 ${esc(g.name)}</span><span class="r">${fmt(g.saved)} / ${fmt(g.target)}</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div></li>`;
  }).join('') : '<li class="empty" style="border:0;cursor:default">Planifiez un projet : vacances, voiture, fonds d\'urgence…</li>';
}

function renderPaydays() {
  const pd = state.paydays, today = todayIso();
  const next = pd.find(d => d > today);
  let html = '', year = '';
  for (const d of pd) {
    if (d.slice(0, 4) !== year) { year = d.slice(0, 4); html += `<li class="yr">${year}</li>`; }
    const cls = d === next ? 'next' : d <= today ? 'past' : '';
    const txt = new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
    html += `<li class="${cls}"><span>${txt}</span><button class="x" data-pay="${d}" aria-label="Supprimer le ${txt}">×</button></li>`;
  }
  $('#payList').innerHTML = html;
  const warn = $('#payWarn');
  warn.hidden = true;
  if (pd.length && !next) {
    warn.hidden = false;
    warn.textContent = 'Aucune paie à venir n\'est renseignée : la période en cours est estimée à un mois. Ajoutez vos prochaines dates.';
  } else if (next && daysBetween(today, pd[pd.length - 1]) < 45) {
    warn.hidden = false;
    warn.textContent = 'Votre dernière date de paie approche : pensez à saisir les dates suivantes.';
  }
}

function setPaydays(list, msg) {
  state.paydays = cleanPaydays(list);
  save();
  view = periodFor(todayIso());
  render();
  if (msg) toast(msg);
}

// « 27/01/2027, 25/02 » → dates ISO ; une date sans année prend l'année de la précédente (sinon l'année en cours)
function parsePaydays(text) {
  const out = [];
  let lastYear = new Date().getFullYear();
  const re = /(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?/g;
  let m;
  while ((m = re.exec(text))) {
    let y, mo, d;
    if (m[1]) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else { d = +m[4]; mo = +m[5]; y = m[6] ? (+m[6] < 100 ? 2000 + +m[6] : +m[6]) : lastYear; }
    if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo - 1)) continue;
    lastYear = y;
    out.push(`${y}-${pad(mo)}-${pad(d)}`);
  }
  return out;
}

$('#payAdd').addEventListener('click', () => {
  const d = $('#payDate').value;
  if (!d) { toast('Choisissez une date'); return; }
  if (state.paydays.includes(d)) { toast('Cette date est déjà enregistrée'); return; }
  setPaydays([...state.paydays, d], 'Jour de paie ajouté');
  $('#payDate').value = '';
});
$('#payBulkBtn').addEventListener('click', () => {
  const found = parsePaydays($('#payBulk').value);
  if (!found.length) { toast('Aucune date reconnue (format jj/mm/aaaa)'); return; }
  const added = found.filter(d => !state.paydays.includes(d)).length;
  setPaydays([...state.paydays, ...found], `${added} date${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''}`);
  $('#payBulk').value = '';
});
$('#payList').addEventListener('click', e => {
  const b = e.target.closest('[data-pay]'); if (!b) return;
  setPaydays(state.paydays.filter(d => d !== b.dataset.pay), 'Jour de paie supprimé');
});

function renderSettings() {
  renderPaydays();
  $('#currency').value = state.currency;
  $('#catList').innerHTML = state.categories.map(c =>
    `<li data-cat="${esc(c.id)}"><span class="tx-ico" style="background:${esc(c.color)}22;width:32px;height:32px">${esc(c.icon)}</span><span>${esc(c.name)}${c.subs?.length ? `<br><span class="muted small">${c.subs.map(x => esc(x.icon + ' ' + x.name)).join(' · ')}</span>` : ''}</span><span class="k">${TYPE_LABEL[c.type] || 'Dépense'}</span></li>`
  ).join('');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#installHelp').hidden = !!standalone;
}

function periodLabel(per) {
  const d = iso => new Date(iso + 'T12:00:00');
  if (!per.pay) return d(per.start).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const last = addDays(per.end, -1);
  const opt = { day: 'numeric', month: 'short' };
  const sameYear = per.start.slice(0, 4) === last.slice(0, 4);
  return `${d(per.start).toLocaleDateString('fr-FR', sameYear ? opt : { ...opt, year: 'numeric' })} – ${d(last).toLocaleDateString('fr-FR', { ...opt, year: 'numeric' })}${per.estimated ? ' *' : ''}`;
}

function render() {
  $('#monthLabel').textContent = periodLabel(view);
  $('#monthLabel').classList.toggle('period', view.pay);
  $('#budgetsTitle').textContent = view.pay ? 'Budgets par période de paie' : 'Budgets mensuels';
  ({ home: renderHome, tx: renderTx, budget: renderBudget, settings: renderSettings })[currentView]();
}

/* ========== Feuille opération ========== */
const txDialog = $('#txDialog');
let editingId = null, txType = 'expense', txCat = null, txSub = null;

function selectCat(id, sub = null) {
  txCat = id;
  document.querySelectorAll('#txCats .chip').forEach(b => {
    const on = b.dataset.cat === id;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
  });
  const subs = catById(id).subs || [];
  $('#txSubsBox').hidden = !subs.length;
  $('#txSubs').innerHTML = subs.map(x =>
    `<button type="button" class="chip" role="radio" data-sub="${esc(x.id)}"><span class="e">${esc(x.icon)}</span>${esc(x.name)}</button>`).join('');
  selectSub(subs.some(x => x.id === sub) ? sub : null);
}

function selectSub(id) {
  txSub = id;
  document.querySelectorAll('#txSubs .chip').forEach(b => {
    const on = b.dataset.sub === id;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
  });
}
$('#txSubs').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  selectSub(txSub === b.dataset.sub ? null : b.dataset.sub); // toucher à nouveau = désélectionner
});

function setTxType(t, cat = null, sub = null) {
  txType = t;
  document.querySelectorAll('#txType button').forEach(b => b.classList.toggle('on', b.dataset.v === t));
  const cats = state.categories.filter(c => forType(c, t));
  $('#txCats').innerHTML = cats.map(c =>
    `<button type="button" class="chip" role="radio" data-cat="${esc(c.id)}"><span class="e">${esc(c.icon)}</span>${esc(c.name)}</button>`).join('');
  const keep = cat || txCat;
  // Même catégorie conservée (ex. Virement en passant de Dépense à Rentrée) : on garde aussi la sous-catégorie
  const keepSub = sub || (!cat && keep === txCat ? txSub : null);
  selectCat(cats.some(c => c.id === keep) ? keep : cats[0]?.id, keepSub);
}

$('#txCats').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (b) selectCat(b.dataset.cat);
});

function openTx(id = null, preset = {}) {
  editingId = id;
  const t = id ? state.tx.find(x => x.id === id) : null;
  $('#txDialogTitle').textContent = t ? 'Modifier' : (preset.cat ? catById(preset.cat).name : (preset.type === 'income' ? 'Nouvelle rentrée' : 'Nouvelle dépense'));
  txCat = null;
  setTxType(t ? t.type : (preset.type || 'expense'), t ? t.cat : preset.cat, t ? t.sub : null);
  $('#txAmount').value = t ? centsToInput(t.amount) : '';
  // Par défaut : aujourd'hui si on regarde le mois courant, sinon le 1er du mois affiché
  const def = todayIso() >= view.start && todayIso() < view.end ? todayIso() : view.start;
  $('#txDate').value = t ? t.date : def;
  $('#txNote').value = t ? (t.note || '') : '';
  $('#txEnd').value = t?.rend || '';
  $('#txSplitN').value = '3';
  // Répétition : modifiable sur une nouvelle opération ou sur la dernière occurrence d'une série en cours
  const info = $('#seriesInfo');
  info.hidden = true;
  $('#repeatBox').hidden = false;
  if (t && t.inst) {
    $('#repeatBox').hidden = true;
    info.hidden = false;
    info.textContent = `Échéance ${t.inst.i} sur ${t.inst.n} d'un paiement en plusieurs fois. La modification ne concerne que cette échéance.`;
  } else if (t && t.rid && !t.recurring) {
    $('#repeatBox').hidden = true;
    info.hidden = false;
    info.textContent = `Occurrence d'une opération répétée ${FREQ_LABEL[t.freq || 'monthly']}. Pour changer la répétition, modifiez la plus récente (onglet Budgets → Prélèvements et échéances).`;
  }
  const locked = t && (t.inst || (t.rid && !t.recurring));
  setRepeat(t && t.recurring && !locked ? (t.freq || 'monthly') : 'none');
  document.querySelector('#txRepeat [data-v=split]').hidden = !!t; // le fractionnement se choisit à la création
  $('#txDelete').hidden = !t;
  txDialog.showModal();
  if (!t) setTimeout(() => $('#txAmount').focus(), 50);
}

document.querySelectorAll('#txType button').forEach(b => b.addEventListener('click', () => setTxType(b.dataset.v)));
$('#fab').addEventListener('click', () => openTx());
$('#quickExpense').addEventListener('click', () => openTx(null, { type: 'expense' }));
$('#quickIncome').addEventListener('click', () => openTx(null, { type: 'income' }));
$('#manageBudgets').addEventListener('click', () => setView('budget'));
// Accueil : toucher un budget défini = ajouter une dépense dedans ; sinon le définir
$('#homeBudgets').addEventListener('click', e => {
  const li = e.target.closest('li[data-cat]'); if (!li) return;
  if (li.dataset.has) openTx(null, { type: 'expense', cat: li.dataset.cat });
  else budgetPrompt(li.dataset.cat);
});
document.addEventListener('click', e => {
  const li = e.target.closest('.tx-list li[data-id]');
  if (li) openTx(li.dataset.id);
  if (e.target.matches('[data-close]')) e.target.closest('dialog').close();
});

/* Répétition dans la feuille */
let txRepeat = 'none';
function setRepeat(v) {
  txRepeat = v;
  document.querySelectorAll('#txRepeat button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('#repEnd').hidden = !(v === 'monthly' || v === 'yearly');
  $('#repSplit').hidden = v !== 'split';
  $('#txDateLabel').textContent = v === 'split' ? 'Date de la 1re échéance' : (v === 'none' ? 'Date' : 'Date du 1er prélèvement');
  $('#txAmount').placeholder = v === 'split' ? 'Total 0,00' : '0,00';
  updateSplitHint();
}
// Découpe un total en n échéances : le reste des centimes va sur la 1re
function splitAmounts(total, n) {
  const base = Math.floor(total / n);
  return { first: total - base * (n - 1), base };
}
function updateSplitHint() {
  if (txRepeat !== 'split') return;
  const total = parseAmount($('#txAmount').value), n = Number($('#txSplitN').value);
  if (!total) { $('#splitHint').textContent = `Saisissez le montant total, payé en ${n} fois.`; return; }
  const { first, base } = splitAmounts(total, n);
  $('#splitHint').textContent = first === base
    ? `${n} × ${fmt(base)} par mois`
    : `1 × ${fmt(first)} puis ${n - 1} × ${fmt(base)} par mois`;
}
document.querySelectorAll('#txRepeat button').forEach(b => b.addEventListener('click', () => setRepeat(b.dataset.v)));
$('#txAmount').addEventListener('input', updateSplitHint);
$('#txSplitN').addEventListener('change', updateSplitHint);

$('#txForm').addEventListener('submit', e => {
  const amount = parseAmount($('#txAmount').value);
  if (!amount) { e.preventDefault(); toast('Montant invalide'); $('#txAmount').focus(); return; }
  const date = $('#txDate').value;
  if (!date) { e.preventDefault(); toast('Date requise'); return; }
  const rend = $('#txEnd').value;
  const repeats = txRepeat === 'monthly' || txRepeat === 'yearly';
  if (repeats && rend && rend < date) { e.preventDefault(); toast('La date de fin doit être après la date de début'); return; }
  const base = { type: txType, amount, cat: txCat, sub: txSub || undefined, date, note: $('#txNote').value.trim() };
  const t = editingId ? state.tx.find(x => x.id === editingId) : null;
  const seriesLocked = t && (t.inst || (t.rid && !t.recurring));

  if (t && seriesLocked) {
    Object.assign(t, base); // seule cette occurrence change
  } else {
    const rule = repeats
      ? { recurring: true, freq: txRepeat, rday: Number(date.slice(8)), rend: rend || undefined }
      : { recurring: false, freq: undefined, rend: undefined };
    if (t) {
      Object.assign(t, base, rule);
      if (repeats && !t.rid) t.rid = uid();
    } else if (txRepeat === 'split') {
      const n = Number($('#txSplitN').value);
      const { first, base: each } = splitAmounts(amount, n);
      state.tx.push({ id: uid(), created: Date.now(), ...base, amount: first, total: amount,
        rid: uid(), recurring: true, freq: 'monthly', rday: Number(date.slice(8)), inst: { i: 1, n }, ramt: each });
    } else {
      state.tx.push({ id: uid(), created: Date.now(), ...base, ...rule, rid: repeats ? uid() : undefined });
    }
  }
  const gen = applyRecurring();
  save();
  render();
  toast(t ? 'Opération modifiée'
    : txRepeat === 'split' ? `Paiement en ${$('#txSplitN').value} fois enregistré`
    : gen ? `Ajoutée (+${gen} occurrence${gen > 1 ? 's' : ''} passée${gen > 1 ? 's' : ''})` : 'Opération ajoutée');
});

$('#txDelete').addEventListener('click', () => {
  const t = state.tx.find(x => x.id === editingId);
  if (!t) return;
  const series = t.rid ? state.tx.filter(x => x.rid === t.rid) : [t];
  if (t.inst) {
    if (confirm(`Supprimer tout le paiement en ${t.inst.n} fois (échéances passées et à venir) ?`)) {
      state.tx = state.tx.filter(x => x.rid !== t.rid);
    } else if (confirm(`Supprimer seulement l'échéance ${t.inst.i}/${t.inst.n} ?${t.recurring ? ' Les échéances suivantes ne seront plus créées.' : ''}`)) {
      state.tx = state.tx.filter(x => x.id !== t.id);
    } else return;
  } else if (t.recurring && series.length > 1) {
    if (!confirm('Supprimer cette occurrence et arrêter la répétition ? Les occurrences passées sont conservées.')) return;
    state.tx = state.tx.filter(x => x.id !== t.id);
  } else {
    if (!confirm(t.recurring ? 'Supprimer cette opération et arrêter la répétition ?' : 'Supprimer cette opération ?')) return;
    state.tx = state.tx.filter(x => x.id !== t.id);
  }
  save(); txDialog.close(); render(); toast('Supprimé');
});

$('#search').addEventListener('input', renderTx);
document.querySelectorAll('#typeFilter button').forEach(b => b.addEventListener('click', () => {
  txFilter = b.dataset.v;
  document.querySelectorAll('#typeFilter button').forEach(x => x.classList.toggle('on', x === b));
  renderTx();
}));

/* ========== Boîte générique ========== */
const promptDialog = $('#promptDialog');
let promptSubmit = null, promptDel = null;

function openPrompt({ title, fields, onSubmit, onDelete }) {
  $('#promptTitle').textContent = title;
  $('#promptFields').innerHTML = fields.map(f => f.type === 'select'
    ? `<label class="field">${esc(f.label)}<select name="${f.name}">${f.options.map(o => `<option value="${esc(o[0])}" ${o[0] === f.value ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`
    : `<label class="field">${esc(f.label)}<input name="${f.name}" type="text" ${f.numeric ? 'inputmode="decimal"' : ''} value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder || '')}" maxlength="${f.max || 60}" autocomplete="off"></label>`
  ).join('');
  promptSubmit = onSubmit; promptDel = onDelete || null;
  $('#promptDelete').hidden = !onDelete;
  promptDialog.showModal();
}

$('#promptForm').addEventListener('submit', e => {
  const vals = Object.fromEntries(new FormData(e.target));
  if (promptSubmit && promptSubmit(vals) === false) { e.preventDefault(); return; }
  save(); render();
});
$('#promptDelete').addEventListener('click', () => {
  if (promptDel && confirm('Confirmer la suppression ?')) { promptDel(); save(); promptDialog.close(); render(); }
});

// Budgets
$('#budgetList').addEventListener('click', e => {
  const li = e.target.closest('li[data-cat]'); if (li) budgetPrompt(li.dataset.cat);
});
function budgetPrompt(catId) {
  const c = catById(catId), cur = state.budgets[c.id];
  openPrompt({
    title: `Budget · ${c.name}`,
    fields: [{ name: 'amount', label: state.paydays.length ? 'Montant par période de paie' : 'Montant mensuel', numeric: true, value: cur ? centsToInput(cur) : '', placeholder: '0,00' }],
    onSubmit: v => {
      if (!v.amount.trim()) { delete state.budgets[c.id]; return; }
      const a = parseAmount(v.amount); if (!a) { toast('Montant invalide'); return false; }
      state.budgets[c.id] = a;
    },
    onDelete: cur ? () => { delete state.budgets[c.id]; } : null,
  });
}

// Objectifs
function goalPrompt(g) {
  openPrompt({
    title: g ? g.name : 'Nouvel objectif',
    fields: [
      { name: 'name', label: 'Nom', value: g?.name, placeholder: 'Ex. Vacances' },
      { name: 'target', label: 'Montant visé', numeric: true, value: g ? centsToInput(g.target) : '', placeholder: '0,00' },
      { name: 'saved', label: 'Déjà épargné', numeric: true, value: g ? centsToInput(g.saved) : '', placeholder: '0,00' },
    ],
    onSubmit: v => {
      const target = parseAmount(v.target), saved = v.saved.trim() ? parseAmount(v.saved) : 0;
      if (!v.name.trim() || !target || saved === null) { toast('Renseignez un nom et des montants valides'); return false; }
      if (g) Object.assign(g, { name: v.name.trim(), target, saved });
      else state.goals.push({ id: uid(), name: v.name.trim(), target, saved });
      if (saved >= target) toast('🎉 Objectif atteint !');
    },
    onDelete: g ? () => { state.goals = state.goals.filter(x => x !== g); } : null,
  });
}
$('#addGoal').addEventListener('click', () => goalPrompt(null));
$('#goalList').addEventListener('click', e => {
  const li = e.target.closest('li[data-goal]'); if (!li) return;
  goalPrompt(state.goals.find(g => g.id === li.dataset.goal));
});

// Catégories
// « 🍔 Fast food, Resto » → [{id, name, icon}] ; garde l'identifiant d'une sous-catégorie au même nom
function parseSubs(text, old) {
  const out = [];
  for (const raw of String(text || '').split(',')) {
    const m = raw.trim().match(/^(\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*)?\s*(.*)$/u);
    const name = (m[2] || '').trim();
    if (!name || out.some(x => x.name.toLowerCase() === name.toLowerCase())) continue;
    const prev = old.find(x => x.name.toLowerCase() === name.toLowerCase());
    out.push({ id: prev?.id || uid(), name, icon: m[1] || prev?.icon || '•' });
  }
  return out;
}
function catPrompt(c) {
  openPrompt({
    title: c ? 'Modifier la catégorie' : 'Nouvelle catégorie',
    fields: [
      { name: 'icon', label: 'Emoji', value: c?.icon || '📁', max: 4 },
      { name: 'name', label: 'Nom', value: c?.name, placeholder: 'Ex. Enfants' },
      { name: 'type', type: 'select', label: 'Type', value: c?.type || 'expense', options: [['expense', 'Dépense'], ['income', 'Revenu'], ['both', 'Dépense et rentrée']] },
      { name: 'subs', label: 'Sous-catégories, séparées par des virgules (facultatif)', max: 300,
        value: (c?.subs || []).map(x => `${x.icon} ${x.name}`).join(', '), placeholder: 'Ex. 🍔 Fast food, 🍽️ Resto' },
    ],
    onSubmit: v => {
      if (!v.name.trim()) { toast('Nom requis'); return false; }
      const data = { name: v.name.trim(), icon: v.icon.trim() || '📁', type: v.type, subs: parseSubs(v.subs, c?.subs || []) };
      if (c) Object.assign(c, data);
      else state.categories.push({ id: uid(), color: PALETTE[state.categories.length % PALETTE.length], ...data });
    },
    onDelete: c ? () => {
      const used = state.tx.some(t => t.cat === c.id);
      if (used) { toast('Catégorie utilisée : modifiez-la plutôt'); return; }
      state.categories = state.categories.filter(x => x !== c);
      delete state.budgets[c.id];
    } : null,
  });
}
$('#addCat').addEventListener('click', () => catPrompt(null));
$('#catList').addEventListener('click', e => {
  const li = e.target.closest('li[data-cat]'); if (!li) return;
  catPrompt(state.categories.find(c => c.id === li.dataset.cat));
});

/* ========== Réglages & données ========== */
$('#currency').addEventListener('change', e => { state.currency = e.target.value; save(); toast('Devise mise à jour'); });

function download(name, content, type) {
  const blob = new Blob([content], { type });
  const file = new File([blob], name, { type });
  // Sur iPhone, la feuille de partage permet d'enregistrer dans Fichiers
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: name }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('#exportJson').addEventListener('click', () => {
  download(`budget-famille-sauvegarde-${todayIso()}.json`, JSON.stringify(state, null, 2), 'application/json');
});

$('#exportCsv').addEventListener('click', () => {
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [['Date', 'Type', 'Catégorie', 'Sous-catégorie', 'Note', 'Montant'].join(';')];
  for (const t of sortTx(state.tx)) {
    rows.push([t.date, t.type === 'income' ? 'Revenu' : 'Dépense', q(catById(t.cat).name), q(subOf(t.cat, t.sub)?.name), q(t.note),
      ((t.type === 'income' ? 1 : -1) * t.amount / 100).toFixed(2).replace('.', ',')].join(';'));
  }
  download(`budget-famille-operations-${todayIso()}.csv`, '﻿' + rows.join('\n'), 'text/csv');
});

$('#importJson').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = validate(JSON.parse(await f.text()));
    if (!confirm(`Restaurer ${data.tx.length} opérations ? Les données actuelles seront remplacées.`)) return;
    state = data; save(); view = periodFor(todayIso()); render(); toast('Sauvegarde restaurée');
  } catch (err) { toast('Fichier invalide'); }
  finally { e.target.value = ''; }
});

$('#resetAll').addEventListener('click', () => {
  if (!confirm('Effacer toutes les données ? Cette action est définitive.')) return;
  state = freshState(); save(); view = periodFor(todayIso()); render(); toast('Données effacées');
});

/* ========== Démarrage ========== */
applyRecurring();
save();
setView('home');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// Demande au navigateur de ne pas purger le stockage
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

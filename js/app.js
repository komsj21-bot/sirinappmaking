import { TYPES, QUESTIONS, TYPE_BIAS } from './data.js';

const $ = (s) => document.querySelector(s);
const KEYS = ['TY', 'SY', 'TE', 'SE'];
const STORE = 'sasang-history-v1';

const state = {
  gender: '',
  idx: 0,
  answers: [], // 각 문항의 선택된 체질 키 또는 null(모르겠음)
  order: [], // 문항별 보기 순서 (섞음)
  stack: ['home'],
};

/* ---------- 화면 전환 ---------- */
const screens = ['home', 'quiz', 'result', 'history', 'type'];
function show(name, push = true) {
  screens.forEach((s) => ($(`#screen-${s}`).hidden = s !== name));
  if (push && state.stack[state.stack.length - 1] !== name) {
    state.stack.push(name);
    history.pushState({ screen: name }, '');
  }
  $('#btn-back').hidden = name === 'home';
  $('#btn-history').hidden = name === 'history';
  window.scrollTo({ top: 0 });
}

function back() {
  if (state.stack.length > 1) history.back();
}

window.addEventListener('popstate', () => {
  if (state.stack.length > 1) state.stack.pop();
  let name = state.stack[state.stack.length - 1] || 'home';
  // 결과 화면에서 뒤로 가면 퀴즈가 아닌 홈으로
  if (name === 'quiz' && state.answers.length >= QUESTIONS.length) {
    state.stack = ['home'];
    name = 'home';
  }
  show(name, false);
});

/* ---------- 홈 ---------- */
function renderHome() {
  $('#q-count').textContent = QUESTIONS.length;
  $('#type-grid').innerHTML = KEYS.map((k) => {
    const t = TYPES[k];
    return `<button class="type-card" data-type="${k}" style="--c:${t.color}">
      <span class="emoji">${t.emoji}</span>
      <b>${t.name}</b><small>${t.hanja}</small>
    </button>`;
  }).join('');
}

$('#type-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-type]');
  if (!btn) return;
  $('#type-detail').innerHTML = typeDetailHTML(TYPES[btn.dataset.type], true);
  show('type');
});

$('#gender').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  state.gender = b.dataset.v;
  $('#gender').querySelectorAll('button').forEach((x) => {
    x.classList.toggle('on', x === b);
    x.setAttribute('aria-checked', x === b);
  });
});

/* ---------- 문항 ---------- */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startQuiz() {
  state.idx = 0;
  state.answers = [];
  state.order = QUESTIONS.map((q) => shuffle(q.a.map((_, i) => i)));
  renderQuestion();
  show('quiz');
}

function renderQuestion() {
  const q = QUESTIONS[state.idx];
  const total = QUESTIONS.length;
  $('#bar').style.width = `${(state.idx / total) * 100}%`;
  $('#q-cat').textContent = q.cat;
  $('#q-num').textContent = `${state.idx + 1} / ${total}`;
  $('#q-text').textContent = q.q;
  const chosen = state.answers[state.idx];
  $('#answers').innerHTML = state.order[state.idx]
    .map((i) => {
      const a = q.a[i];
      const on = chosen === a.s ? ' on' : '';
      return `<button class="answer${on}" data-s="${a.s}">${a.t}</button>`;
    })
    .join('');
  $('#btn-prev').disabled = state.idx === 0;
  const section = $('#screen-quiz');
  section.classList.remove('slide');
  void section.offsetWidth;
  section.classList.add('slide');
}

function answer(s) {
  state.answers[state.idx] = s;
  if (state.idx < QUESTIONS.length - 1) {
    state.idx++;
    renderQuestion();
  } else {
    $('#bar').style.width = '100%';
    finish();
  }
}

$('#answers').addEventListener('click', (e) => {
  const b = e.target.closest('.answer');
  if (!b) return;
  b.classList.add('on');
  setTimeout(() => answer(b.dataset.s), 180);
});
$('#btn-skip').addEventListener('click', () => answer(null));
$('#btn-prev').addEventListener('click', () => {
  if (state.idx > 0) {
    state.idx--;
    renderQuestion();
  }
});

/* ---------- 채점 ---------- */
function score(answers) {
  const raw = { TY: 0, SY: 0, TE: 0, SE: 0 };
  let answered = 0;
  answers.forEach((s, i) => {
    if (!s) return;
    answered++;
    raw[s] += QUESTIONS[i].w;
  });
  KEYS.forEach((k) => (raw[k] *= TYPE_BIAS[k]));
  const sum = KEYS.reduce((n, k) => n + raw[k], 0) || 1;
  const pct = {};
  KEYS.forEach((k) => (pct[k] = Math.round((raw[k] / sum) * 100)));
  const ranked = [...KEYS].sort((a, b) => raw[b] - raw[a]);
  return { pct, ranked, answered };
}

function finish() {
  const { pct, ranked, answered } = score(state.answers);
  const rec = {
    id: Date.now(),
    date: new Date().toISOString(),
    gender: state.gender,
    pct,
    ranked,
    answered,
  };
  if (answered > 0) saveRecord(rec);
  renderResult(rec);
  state.stack = ['home'];
  history.replaceState({ screen: 'home' }, '');
  show('result');
}

/* ---------- 결과 ---------- */
function list(items) {
  return `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
}

function typeDetailHTML(t, withHero = false) {
  const hero = withHero
    ? `<div class="result-hero" style="--c:${t.color}">
        <div class="big-emoji">${t.emoji}</div>
        <h2>${t.name} <small>${t.hanja}</small></h2>
        <p>${t.summary}</p>
        <span class="chip light">${t.organ} · ${t.rarity}</span>
      </div>`
    : '';
  return `${hero}
    <div class="card" style="--c:${t.color}"><h3>🧍 체형과 몸의 특징</h3>${list(t.body)}</div>
    <div class="card" style="--c:${t.color}"><h3>🧠 성격과 마음</h3>${list(t.mind)}</div>
    <div class="card" style="--c:${t.color}"><h3>🩺 건강 포인트</h3>${list(t.health)}</div>
    <div class="card" style="--c:${t.color}">
      <h3>🥗 잘 맞는 음식</h3>
      <div class="tags good">${t.goodFood.map((f) => `<span>${f}</span>`).join('')}</div>
      <h3>⚠️ 주의할 음식</h3>
      <div class="tags bad">${t.badFood.map((f) => `<span>${f}</span>`).join('')}</div>
    </div>
    <div class="card" style="--c:${t.color}"><h3>🌿 생활 수칙</h3>${list(t.life)}</div>`;
}

function renderResult(rec) {
  const { pct, ranked, answered } = rec;
  const main = TYPES[ranked[0]];
  const second = TYPES[ranked[1]];

  if (answered === 0) {
    $('#result-hero').style.setProperty('--c', '#8a7a6a');
    $('#result-hero').innerHTML = `<h2>결과를 낼 수 없어요</h2><p>모든 문항을 '잘 모르겠어요'로 답했습니다. 다시 검사해 보세요.</p>`;
    $('#result-bars').innerHTML = '';
    $('#result-note').textContent = '';
    $('#result-detail').innerHTML = '';
    return;
  }

  const gap = pct[ranked[0]] - pct[ranked[1]];
  $('#result-hero').style.setProperty('--c', main.color);
  $('#result-hero').innerHTML = `
    <p class="eyebrow">당신의 체질 경향은</p>
    <div class="big-emoji">${main.emoji}</div>
    <h2>${main.name} <small>${main.hanja}</small></h2>
    <p>${main.summary}</p>
    <span class="chip light">${main.organ}</span>`;

  $('#result-bars').innerHTML = ranked
    .map((k) => {
      const t = TYPES[k];
      return `<div class="bar-row">
        <span class="bar-label">${t.name}</span>
        <div class="bar-track"><div class="bar-fill" style="--c:${t.color};--w:${pct[k]}%"></div></div>
        <span class="bar-val">${pct[k]}%</span>
      </div>`;
    })
    .join('');

  const notes = [];
  if (gap < 8) notes.push(`${main.name}과 ${second.name}의 점수 차이가 작습니다. 두 체질의 특징을 함께 살펴보세요.`);
  if (answered < QUESTIONS.length * 0.7) notes.push(`응답하지 않은 문항이 많아(${QUESTIONS.length - answered}개) 정확도가 낮을 수 있습니다.`);
  if (ranked[0] === 'TY') notes.push('태양인은 매우 드문 체질입니다. 한의원에서 정확한 진단을 받아 보시길 권합니다.');
  $('#result-note').textContent = notes.join(' ');

  $('#result-detail').innerHTML =
    typeDetailHTML(main) +
    (gap < 8
      ? `<button class="btn ghost" data-type-link="${second.key}">${second.emoji} ${second.name} 특징도 보기</button>`
      : '');

  // 공유용
  $('#btn-share').dataset.text = `나의 사상체질 검사 결과는 ${main.name}(${main.hanja})! ${ranked
    .map((k) => `${TYPES[k].name} ${pct[k]}%`)
    .join(' · ')}`;
}

$('#result-detail').addEventListener('click', (e) => {
  const b = e.target.closest('[data-type-link]');
  if (!b) return;
  $('#type-detail').innerHTML = typeDetailHTML(TYPES[b.dataset.typeLink], true);
  show('type');
});

$('#btn-share').addEventListener('click', async () => {
  const text = $('#btn-share').dataset.text || '';
  const url = location.origin + location.pathname;
  if (navigator.share) {
    try {
      await navigator.share({ title: '사상체질 검사', text, url });
    } catch (_) {}
    return;
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    toast('결과가 클립보드에 복사되었어요');
  } catch (_) {
    toast('공유를 지원하지 않는 환경이에요');
  }
});

/* ---------- 기록 ---------- */
function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || [];
  } catch (_) {
    return [];
  }
}
function saveRecord(rec) {
  const recs = loadRecords();
  recs.unshift(rec);
  localStorage.setItem(STORE, JSON.stringify(recs.slice(0, 50)));
}

function renderHistory() {
  const recs = loadRecords();
  $('#btn-clear').hidden = recs.length === 0;
  if (!recs.length) {
    $('#history-list').innerHTML = `<li class="empty">아직 검사 기록이 없어요.</li>`;
    return;
  }
  $('#history-list').innerHTML = recs
    .map((r) => {
      const t = TYPES[r.ranked[0]];
      const d = new Date(r.date);
      const ds = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      return `<li><button data-id="${r.id}" style="--c:${t.color}">
        <span class="emoji">${t.emoji}</span>
        <span class="h-main"><b>${t.name}</b><small>${ds}</small></span>
        <span class="h-pct">${r.ranked.map((k) => `${TYPES[k].name[0]}${TYPES[k].name[1]} ${r.pct[k]}`).join(' · ')}</span>
      </button></li>`;
    })
    .join('');
}

$('#history-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]');
  if (!b) return;
  const rec = loadRecords().find((r) => String(r.id) === b.dataset.id);
  if (!rec) return;
  renderResult(rec);
  show('result');
});

$('#btn-clear').addEventListener('click', () => {
  if (!confirm('검사 기록을 모두 삭제할까요?')) return;
  localStorage.removeItem(STORE);
  renderHistory();
  toast('기록을 삭제했어요');
});

/* ---------- 공통 ---------- */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

$('#btn-start').addEventListener('click', startQuiz);
$('#btn-retry').addEventListener('click', startQuiz);
$('#btn-back').addEventListener('click', back);
$('#brand').addEventListener('click', () => {
  state.stack = ['home'];
  history.replaceState({ screen: 'home' }, '');
  show('home', false);
});
$('#btn-history').addEventListener('click', () => {
  renderHistory();
  show('history');
});

/* ---------- PWA ---------- */
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  $('#btn-install').hidden = false;
});
$('#btn-install').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('#btn-install').hidden = true;
});
window.addEventListener('appinstalled', () => {
  $('#btn-install').hidden = true;
  toast('앱이 설치되었어요');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

history.replaceState({ screen: 'home' }, '');
renderHome();

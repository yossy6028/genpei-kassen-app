// メイン：UI制御とアプリの組み立て
import { GenpeiMap } from './map3d.js';
import EVENTS from './events.js';
import CHARACTERS from './characters.js';
import { buildQuizSet } from './quiz.js';

const $ = (sel) => document.querySelector(sel);

let map;
let currentIndex = -1;
let playTimer = null;
const PLAY_INTERVAL = 9000;

// ===== 初期化 =====
function init() {
  map = new GenpeiMap($('#map-container'));
  buildTimeline();
  bindUI();
  $('#loading').classList.add('done');
  // 少し待ってから最初のイベントへ
  setTimeout(() => showEvent(0), 1200);
}

// ===== タイムライン =====
function buildTimeline() {
  const track = $('#timeline-track');
  EVENTS.forEach((ev, i) => {
    const chip = document.createElement('button');
    chip.className = 'tl-chip';
    chip.innerHTML = `<span class="tl-year">${ev.year}年</span><span class="tl-name">${ev.title}</span>`;
    chip.addEventListener('click', () => { stopPlay(); showEvent(i); });
    track.appendChild(chip);
  });
}

function showEvent(i) {
  if (i < 0 || i >= EVENTS.length) return;
  currentIndex = i;
  const ev = EVENTS[i];

  map.showEvent(ev);

  // パネル更新
  $('#event-year').textContent = ev.dateLabel;
  $('#event-title').innerHTML = ev.titleRuby || ev.title;
  $('#event-place').textContent = '📍 ' + ev.place;
  $('#event-desc').textContent = ev.desc;

  const peopleBox = $('#event-people');
  peopleBox.innerHTML = '';
  ev.people.forEach(pid => {
    const c = CHARACTERS[pid];
    if (!c) return;
    const chip = document.createElement('button');
    chip.className = `person-chip ${c.side}`;
    chip.innerHTML = `<img class="chip-face" src="${c.img}" alt="" onerror="this.remove()"><span>${c.name}</span>`;
    chip.addEventListener('click', () => openCharModal(pid));
    peopleBox.appendChild(chip);
  });

  $('#event-panel').classList.remove('hidden');

  // タイムラインのハイライト
  document.querySelectorAll('.tl-chip').forEach((el, j) => {
    el.classList.toggle('active', j === i);
    if (j === i) el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
}

// ===== 自動再生 =====
function startPlay() {
  if (playTimer) return;
  const btn = $('#btn-play');
  btn.classList.add('playing');
  btn.textContent = '⏸ 停止';
  if (currentIndex >= EVENTS.length - 1) currentIndex = -1;
  showEvent(currentIndex + 1);
  playTimer = setInterval(() => {
    if (currentIndex >= EVENTS.length - 1) { stopPlay(); return; }
    showEvent(currentIndex + 1);
  }, PLAY_INTERVAL);
}

function stopPlay() {
  if (!playTimer) return;
  clearInterval(playTimer);
  playTimer = null;
  const btn = $('#btn-play');
  btn.classList.remove('playing');
  btn.textContent = '▶ ものがたりを見る';
}

// ===== 人物モーダル =====
function charDetailHTML(c) {
  return `
    <div class="char-detail">
      <div class="char-portrait-wrap">
        <img class="char-portrait" src="${c.img}" alt="${c.name}の肖像"
             onerror="this.style.display='none';this.nextElementSibling.style.display='block'">
        <div class="char-emoji-big" style="display:none">${c.emoji}</div>
      </div>
      <h3>${c.emoji} ${c.name}</h3>
      <div class="char-yomi">${c.yomi}（${c.years}）</div>
      <span class="char-tag ${c.side}">${c.sideLabel}</span>
      <p>${c.desc}</p>
      <div class="char-credit">肖像画像: Wikipedia より</div>
    </div>`;
}

function openCharModal(pid) {
  const c = CHARACTERS[pid];
  if (!c) return;
  $('#char-modal-body').innerHTML = charDetailHTML(c);
  $('#char-modal').classList.remove('hidden');
}

function openCharsList() {
  const box = $('#chars-list');
  box.innerHTML = '';
  Object.entries(CHARACTERS).forEach(([pid, c]) => {
    const card = document.createElement('div');
    card.className = `char-card ${c.side}`;
    card.innerHTML = `
      <div class="card-portrait-wrap">
        <img class="card-portrait" src="${c.img}" alt="${c.name}の肖像" loading="lazy"
             onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
        <div class="card-emoji-fallback" style="display:none">${c.emoji}</div>
      </div>
      <div class="char-name">${c.emoji} ${c.name}</div>
      <div class="char-side">${c.sideLabel}・${c.yomi}</div>`;
    card.addEventListener('click', () => {
      $('#chars-modal').classList.add('hidden');
      openCharModal(pid);
    });
    box.appendChild(card);
  });
  $('#chars-modal').classList.remove('hidden');
}

// ===== クイズ =====
let quizSet = [];
let quizIndex = 0;
let quizScore = 0;

function openQuiz() {
  stopPlay();
  $('#quiz-modal').classList.remove('hidden');
  renderQuizStart();
}

function renderQuizStart() {
  $('#quiz-body').innerHTML = `
    <h2>📝 源平合戦クイズ</h2>
    <p style="font-size:15px;line-height:1.9">
      年号や人物のクイズが <b>${buildQuizSet().length}問</b> 出るよ。<br>
      3Dマップで学んだことを思い出して挑戦しよう！
    </p>
    <button class="quiz-start">スタート！</button>`;
  $('.quiz-start').addEventListener('click', () => {
    quizSet = buildQuizSet();
    quizIndex = 0;
    quizScore = 0;
    renderQuestion();
  });
}

function renderQuestion() {
  const q = quizSet[quizIndex];
  const body = $('#quiz-body');
  body.innerHTML = `
    <div class="quiz-progress">第 ${quizIndex + 1} 問 / 全 ${quizSet.length} 問　★正解 ${quizScore}</div>
    <div class="quiz-q">${q.q}</div>
    <div class="quiz-choices">
      ${q.choices.map((c, i) => `<button class="quiz-choice" data-i="${i}">${'ABCD'[i]}. ${c}</button>`).join('')}
    </div>
    <div id="quiz-fb"></div>`;

  body.querySelectorAll('.quiz-choice').forEach(btn => {
    btn.addEventListener('click', () => answer(parseInt(btn.dataset.i, 10)));
  });
}

function answer(i) {
  const q = quizSet[quizIndex];
  const correct = i === q.answer;
  if (correct) quizScore++;

  document.querySelectorAll('.quiz-choice').forEach((btn, j) => {
    btn.disabled = true;
    if (j === q.answer) btn.classList.add('correct');
    else if (j === i) btn.classList.add('wrong');
  });

  const fb = document.createElement('div');
  fb.className = `quiz-feedback ${correct ? 'ok' : 'ng'}`;
  fb.innerHTML = `
    <span class="fb-head">${correct ? '⭕ 正解！すごい！' : '❌ ざんねん…'}</span>
    ${q.note}`;
  $('#quiz-fb').appendChild(fb);

  const next = document.createElement('button');
  next.className = 'quiz-next';
  next.textContent = quizIndex < quizSet.length - 1 ? '次の問題へ ▶' : '結果を見る 🏆';
  next.addEventListener('click', () => {
    quizIndex++;
    if (quizIndex < quizSet.length) renderQuestion();
    else renderResult();
  });
  $('#quiz-fb').appendChild(next);
}

function renderResult() {
  const total = quizSet.length;
  const rate = quizScore / total;
  let msg, emoji;
  if (rate === 1)       { emoji = '🏆'; msg = 'パーフェクト！君は源平合戦はかせだ！'; }
  else if (rate >= 0.8) { emoji = '🎖️'; msg = 'すばらしい！あと少しで全問正解！'; }
  else if (rate >= 0.5) { emoji = '😊'; msg = 'いいね！3Dマップでもう一度ふり返ってみよう。'; }
  else                  { emoji = '💪'; msg = 'これから伸びるぞ！「ものがたりを見る」で復習してみよう。'; }

  $('#quiz-body').innerHTML = `
    <h2>${emoji} クイズ結果</h2>
    <div class="quiz-result-score">${quizScore} / ${total} 問正解</div>
    <p class="quiz-result-msg">${msg}</p>
    <button class="quiz-retry">もう一度挑戦する</button>`;
  $('.quiz-retry').addEventListener('click', () => {
    quizSet = buildQuizSet();
    quizIndex = 0;
    quizScore = 0;
    renderQuestion();
  });
}

// ===== イベントバインド =====
function bindUI() {
  $('#btn-prev').addEventListener('click', () => { stopPlay(); showEvent(Math.max(0, currentIndex - 1)); });
  $('#btn-next').addEventListener('click', () => { stopPlay(); showEvent(Math.min(EVENTS.length - 1, currentIndex + 1)); });
  $('#btn-play').addEventListener('click', () => { playTimer ? stopPlay() : startPlay(); });
  $('#btn-quiz').addEventListener('click', openQuiz);
  $('#btn-chars').addEventListener('click', openCharsList);

  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    modal.querySelector('.modal-close').addEventListener('click', () => modal.classList.add('hidden'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { stopPlay(); showEvent(Math.min(EVENTS.length - 1, currentIndex + 1)); }
    if (e.key === 'ArrowLeft')  { stopPlay(); showEvent(Math.max(0, currentIndex - 1)); }
    if (e.key === 'Escape') document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
  });
}

init();

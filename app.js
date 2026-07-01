// 수렵면허 기출문제 모의고사 앱
const LS_WRONG = 'hq_wrong_v1';
const LS_HISTORY = 'hq_history_v1';

let ALL_QUESTIONS = [];
let SUBJECTS = [];

const state = {
  view: 'home',
  exam: null,       // { ids, answers, idx, mode: 'exam'|'wrong', startedAt }
  reviewFilter: null,
};

const app = document.getElementById('app');

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function loadWrong() {
  try { return JSON.parse(localStorage.getItem(LS_WRONG)) || {}; }
  catch (e) { return {}; }
}
function saveWrong(w) { localStorage.setItem(LS_WRONG, JSON.stringify(w)); }

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(LS_HISTORY)) || []; }
  catch (e) { return []; }
}
function saveHistory(h) { localStorage.setItem(LS_HISTORY, JSON.stringify(h.slice(-30))); }

function qById(id) { return ALL_QUESTIONS.find(q => q.id === id); }

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function render() {
  app.innerHTML = '';
  const view = {
    home: renderHome,
    examSetup: renderExamSetup,
    examRun: renderExamRun,
    examResult: renderExamResult,
    wrongNotebook: renderWrongNotebook,
    browse: renderBrowse,
    stats: renderStats,
  }[state.view];
  app.appendChild(view());
  window.scrollTo(0, 0);
}

function header(title, onBack) {
  const wrap = el(`<div class="topbar"></div>`);
  if (onBack) {
    const b = el(`<button class="back">&larr;</button>`);
    b.onclick = onBack;
    wrap.appendChild(b);
  }
  wrap.appendChild(el(`<div class="title">${title}</div>`));
  return wrap;
}

// ---------- HOME ----------
function renderHome() {
  const wrap = el(`<div></div>`);
  wrap.appendChild(el(`
    <div class="header">
      <div class="brand">수렵면허 기출문제<span class="sub">모의고사 · 문제풀이 · 오답노트</span></div>
    </div>
  `));

  const wrong = loadWrong();
  const wrongCount = Object.keys(wrong).length;
  const history = loadHistory();
  const lastScore = history.length ? history[history.length - 1] : null;

  const statsCard = el(`
    <div class="card">
      <div class="grid-2">
        <div class="stat-box"><div class="num">${ALL_QUESTIONS.length}</div><div class="label">전체 문제 수</div></div>
        <div class="stat-box"><div class="num">${wrongCount}</div><div class="label">오답노트 문제 수</div></div>
      </div>
      ${lastScore ? `<p style="margin-top:12px;">최근 모의고사: <strong>${lastScore.correct}/${lastScore.total}</strong> (${Math.round(lastScore.correct / lastScore.total * 100)}점)</p>` : ''}
    </div>
  `);
  wrap.appendChild(statsCard);

  const menu = el(`<div class="stack"></div>`);

  const btnExam = el(`<button class="btn primary">📝 모의고사 시작하기</button>`);
  btnExam.onclick = () => { state.view = 'examSetup'; render(); };
  menu.appendChild(btnExam);

  const btnBrowse = el(`<button class="btn">📖 단원별 문제풀이 학습</button>`);
  btnBrowse.onclick = () => { state.view = 'browse'; state.reviewFilter = null; render(); };
  menu.appendChild(btnBrowse);

  const btnWrong = el(`<button class="btn">❌ 오답노트 (${wrongCount})</button>`);
  btnWrong.onclick = () => { state.view = 'wrongNotebook'; render(); };
  menu.appendChild(btnWrong);

  const btnStats = el(`<button class="btn ghost">📊 학습 기록 보기</button>`);
  btnStats.onclick = () => { state.view = 'stats'; render(); };
  menu.appendChild(btnStats);

  wrap.appendChild(menu);
  wrap.appendChild(el(`<div class="footer-note">환경부 수렵면허시험 기출문제 및 문제은행 기반 학습 자료입니다.</div>`));
  return wrap;
}

// ---------- EXAM SETUP ----------
function renderExamSetup() {
  const wrap = el(`<div></div>`);
  wrap.appendChild(header('모의고사 설정', () => { state.view = 'home'; render(); }));

  const selected = new Set(SUBJECTS);
  let count = 80;

  const card = el(`<div class="card"><h2>과목 선택</h2><p>포함할 과목을 선택하세요. 수렵도구는 응시하는 면허 종류에 맞게 선택하세요.</p></div>`);
  const rowsWrap = el(`<div class="stack"></div>`);
  SUBJECTS.forEach(subj => {
    const n = ALL_QUESTIONS.filter(q => q.subject === subj).length;
    const row = el(`
      <label class="check-row">
        <input type="checkbox" checked>
        <span>${subj}</span>
        <span class="count">${n}문항</span>
      </label>
    `);
    const cb = row.querySelector('input');
    cb.onchange = () => {
      if (cb.checked) selected.add(subj); else selected.delete(subj);
      updateMax();
    };
    rowsWrap.appendChild(row);
  });
  card.appendChild(rowsWrap);
  wrap.appendChild(card);

  const countCard = el(`
    <div class="card">
      <h2>문제 수</h2>
      <div class="number-field">
        <input type="number" min="4" step="1" id="countInput" value="80">
        <span style="color:var(--muted); font-size:13px;">문제 (실제 1종 시험은 80문항: 과목별 20문항)</span>
      </div>
      <div class="btn-row" style="margin-top:10px;">
        <button class="btn small" data-n="20">20문제</button>
        <button class="btn small" data-n="40">40문제</button>
        <button class="btn small" data-n="80">80문제(실전)</button>
      </div>
    </div>
  `);
  const countInput = countCard.querySelector('#countInput');
  countCard.querySelectorAll('button[data-n]').forEach(b => {
    b.onclick = () => { countInput.value = b.dataset.n; };
  });
  wrap.appendChild(countCard);

  function updateMax() {
    const max = ALL_QUESTIONS.filter(q => selected.has(q.subject)).length;
    countInput.max = max;
    if (Number(countInput.value) > max) countInput.value = max;
  }
  updateMax();

  const startBtn = el(`<button class="btn primary" style="margin-top:4px;">모의고사 시작</button>`);
  startBtn.onclick = () => {
    const pool = ALL_QUESTIONS.filter(q => selected.has(q.subject));
    if (pool.length === 0) { alert('과목을 하나 이상 선택하세요.'); return; }
    const n = Math.min(Number(countInput.value) || pool.length, pool.length);
    const ids = shuffle(pool).slice(0, n).map(q => q.id);
    startExam(ids, 'exam');
  };
  wrap.appendChild(startBtn);
  return wrap;
}

function startExam(ids, mode) {
  state.exam = { ids, answers: {}, idx: 0, mode, startedAt: Date.now() };
  state.view = 'examRun';
  render();
}

// ---------- EXAM RUN ----------
function renderExamRun() {
  const ex = state.exam;
  const wrap = el(`<div></div>`);
  const total = ex.ids.length;
  const answeredCount = Object.keys(ex.answers).length;

  wrap.appendChild(header(ex.mode === 'wrong' ? '오답노트 다시풀기' : '모의고사 진행중', () => {
    if (confirm('시험을 종료하고 나가시겠습니까? 진행상황은 저장되지 않습니다.')) { state.view = 'home'; render(); }
  }));

  const pct = Math.round((ex.idx + 1) / total * 100);
  wrap.appendChild(el(`<div class="progress-bar"><div class="fill" style="width:${pct}%"></div></div>`));

  const qid = ex.ids[ex.idx];
  const q = qById(qid);

  const card = el(`<div class="card"></div>`);
  card.appendChild(el(`
    <div class="q-meta">
      <span class="tag subject">${q.subject}</span>
      <span>${ex.idx + 1} / ${total}</span>
    </div>
  `));
  card.appendChild(el(`<div class="q-stem">${escapeHtml(q.stem)}</div>`));

  const choiceWrap = el(`<div></div>`);
  q.choices.forEach(c => {
    const row = el(`
      <div class="choice">
        <span class="idx">${c.idx}</span>
        <span>${escapeHtml(c.text)}</span>
      </div>
    `);
    if (ex.answers[qid] === c.idx) row.classList.add('selected');
    row.onclick = () => {
      ex.answers[qid] = c.idx;
      render();
    };
    choiceWrap.appendChild(row);
  });
  card.appendChild(choiceWrap);
  wrap.appendChild(card);

  // jump grid
  const grid = el(`<div class="jumpgrid"></div>`);
  ex.ids.forEach((id, i) => {
    const b = el(`<button>${i + 1}</button>`);
    if (i === ex.idx) b.classList.add('current');
    else if (ex.answers[id] != null) b.classList.add('answered');
    b.onclick = () => { ex.idx = i; render(); };
    grid.appendChild(b);
  });
  wrap.appendChild(grid);

  const navRow = el(`<div class="nav-row"></div>`);
  const prevBtn = el(`<button class="btn">이전</button>`);
  prevBtn.disabled = ex.idx === 0;
  prevBtn.onclick = () => { ex.idx--; render(); };
  navRow.appendChild(prevBtn);

  if (ex.idx < total - 1) {
    const nextBtn = el(`<button class="btn primary">다음</button>`);
    nextBtn.onclick = () => { ex.idx++; render(); };
    navRow.appendChild(nextBtn);
  } else {
    const submitBtn = el(`<button class="btn primary">채점하기 (${answeredCount}/${total} 답변)</button>`);
    submitBtn.onclick = () => {
      if (answeredCount < total) {
        if (!confirm(`아직 ${total - answeredCount}문제를 풀지 않았습니다. 그래도 채점하시겠습니까?`)) return;
      }
      finishExam();
    };
    navRow.appendChild(submitBtn);
  }
  wrap.appendChild(navRow);

  return wrap;
}

function finishExam() {
  const ex = state.exam;
  const wrong = loadWrong();
  let correct = 0;
  const subjectStats = {};
  ex.ids.forEach(id => {
    const q = qById(id);
    const given = ex.answers[id];
    const isCorrect = given === q.answer;
    if (!subjectStats[q.subject]) subjectStats[q.subject] = { correct: 0, total: 0 };
    subjectStats[q.subject].total++;
    if (isCorrect) {
      subjectStats[q.subject].correct++;
      correct++;
      if (ex.mode === 'wrong' && wrong[id]) {
        // answered correctly on retry: reduce count, remove if resolved
        wrong[id].count = Math.max(0, (wrong[id].count || 1) - 1);
        if (wrong[id].count <= 0) delete wrong[id];
      }
    } else {
      wrong[id] = wrong[id] || { count: 0, subject: q.subject };
      wrong[id].count = (wrong[id].count || 0) + 1;
      wrong[id].subject = q.subject;
    }
  });
  saveWrong(wrong);

  const history = loadHistory();
  history.push({ date: Date.now(), correct, total: ex.ids.length, mode: ex.mode, subjectStats });
  saveHistory(history);

  state.exam.result = { correct, total: ex.ids.length, subjectStats };
  state.view = 'examResult';
  render();
}

// ---------- EXAM RESULT ----------
function renderExamResult() {
  const ex = state.exam;
  const { correct, total, subjectStats } = ex.result;
  const pct = Math.round(correct / total * 100);
  const wrap = el(`<div></div>`);
  wrap.appendChild(header('채점 결과', () => { state.view = 'home'; render(); }));

  const scoreCard = el(`
    <div class="card result-score">
      <div class="big">${pct}점</div>
      <div class="desc">${correct} / ${total} 문제 정답</div>
    </div>
  `);
  wrap.appendChild(scoreCard);

  const subjCard = el(`<div class="card"><h2>과목별 결과</h2></div>`);
  Object.entries(subjectStats).forEach(([subj, s]) => {
    const p = Math.round(s.correct / s.total * 100);
    subjCard.appendChild(el(`
      <div class="subject-bar-row">
        <div class="name">${subj}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${p}%"></div></div>
        <div class="pct">${s.correct}/${s.total}</div>
      </div>
    `));
  });
  wrap.appendChild(subjCard);

  const wrongIds = ex.ids.filter(id => ex.answers[id] !== qById(id).answer);
  const reviewCard = el(`<div class="card"><h2>틀린 문제 (${wrongIds.length})</h2></div>`);
  if (wrongIds.length === 0) {
    reviewCard.appendChild(el(`<p>모두 정답입니다! 🎉</p>`));
  } else {
    wrongIds.forEach(id => reviewCard.appendChild(renderReviewItem(qById(id), ex.answers[id])));
  }
  wrap.appendChild(reviewCard);

  const btnRow = el(`<div class="stack"></div>`);
  if (wrongIds.length > 0) {
    const retryBtn = el(`<button class="btn primary">틀린 문제만 다시 풀기</button>`);
    retryBtn.onclick = () => startExam(shuffle(wrongIds), 'wrong');
    btnRow.appendChild(retryBtn);
  }
  const homeBtn = el(`<button class="btn">홈으로</button>`);
  homeBtn.onclick = () => { state.view = 'home'; render(); };
  btnRow.appendChild(homeBtn);
  wrap.appendChild(btnRow);

  return wrap;
}

function renderReviewItem(q, givenAnswer) {
  const item = el(`<div class="review-item"></div>`);
  item.appendChild(el(`<div class="q-meta"><span class="tag subject">${q.subject}</span></div>`));
  item.appendChild(el(`<div class="q-stem" style="font-size:15px;">${escapeHtml(q.stem)}</div>`));
  q.choices.forEach(c => {
    let cls = 'choice';
    if (c.idx === q.answer) cls += ' reveal-correct';
    else if (givenAnswer != null && c.idx === givenAnswer) cls += ' reveal-wrong';
    item.appendChild(el(`
      <div class="${cls}">
        <span class="idx">${c.idx}</span>
        <span>${escapeHtml(c.text)}</span>
      </div>
    `));
  });
  return item;
}

// ---------- WRONG NOTEBOOK ----------
function renderWrongNotebook() {
  const wrap = el(`<div></div>`);
  wrap.appendChild(header('오답노트', () => { state.view = 'home'; render(); }));

  const wrong = loadWrong();
  const ids = Object.keys(wrong).filter(id => qById(id));
  if (ids.length === 0) {
    wrap.appendChild(el(`
      <div class="empty-state">
        <div class="icon">🎯</div>
        <p>아직 틀린 문제가 없습니다.<br>모의고사를 풀면 틀린 문제가 여기에 모입니다.</p>
      </div>
    `));
    return wrap;
  }

  const bySubject = {};
  ids.forEach(id => {
    const subj = wrong[id].subject || qById(id).subject;
    (bySubject[subj] = bySubject[subj] || []).push(id);
  });

  const summary = el(`<div class="card"><div class="grid-2">
    <div class="stat-box"><div class="num">${ids.length}</div><div class="label">오답노트 문제</div></div>
    <div class="stat-box"><div class="num">${Object.keys(bySubject).length}</div><div class="label">관련 과목 수</div></div>
  </div></div>`);
  wrap.appendChild(summary);

  const retryAllBtn = el(`<button class="btn primary" style="margin-bottom:14px;">오답노트 전체 다시 풀기 (${ids.length}문제)</button>`);
  retryAllBtn.onclick = () => startExam(shuffle(ids), 'wrong');
  wrap.appendChild(retryAllBtn);

  Object.entries(bySubject).forEach(([subj, subIds]) => {
    const card = el(`<div class="card"></div>`);
    card.appendChild(el(`<h2>${subj} <span style="color:var(--muted); font-weight:400; font-size:14px;">(${subIds.length}문제)</span></h2>`));
    const retrySubjBtn = el(`<button class="btn small" style="margin-bottom:10px;">이 과목만 다시 풀기</button>`);
    retrySubjBtn.onclick = () => startExam(shuffle(subIds), 'wrong');
    card.appendChild(retrySubjBtn);

    subIds.forEach(id => {
      const q = qById(id);
      const row = el(`
        <div class="review-item">
          <div class="q-meta">
            <span class="tag">틀린 횟수 ${wrong[id].count}</span>
          </div>
          <div class="q-stem" style="font-size:14px; margin-bottom:8px;">${escapeHtml(q.stem)}</div>
        </div>
      `);
      const toggleBtn = el(`<button class="btn small ghost">정답 보기</button>`);
      let shown = false;
      const answerBox = el(`<div style="display:none; margin-top:8px;"></div>`);
      q.choices.forEach(c => {
        const cls = c.idx === q.answer ? 'choice reveal-correct' : 'choice';
        answerBox.appendChild(el(`<div class="${cls}"><span class="idx">${c.idx}</span><span>${escapeHtml(c.text)}</span></div>`));
      });
      toggleBtn.onclick = () => {
        shown = !shown;
        answerBox.style.display = shown ? 'block' : 'none';
        toggleBtn.textContent = shown ? '정답 숨기기' : '정답 보기';
      };
      row.appendChild(toggleBtn);
      row.appendChild(answerBox);

      const removeBtn = el(`<button class="btn small ghost" style="color:var(--danger); margin-left:8px;">오답노트에서 제거</button>`);
      removeBtn.onclick = () => {
        const w = loadWrong();
        delete w[id];
        saveWrong(w);
        render();
      };
      row.appendChild(removeBtn);

      card.appendChild(row);
    });
    wrap.appendChild(card);
  });

  return wrap;
}

// ---------- BROWSE / STUDY MODE ----------
function renderBrowse() {
  const wrap = el(`<div></div>`);
  wrap.appendChild(header('단원별 문제풀이 학습', () => { state.view = 'home'; render(); }));
  wrap.appendChild(el(`<p>정답과 보기를 바로 확인하며 학습할 수 있습니다.</p>`));

  const chipRow = el(`<div class="chip-row"></div>`);
  const allChip = el(`<div class="filter-chip ${state.reviewFilter === null ? 'active' : ''}">전체</div>`);
  allChip.onclick = () => { state.reviewFilter = null; render(); };
  chipRow.appendChild(allChip);
  SUBJECTS.forEach(subj => {
    const chip = el(`<div class="filter-chip ${state.reviewFilter === subj ? 'active' : ''}">${subj}</div>`);
    chip.onclick = () => { state.reviewFilter = subj; render(); };
    chipRow.appendChild(chip);
  });
  wrap.appendChild(chipRow);

  const pool = state.reviewFilter ? ALL_QUESTIONS.filter(q => q.subject === state.reviewFilter) : ALL_QUESTIONS;
  wrap.appendChild(el(`<p>${pool.length}문제</p>`));

  const listWrap = el(`<div></div>`);
  const PAGE_SIZE = 30;
  let shown = PAGE_SIZE;

  function renderList() {
    listWrap.innerHTML = '';
    pool.slice(0, shown).forEach(q => {
      const card = el(`<div class="card"></div>`);
      card.appendChild(el(`<div class="q-meta"><span class="tag subject">${q.subject}</span></div>`));
      card.appendChild(el(`<div class="q-stem" style="font-size:15px;">${escapeHtml(q.stem)}</div>`));
      const choiceWrap = el(`<div></div>`);
      let revealed = false;
      q.choices.forEach(c => {
        const row = el(`<div class="choice"><span class="idx">${c.idx}</span><span>${escapeHtml(c.text)}</span></div>`);
        choiceWrap.appendChild(row);
      });
      const toggleBtn = el(`<button class="btn small">정답 확인</button>`);
      toggleBtn.onclick = () => {
        revealed = !revealed;
        [...choiceWrap.children].forEach((row, i) => {
          row.classList.toggle('reveal-correct', revealed && q.choices[i].idx === q.answer);
        });
        toggleBtn.textContent = revealed ? '정답 숨기기' : '정답 확인';
      };
      card.appendChild(choiceWrap);
      card.appendChild(toggleBtn);
      listWrap.appendChild(card);
    });
    if (shown < pool.length) {
      const moreBtn = el(`<button class="btn">더 보기 (${pool.length - shown}문제 남음)</button>`);
      moreBtn.onclick = () => { shown += PAGE_SIZE; renderList(); };
      listWrap.appendChild(moreBtn);
    }
  }
  renderList();
  wrap.appendChild(listWrap);
  return wrap;
}

// ---------- STATS ----------
function renderStats() {
  const wrap = el(`<div></div>`);
  wrap.appendChild(header('학습 기록', () => { state.view = 'home'; render(); }));
  const history = loadHistory();
  if (history.length === 0) {
    wrap.appendChild(el(`<div class="empty-state"><div class="icon">📊</div><p>아직 모의고사 기록이 없습니다.</p></div>`));
    return wrap;
  }
  const totalAttempts = history.length;
  const avgScore = Math.round(history.reduce((a, h) => a + h.correct / h.total, 0) / totalAttempts * 100);
  wrap.appendChild(el(`
    <div class="card">
      <div class="grid-2">
        <div class="stat-box"><div class="num">${totalAttempts}</div><div class="label">모의고사 응시 횟수</div></div>
        <div class="stat-box"><div class="num">${avgScore}점</div><div class="label">평균 점수</div></div>
      </div>
    </div>
  `));
  const listCard = el(`<div class="card"><h2>최근 기록</h2></div>`);
  history.slice().reverse().slice(0, 20).forEach(h => {
    const pct = Math.round(h.correct / h.total * 100);
    const d = new Date(h.date);
    const dateStr = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    listCard.appendChild(el(`
      <div class="subject-bar-row">
        <div class="name">${dateStr} ${h.mode === 'wrong' ? '(오답)' : ''}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <div class="pct">${h.correct}/${h.total}</div>
      </div>
    `));
  });
  wrap.appendChild(listCard);
  return wrap;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

// ---------- INIT ----------
async function init() {
  app.innerHTML = '<div class="empty-state"><p>문제를 불러오는 중...</p></div>';
  try {
    const res = await fetch('data/questions.json');
    ALL_QUESTIONS = await res.json();
    SUBJECTS = [...new Set(ALL_QUESTIONS.map(q => q.subject))];
    render();
  } catch (e) {
    app.innerHTML = `<div class="empty-state"><p>문제 데이터를 불러오지 못했습니다.<br>${e}</p></div>`;
  }
}
init();

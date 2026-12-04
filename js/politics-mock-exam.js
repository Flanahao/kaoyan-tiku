/* 考研政治模考计时、自动判分（单选1分/多选2分，总分50分）与右侧答题卡模块 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PoliticsMockExam = api;
})(typeof window !== 'undefined' ? window : null, function (global) {
  'use strict';

  var STORAGE_SUFFIX = 'kaoyan_politics_mock_records_v1';
  var PRESET_MINUTES = [35, 40, 45];
  var DEFAULT_MINUTES = 45;
  var MAX_RECORDS_PER_CHAPTER = 15;

  var sessions = {}; // chapterId -> { status, selectedMinutes, durationSec, remainingSec, deadlineMs, pausedRemainingSec, answers, result, timedOut }
  var renderedKey = '';
  var tickTimer = null;
  var ctx = {
    subjectId: '',
    chapter: null,
    current: 0,
    navButtons: null,
    switchTo: null,
    setSolutionVisible: null,
    userStoragePrefix: null
  };

  function getPrefix() {
    try {
      if (typeof ctx.userStoragePrefix === 'function') {
        var p = ctx.userStoragePrefix();
        if (typeof p === 'string') return p;
      }
      if (global && typeof global.userStoragePrefix === 'function') {
        var gp = global.userStoragePrefix();
        if (typeof gp === 'string') return gp;
      }
    } catch (e) {}
    return 'user_guest_';
  }

  function storageKey() {
    return getPrefix() + STORAGE_SUFFIX;
  }

  function getStorage() {
    try {
      return global && global.localStorage ? global.localStorage : null;
    } catch (e) {
      return null;
    }
  }

  function normalizeSelection(value) {
    if (global && global.PoliticsGrading && typeof global.PoliticsGrading.normalizeAnswer === 'function') {
      return global.PoliticsGrading.normalizeAnswer(value);
    }
    if (value == null) return '';
    var raw = (Array.isArray(value) ? value.join('') : String(value)).trim().toUpperCase();
    if (/[E-Z]/.test(raw)) return '';
    var letters = raw.match(/[A-D]/g) || [];
    return Array.from(new Set(letters)).sort().join('');
  }

  function getQuestionPoints(q) {
    return q && q.type === 'multi' ? 2 : 1;
  }

  function computeMaxScore(questions) {
    if (!Array.isArray(questions)) return 0;
    var sum = 0;
    for (var i = 0; i < questions.length; i++) {
      sum += getQuestionPoints(questions[i]);
    }
    return sum;
  }

  function gradeExamPaper(questions, answersMap) {
    var list = Array.isArray(questions) ? questions : [];
    var answers = answersMap && typeof answersMap === 'object' ? answersMap : {};

    var score = 0;
    var maxScore = 0;
    var singleCorrect = 0;
    var singleTotal = 0;
    var singleScore = 0;
    var singleMax = 0;
    var multiCorrect = 0;
    var multiTotal = 0;
    var multiScore = 0;
    var multiMax = 0;
    var correctCount = 0;
    var wrongCount = 0;
    var unansweredCount = 0;
    var items = [];

    for (var i = 0; i < list.length; i++) {
      var q = list[i] || {};
      var isMulti = q.type === 'multi';
      var pts = getQuestionPoints(q);
      maxScore += pts;
      if (isMulti) {
        multiTotal++;
        multiMax += pts;
      } else {
        singleTotal++;
        singleMax += pts;
      }

      var rawChoice = answers[i] !== undefined ? answers[i] : answers[String(i)];
      var chosen = normalizeSelection(rawChoice);
      var correct = normalizeSelection(q.answer);
      var status = 'unanswered';
      var earned = 0;

      if (!chosen) {
        status = 'unanswered';
        unansweredCount++;
      } else if (correct && chosen === correct) {
        status = 'correct';
        earned = pts;
        score += pts;
        correctCount++;
        if (isMulti) {
          multiCorrect++;
          multiScore += pts;
        } else {
          singleCorrect++;
          singleScore += pts;
        }
      } else {
        status = 'wrong';
        wrongCount++;
      }

      items.push({
        idx: i,
        no: q.no || (i + 1),
        type: isMulti ? 'multi' : 'single',
        pts: pts,
        chosen: chosen,
        correct: correct,
        status: status,
        earned: earned
      });
    }

    return {
      score: score,
      maxScore: maxScore,
      singleCorrect: singleCorrect,
      singleTotal: singleTotal,
      singleScore: singleScore,
      singleMax: singleMax,
      multiCorrect: multiCorrect,
      multiTotal: multiTotal,
      multiScore: multiScore,
      multiMax: multiMax,
      correctCount: correctCount,
      wrongCount: wrongCount,
      unansweredCount: unansweredCount,
      items: items
    };
  }

  function formatMMSS(totalSec) {
    var sec = Math.max(0, Math.floor(Number(totalSec) || 0));
    var mins = Math.floor(sec / 60);
    var rem = sec % 60;
    return String(mins).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
  }

  function formatDateTime(ts) {
    var d = new Date(ts || Date.now());
    if (Number.isNaN(d.getTime())) return '';
    return (
      String(d.getMonth() + 1).padStart(2, '0') + '/' +
      String(d.getDate()).padStart(2, '0') + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0')
    );
  }

  function readAllRecords() {
    var store = getStorage();
    if (!store) return {};
    try {
      var raw = store.getItem(storageKey());
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeAllRecords(all) {
    var store = getStorage();
    if (!store) return;
    try {
      store.setItem(storageKey(), JSON.stringify(all));
    } catch (e) {
      console.warn('[politics-mock-exam] failed to persist records', e);
    }
  }

  function getChapterRecords(chapterId) {
    if (!chapterId) return [];
    var all = readAllRecords();
    return Array.isArray(all[chapterId]) ? all[chapterId] : [];
  }

  function saveChapterRecord(chapterId, record) {
    if (!chapterId) return;
    var all = readAllRecords();
    var list = Array.isArray(all[chapterId]) ? all[chapterId].slice() : [];
    list.unshift(record);
    if (list.length > MAX_RECORDS_PER_CHAPTER) {
      list = list.slice(0, MAX_RECORDS_PER_CHAPTER);
    }
    all[chapterId] = list;
    writeAllRecords(all);
  }

  function clearChapterRecords(chapterId) {
    if (!chapterId) return;
    var all = readAllRecords();
    delete all[chapterId];
    writeAllRecords(all);
  }

  function getDefaultMinutes(chapter) {
    if (!chapter || !Array.isArray(chapter.questions)) return DEFAULT_MINUTES;
    var total = chapter.questions.length;
    if (total === 33) return DEFAULT_MINUTES;
    return Math.max(10, Math.min(60, Math.round(total * 1.2)));
  }

  function getSession(chapter) {
    var chId = chapter ? chapter.id : '';
    if (!chId) return null;
    if (!sessions[chId]) {
      var mins = getDefaultMinutes(chapter);
      sessions[chId] = {
        status: 'idle',
        selectedMinutes: mins,
        durationSec: mins * 60,
        remainingSec: mins * 60,
        deadlineMs: 0,
        pausedRemainingSec: mins * 60,
        answers: {},
        result: null,
        timedOut: false
      };
    }
    return sessions[chId];
  }

  function isPoliticsTextChapter(subjectId, chapter) {
    return subjectId === 'politics' &&
      chapter &&
      chapter.wb === '27模拟卷' &&
      Array.isArray(chapter.questions) &&
      chapter.questions.length > 0;
  }

  function isExamRunning(chapterId) {
    var s = chapterId ? sessions[chapterId] : null;
    return Boolean(s && s.status === 'running');
  }

  function ensurePanelElement() {
    if (typeof document === 'undefined') return null;
    var sidebar = document.getElementById('practiceSidebar') || document.querySelector('.sidebar-right');
    if (!sidebar) return null;
    var panel = document.getElementById('politicsMockExamPanel');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'politicsMockExamPanel';
      panel.className = 'politics-mock-exam-card';
      panel.setAttribute('aria-label', '政治模考计时与自动批改答题卡');
      panel.hidden = true;
      var qnavContainer = document.getElementById('qnavContainer');
      if (qnavContainer && qnavContainer.parentNode === sidebar) {
        sidebar.insertBefore(panel, qnavContainer.nextSibling);
      } else {
        sidebar.appendChild(panel);
      }
    }
    return panel;
  }

  function stopInterval() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function startInterval() {
    stopInterval();
    tickTimer = setInterval(function () {
      var ch = ctx.chapter;
      if (!isPoliticsTextChapter(ctx.subjectId, ch)) {
        stopInterval();
        return;
      }
      var sess = getSession(ch);
      if (!sess || sess.status !== 'running') {
        stopInterval();
        return;
      }
      var rem = Math.max(0, Math.ceil((sess.deadlineMs - Date.now()) / 1000));
      sess.remainingSec = rem;
      updateCountdownDom(sess);
      if (rem <= 0) {
        finishExam(ch, true);
      }
    }, 1000);
  }

  function pauseAllRunningExcept(activeChapterId) {
    Object.keys(sessions).forEach(function (chId) {
      if (chId === activeChapterId) return;
      var s = sessions[chId];
      if (s && s.status === 'running' && s.deadlineMs > 0) {
        s.pausedRemainingSec = Math.max(0, Math.ceil((s.deadlineMs - Date.now()) / 1000));
        s.remainingSec = s.pausedRemainingSec;
        s.deadlineMs = 0;
      }
    });
  }

  function updateCountdownDom(sess) {
    var box = typeof document !== 'undefined' ? document.querySelector('#politicsMockExamPanel .pm-countdown-box') : null;
    var val = typeof document !== 'undefined' ? document.querySelector('#politicsMockExamPanel .pm-countdown-val') : null;
    if (!box || !val) return;
    val.textContent = formatMMSS(sess.remainingSec);
    box.classList.toggle('is-danger', sess.remainingSec > 0 && sess.remainingSec <= 60);
    box.classList.toggle('is-warn', sess.remainingSec > 60 && sess.remainingSec <= 300);
  }

  function countAnswered(answersMap) {
    var count = 0;
    Object.keys(answersMap || {}).forEach(function (k) {
      if (normalizeSelection(answersMap[k])) count++;
    });
    return count;
  }

  function updateNavAnsweredDots() {
    if (typeof document === 'undefined') return;
    var ch = ctx.chapter;
    var btns = document.querySelectorAll('#qnav button');
    if (!btns || !btns.length) return;
    var sess = isPoliticsTextChapter(ctx.subjectId, ch) ? getSession(ch) : null;
    var isRunning = Boolean(sess && sess.status === 'running');
    btns.forEach(function (btn, idx) {
      var hasAns = isRunning && Boolean(normalizeSelection(sess.answers[idx]));
      btn.classList.toggle('mock-answered', hasAns);
    });
  }

  function updateAnsweredStatDom() {
    var el = typeof document !== 'undefined' ? document.querySelector('#politicsMockExamPanel .pm-answered-stat') : null;
    var ch = ctx.chapter;
    if (!el || !ch) return;
    var sess = getSession(ch);
    if (!sess) return;
    el.textContent = '已答 ' + countAnswered(sess.answers) + '/' + ch.questions.length + ' 题';
  }

  function escapeText(str) {
    if (global && typeof global.escapeHtml === 'function') return global.escapeHtml(str);
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderHistorySection(chapterId) {
    var records = getChapterRecords(chapterId);
    if (!records.length) return '';
    var rowsHtml = records.slice(0, 5).map(function (rec, idx) {
      var canOpen = rec && rec.answers && typeof rec.answers === 'object';
      return (
        '<div class="pm-history-row">' +
          '<span>' + escapeText(formatDateTime(rec.ts)) + '</span>' +
          '<span><strong class="pm-history-score">' + rec.score + '/' + rec.maxScore + '分</strong> · ' + formatMMSS(rec.elapsedSec) + '</span>' +
          (canOpen ? '<button type="button" class="pm-history-view-btn" data-record-idx="' + idx + '">查看</button>' : '') +
        '</div>'
      );
    }).join('');

    return (
      '<div class="pm-history-box">' +
        '<div class="pm-history-head">' +
          '<span>历史得分与用时（' + records.length + '次）</span>' +
          '<button type="button" class="pm-history-clear" title="清空当前试卷记录">清空</button>' +
        '</div>' +
        '<div class="pm-history-list">' + rowsHtml + '</div>' +
      '</div>'
    );
  }

  function updateFinishedCurrentRing(panel) {
    if (!panel) return;
    panel.querySelectorAll('.pm-circle-btn').forEach(function (btn) {
      btn.classList.toggle('is-current', parseInt(btn.dataset.qidx, 10) === ctx.current);
    });
  }

  function renderPanel(forceRender) {
    var panel = ensurePanelElement();
    var sidebar = typeof document !== 'undefined'
      ? (document.getElementById('practiceSidebar') || document.querySelector('.sidebar-right'))
      : null;
    if (!panel || !sidebar) return;

    var ch = ctx.chapter;
    if (!isPoliticsTextChapter(ctx.subjectId, ch)) {
      sidebar.classList.remove('politics-sidebar-compact');
      panel.hidden = true;
      renderedKey = '';
      stopInterval();
      return;
    }

    sidebar.classList.add('politics-sidebar-compact');
    panel.hidden = false;

    var sess = getSession(ch);
    var nextKey = ch.id + ':' + sess.status;
    if (!forceRender && renderedKey === nextKey && panel.childNodes.length > 0) {
      if (sess.status === 'running') {
        updateCountdownDom(sess);
        updateAnsweredStatDom();
        updateNavAnsweredDots();
        return;
      }
      if (sess.status === 'finished') {
        updateFinishedCurrentRing(panel);
        updateNavAnsweredDots();
        return;
      }
    }
    renderedKey = nextKey;

    var maxScore = computeMaxScore(ch.questions);
    var totalQ = ch.questions.length;

    if (sess.status === 'idle') {
      stopInterval();
      var presetsHtml = PRESET_MINUTES.map(function (m) {
        var activeCls = Number(sess.selectedMinutes) === m ? ' is-active' : '';
        return '<button type="button" class="pm-preset-btn' + activeCls + '" data-mins="' + m + '">' + m + '分</button>';
      }).join('');

      panel.innerHTML =
        '<div class="pm-head">' +
          '<span class="pm-title">⏱️ 模考计时</span>' +
          '<span class="pm-score-rule">满分 ' + maxScore + '分</span>' +
        '</div>' +
        '<div class="pm-duration-row">' +
          presetsHtml +
          '<label class="pm-custom-wrap" title="自定义倒计时分钟数">' +
            '<input type="number" class="pm-custom-input" min="1" max="180" value="' + sess.selectedMinutes + '" aria-label="倒计时分钟数">分' +
          '</label>' +
        '</div>' +
        '<div class="pm-sub-hint">单选 1分/题 · 多选 2分/题（共 ' + totalQ + ' 题）</div>' +
        '<button type="button" class="pm-start-btn">开始作答</button>' +
        renderHistorySection(ch.id);

      panel.querySelectorAll('.pm-preset-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var m = Math.max(1, Math.min(180, parseInt(btn.dataset.mins, 10) || DEFAULT_MINUTES));
          sess.selectedMinutes = m;
          sess.durationSec = m * 60;
          sess.remainingSec = m * 60;
          renderPanel(true);
        });
      });

      var customInput = panel.querySelector('.pm-custom-input');
      if (customInput) {
        customInput.addEventListener('keydown', function (event) {
          event.stopPropagation();
        });
        customInput.addEventListener('change', function () {
          var m = Math.max(1, Math.min(180, parseInt(customInput.value, 10) || DEFAULT_MINUTES));
          sess.selectedMinutes = m;
          sess.durationSec = m * 60;
          sess.remainingSec = m * 60;
          renderPanel(true);
        });
      }

      var startBtn = panel.querySelector('.pm-start-btn');
      if (startBtn) {
        startBtn.addEventListener('click', function () {
          startExam(ch);
        });
      }

      bindHistoryEvents(panel, ch);
      updateNavAnsweredDots();
      return;
    }

    if (sess.status === 'running') {
      if (!sess.deadlineMs) {
        var resumeSec = sess.pausedRemainingSec != null ? sess.pausedRemainingSec : sess.remainingSec;
        sess.deadlineMs = Date.now() + resumeSec * 1000;
      }
      sess.remainingSec = Math.max(0, Math.ceil((sess.deadlineMs - Date.now()) / 1000));

      panel.innerHTML =
        '<div class="pm-running-top">' +
          '<span class="pm-live-badge"><span class="pm-live-dot"></span>模考作答中</span>' +
          '<span class="pm-answered-stat">已答 ' + countAnswered(sess.answers) + '/' + totalQ + ' 题</span>' +
        '</div>' +
        '<div class="pm-countdown-box">' +
          '<div class="pm-countdown-val">' + formatMMSS(sess.remainingSec) + '</div>' +
          '<div class="pm-countdown-sub">总分 ' + maxScore + '分（单选1分 · 多选2分）</div>' +
        '</div>' +
        '<div class="pm-running-actions">' +
          '<button type="button" class="pm-finish-btn">结束交卷</button>' +
          '<button type="button" class="pm-cancel-btn">取消</button>' +
        '</div>';

      updateCountdownDom(sess);
      startInterval();
      updateNavAnsweredDots();

      panel.querySelector('.pm-finish-btn').addEventListener('click', function () {
        finishExam(ch, false);
      });
      panel.querySelector('.pm-cancel-btn').addEventListener('click', function () {
        cancelExam(ch);
      });
      return;
    }

    if (sess.status === 'finished' && sess.result) {
      stopInterval();
      var res = sess.result;
      var elapsed = res.elapsedSec != null ? res.elapsedSec : Math.max(1, sess.durationSec - sess.remainingSec);
      var ribbonText = sess.timedOut ? '⏰ 时间到 · 自动交卷' : '🎉 恭喜你完成';

      var gridHtml = res.items.map(function (it) {
        var statusCls = 'is-' + it.status;
        var activeCls = it.idx === ctx.current ? ' is-current' : '';
        return (
          '<button type="button" class="pm-circle-btn ' + statusCls + activeCls + '" data-qidx="' + it.idx + '" title="第' + it.no + '题（' + (it.status === 'correct' ? '答对' : it.status === 'wrong' ? '答错' : '未答') + '）">' +
            (it.idx + 1) +
          '</button>'
        );
      }).join('');

      panel.innerHTML =
        '<div class="pm-result-banner">' +
          '<div class="pm-ribbon-wrap"><span class="pm-ribbon">' + ribbonText + '</span></div>' +
          '<div class="pm-metrics-card">' +
            '<div class="pm-metric">' +
              '<div class="pm-metric-val">' + res.score + '<span class="pm-unit">分</span></div>' +
              '<div class="pm-metric-label">我的得分</div>' +
              '<div class="pm-metric-sub">单' + res.singleCorrect + '/' + res.singleTotal + ' · 多' + res.multiCorrect + '/' + res.multiTotal + '</div>' +
            '</div>' +
            '<div class="pm-metric">' +
              '<div class="pm-metric-val">' + formatMMSS(elapsed) + '</div>' +
              '<div class="pm-metric-label">作答用时</div>' +
              '<div class="pm-metric-sub">满分 ' + res.maxScore + '分</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pm-sheet-header">' +
          '<span class="pm-sheet-title">答题卡</span>' +
          '<span class="pm-sheet-tips">Tips: 点击题号查看解析</span>' +
        '</div>' +
        '<div class="pm-legend">' +
          '<span class="pm-legend-item"><i class="pm-dot wrong"></i>答错 ' + res.wrongCount + '</span>' +
          '<span class="pm-legend-item"><i class="pm-dot correct"></i>答对 ' + res.correctCount + '</span>' +
          '<span class="pm-legend-item"><i class="pm-dot unanswered"></i>未答 ' + res.unansweredCount + '</span>' +
        '</div>' +
        '<div class="pm-answer-grid">' + gridHtml + '</div>' +
        '<div class="pm-result-actions">' +
          '<button type="button" class="pm-btn-review">题目解析</button>' +
          '<button type="button" class="pm-btn-retry">重新答题</button>' +
        '</div>' +
        renderHistorySection(ch.id);

      panel.querySelectorAll('.pm-circle-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var qIdx = parseInt(btn.dataset.qidx, 10);
          jumpToQuestionWithSolution(qIdx);
        });
      });

      panel.querySelector('.pm-btn-review').addEventListener('click', function () {
        var firstWrong = res.items.find(function (it) { return it.status === 'wrong'; });
        var firstUnanswered = res.items.find(function (it) { return it.status === 'unanswered'; });
        var targetIdx = firstWrong ? firstWrong.idx : (firstUnanswered ? firstUnanswered.idx : 0);
        jumpToQuestionWithSolution(targetIdx);
      });

      panel.querySelector('.pm-btn-retry').addEventListener('click', function () {
        retryExam(ch);
      });

      bindHistoryEvents(panel, ch);
      updateNavAnsweredDots();
    }
  }

  function bindHistoryEvents(panel, ch) {
    panel.querySelectorAll('.pm-history-view-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rIdx = parseInt(btn.dataset.recordIdx, 10);
        var records = getChapterRecords(ch.id);
        var rec = records[rIdx];
        if (!rec) return;
        var sess = getSession(ch);
        sess.status = 'finished';
        sess.durationSec = rec.durationSec || sess.durationSec;
        sess.remainingSec = Math.max(0, sess.durationSec - (rec.elapsedSec || 0));
        sess.answers = rec.answers || {};
        sess.timedOut = Boolean(rec.timedOut);
        var computed = gradeExamPaper(ch.questions, sess.answers);
        computed.elapsedSec = rec.elapsedSec || 0;
        sess.result = computed;
        renderPanel(true);
        refreshCurrentQuestionCard();
      });
    });

    var clearBtn = panel.querySelector('.pm-history-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        clearChapterRecords(ch.id);
        renderPanel(true);
      });
    }
  }

  function jumpToQuestionWithSolution(qIdx) {
    if (typeof ctx.switchTo === 'function') {
      ctx.switchTo(qIdx);
    }
    if (typeof ctx.setSolutionVisible === 'function') {
      ctx.setSolutionVisible(true);
    }
  }

  function refreshCurrentQuestionCard() {
    if (typeof ctx.switchTo === 'function') {
      ctx.switchTo(ctx.current);
    }
  }

  function scrollPanelIntoView() {
    try {
      var panelEl = typeof document !== 'undefined' ? document.getElementById('politicsMockExamPanel') : null;
      if (panelEl && typeof panelEl.scrollIntoView === 'function') {
        panelEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (e) {}
  }

  function startExam(ch) {
    if (!ch) return;
    var sess = getSession(ch);
    pauseAllRunningExcept(ch.id);
    sess.status = 'running';
    sess.durationSec = Math.max(60, (sess.selectedMinutes || DEFAULT_MINUTES) * 60);
    sess.remainingSec = sess.durationSec;
    sess.pausedRemainingSec = sess.durationSec;
    sess.deadlineMs = Date.now() + sess.durationSec * 1000;
    sess.answers = {};
    sess.result = null;
    sess.timedOut = false;

    if (typeof ctx.setSolutionVisible === 'function') {
      ctx.setSolutionVisible(false);
    }
    if (typeof ctx.switchTo === 'function') {
      ctx.switchTo(0);
    }
    renderPanel(true);
  }

  function cancelExam(ch) {
    if (!ch) return;
    stopInterval();
    var sess = getSession(ch);
    sess.status = 'idle';
    sess.deadlineMs = 0;
    sess.remainingSec = sess.durationSec;
    sess.pausedRemainingSec = sess.durationSec;
    sess.answers = {};
    sess.result = null;
    sess.timedOut = false;
    renderPanel(true);
    refreshCurrentQuestionCard();
  }

  function finishExam(ch, timedOut) {
    if (!ch) return;
    stopInterval();
    var sess = getSession(ch);
    if (!sess || sess.status !== 'running') return;

    var rem = timedOut
      ? 0
      : Math.max(0, Math.ceil(((sess.deadlineMs || Date.now()) - Date.now()) / 1000));
    sess.remainingSec = rem;
    sess.deadlineMs = 0;

    var elapsedSec = timedOut
      ? sess.durationSec
      : Math.max(1, Math.min(sess.durationSec, sess.durationSec - rem));

    var graded = gradeExamPaper(ch.questions, sess.answers);
    graded.elapsedSec = elapsedSec;

    sess.status = 'finished';
    sess.timedOut = Boolean(timedOut);
    sess.result = graded;

    saveChapterRecord(ch.id, {
      ts: Date.now(),
      score: graded.score,
      maxScore: graded.maxScore,
      singleCorrect: graded.singleCorrect,
      singleTotal: graded.singleTotal,
      multiCorrect: graded.multiCorrect,
      multiTotal: graded.multiTotal,
      correctCount: graded.correctCount,
      wrongCount: graded.wrongCount,
      unansweredCount: graded.unansweredCount,
      elapsedSec: elapsedSec,
      durationSec: sess.durationSec,
      timedOut: Boolean(timedOut),
      answers: Object.assign({}, sess.answers)
    });

    renderPanel(true);
    refreshCurrentQuestionCard();
    scrollPanelIntoView();
  }

  function retryExam(ch) {
    if (!ch) return;
    stopInterval();
    var sess = getSession(ch);
    sess.status = 'idle';
    sess.deadlineMs = 0;
    sess.remainingSec = sess.durationSec;
    sess.pausedRemainingSec = sess.durationSec;
    sess.answers = {};
    sess.result = null;
    sess.timedOut = false;
    if (typeof ctx.setSolutionVisible === 'function') {
      ctx.setSolutionVisible(false);
    }
    if (typeof ctx.switchTo === 'function') {
      ctx.switchTo(0);
    }
    renderPanel(true);
  }

  function applyChoicesSelectionToCard(card, chosenStr) {
    var set = new Set((chosenStr || '').split(''));
    card.querySelectorAll('.q-choice-item').forEach(function (el) {
      el.classList.toggle('is-selected', set.has(el.dataset.choice));
    });
  }

  function onRenderQuestion(card, q, idx, ch) {
    if (!card || !q || !ch || !isPoliticsTextChapter(ctx.subjectId, ch)) return;
    var sess = getSession(ch);
    if (!sess) return;

    var choicesEl = card.querySelector('.q-choices');
    if (!choicesEl) return;

    if (sess.status === 'running') {
      var saved = normalizeSelection(sess.answers[idx]);
      applyChoicesSelectionToCard(card, saved);

      // 在选项切换与批改清零之后同步当前题目的已选字母
      choicesEl.addEventListener('click', function (event) {
        var item = event.target && event.target.closest ? event.target.closest('.q-choice-item') : null;
        if (!item || !choicesEl.contains(item)) return;
        var sel = typeof window !== 'undefined' && window.getSelection ? window.getSelection() : null;
        if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;

        var chosen = Array.from(
          choicesEl.querySelectorAll('.q-choice-item.is-selected'),
          function (el) { return el.dataset.choice; }
        );
        var normalized = normalizeSelection(chosen);
        if (normalized) {
          sess.answers[idx] = normalized;
        } else {
          delete sess.answers[idx];
        }
        updateAnsweredStatDom();
        updateNavAnsweredDots();
      });
      return;
    }

    if (sess.status === 'finished' && sess.result && sess.result.items[idx]) {
      var itemRes = sess.result.items[idx];
      applyChoicesSelectionToCard(card, itemRes.chosen);

      var correctSet = new Set((itemRes.correct || '').split(''));
      var chosenSet = new Set((itemRes.chosen || '').split(''));
      card.querySelectorAll('.q-choice-item').forEach(function (el) {
        var key = el.dataset.choice;
        el.classList.remove('politics-grade-correct-choice', 'politics-grade-wrong-choice');
        if (correctSet.has(key)) {
          el.classList.add('politics-grade-correct-choice');
        } else if (chosenSet.has(key)) {
          el.classList.add('politics-grade-wrong-choice');
        }
      });

      var resultEl = card.querySelector('.politics-grade-result');
      if (resultEl) {
        if (itemRes.status === 'correct') {
          resultEl.dataset.status = 'correct';
          resultEl.textContent = '✅ 模考答对 (+' + itemRes.pts + '分)';
        } else if (itemRes.status === 'wrong') {
          resultEl.dataset.status = 'incorrect';
          resultEl.textContent = '❌ 模考答错（你的选择：' + itemRes.chosen + ' ｜ 正确答案：' + itemRes.correct + '）';
        } else {
          resultEl.dataset.status = 'incorrect';
          resultEl.textContent = '⚪ 模考未答（正确答案：' + itemRes.correct + '）';
        }
      }
    }
  }

  function syncContext(nextCtx) {
    nextCtx = nextCtx || {};
    var prevChId = ctx.chapter ? ctx.chapter.id : '';
    if (nextCtx.subjectId !== undefined) ctx.subjectId = nextCtx.subjectId;
    if (nextCtx.chapter !== undefined) ctx.chapter = nextCtx.chapter;
    if (nextCtx.current !== undefined) ctx.current = Number(nextCtx.current) || 0;
    if (nextCtx.switchTo) ctx.switchTo = nextCtx.switchTo;
    if (nextCtx.setSolutionVisible) ctx.setSolutionVisible = nextCtx.setSolutionVisible;
    if (nextCtx.userStoragePrefix) ctx.userStoragePrefix = nextCtx.userStoragePrefix;

    var curChId = ctx.chapter ? ctx.chapter.id : '';
    if (!isPoliticsTextChapter(ctx.subjectId, ctx.chapter)) {
      pauseAllRunningExcept('');
    } else if (prevChId && prevChId !== curChId) {
      pauseAllRunningExcept(curChId);
    }

    renderPanel();
  }

  return {
    syncContext: syncContext,
    isExamRunning: isExamRunning,
    onRenderQuestion: onRenderQuestion,
    gradeExamPaper: gradeExamPaper,
    computeMaxScore: computeMaxScore,
    getQuestionPoints: getQuestionPoints,
    formatMMSS: formatMMSS,
    normalizeSelection: normalizeSelection
  };
});

/* 考研政治一页纸背诵工作台：点击遮挡显示、5级掌握度、关联真题/模拟题刷题联动 */
(function (root) {
  'use strict';

  var STORAGE_STATUSES = 'kaoyan_pol_recite_statuses_v1';
  var STORAGE_QSTATUSES = 'kaoyan_pol_recite_qstatuses_v1';
  var STORAGE_MEMOS = 'kaoyan_pol_recite_memos_v1';
  var STORAGE_QRESULTS = 'kaoyan_pol_recite_qresults_v1';
  var STORAGE_PREFS = 'kaoyan_pol_recite_prefs_v1';
  var USER_PREFIX = 'user_guest_';

  var STATUS_LIST = ['proficient', 'familiar', 'vague', 'rusty', 'wrong'];
  var STATUS_LABELS = {
    proficient: '熟练',
    familiar: '较熟练',
    vague: '模糊',
    rusty: '困难',
    wrong: '不会'
  };

  var rawData = root.POLITICS_ONEPAGE_DATA || { points: [], questions: {} };
  var allPoints = Array.isArray(rawData.points) ? rawData.points.slice() : [];
  var questionsMap = rawData.questions && typeof rawData.questions === 'object' ? rawData.questions : {};

  // 构建与 js/chapters.js 完全一致的章节与索引映射，确保两边熟练度 100% 双向同步
  var syncIndex = (function buildSyncIndex() {
    var opParts = [
      { part: '马原', slug: 'mayuan' },
      { part: '史纲', slug: 'shigang' },
      { part: '其他', slug: 'other' }
    ];
    var kpMap = {};
    var qMap = {};
    var allChIds = [];
    opParts.forEach(function (cfg) {
      var pts = allPoints.filter(function (pt) { return pt.part === cfg.part; });
      if (!pts.length) return;
      var kpChId = 'pol_onepage_kp_' + cfg.slug;
      allChIds.push(kpChId);
      pts.forEach(function (pt, idx) {
        kpMap[pt.id] = { chId: kpChId, idx: idx };
      });

      var seenQ = {};
      var singles = [];
      var multis = [];
      pts.forEach(function (pt) {
        (pt.questionIds || []).forEach(function (qid) {
          if (seenQ[qid]) return;
          var qObj = questionsMap[qid];
          if (!qObj) return;
          seenQ[qid] = true;
          if (qObj.type === 'multi') multis.push(qObj);
          else singles.push(qObj);
        });
      });
      var mergedQs = singles.concat(multis);
      if (mergedQs.length) {
        var qChId = 'pol_onepage_q_' + cfg.slug;
        allChIds.push(qChId);
        mergedQs.forEach(function (qObj, qi) {
          if (!qMap[qObj.id]) qMap[qObj.id] = [];
          qMap[qObj.id].push({ chId: qChId, idx: qi });
        });
      }
    });
    return { kp: kpMap, q: qMap, chIds: allChIds };
  })();

  var state = {
    subj: 'all',
    mfilter: 'all',
    search: '',
    currentKpId: allPoints.length ? allPoints[0].id : '',
    showAllCloze: false,
    originalMode: false,
    dark: false,
    qfilter: 'all',
    currentQIdx: 0,
    showSol: false,
    statuses: {},
    qStatuses: {},
    memos: {},
    qResults: {}
  };

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      console.warn('[politics-recite] storage write failed:', e);
    }
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function sanitizeRichHtml(html) {
    if (typeof root.DOMPurify !== 'undefined') {
      return root.DOMPurify.sanitize(html, {
        ADD_ATTR: ['role', 'tabindex', 'aria-expanded', 'alt', 'src', 'class', 'style']
      });
    }
    return String(html || '');
  }

  function chStatusStorageKey(chId) {
    return USER_PREFIX + chId + '_pol_status';
  }

  function writeChapterStatusSlot(chId, idx, status) {
    var key = chStatusStorageKey(chId);
    var map = readJson(key, {});
    if (status) {
      map[String(idx)] = status;
    } else {
      delete map[String(idx)];
    }
    try {
      if (Object.keys(map).length > 0) {
        localStorage.setItem(key, JSON.stringify(map));
      } else {
        localStorage.removeItem(key);
      }
    } catch (e) {}
  }

  function loadPersistedState() {
    var legacyStatuses = readJson(STORAGE_STATUSES, {});
    var legacyQStatuses = readJson(STORAGE_QSTATUSES, {});
    state.statuses = {};
    state.qStatuses = {};

    // 从主站章节 localStorage（user_guest_<chId>_pol_status）加载，并合并旧版记录
    Object.keys(syncIndex.kp).forEach(function (kpId) {
      var loc = syncIndex.kp[kpId];
      var chMap = readJson(chStatusStorageKey(loc.chId), {});
      var st = chMap[String(loc.idx)];
      if (!st && legacyStatuses[kpId] && STATUS_LIST.indexOf(legacyStatuses[kpId]) !== -1) {
        st = legacyStatuses[kpId];
        writeChapterStatusSlot(loc.chId, loc.idx, st);
      }
      if (st && STATUS_LIST.indexOf(st) !== -1) {
        state.statuses[kpId] = st;
      }
    });

    Object.keys(syncIndex.q).forEach(function (qid) {
      var locs = syncIndex.q[qid] || [];
      var st = '';
      for (var i = 0; i < locs.length; i++) {
        var chMap = readJson(chStatusStorageKey(locs[i].chId), {});
        if (chMap[String(locs[i].idx)] && STATUS_LIST.indexOf(chMap[String(locs[i].idx)]) !== -1) {
          st = chMap[String(locs[i].idx)];
          break;
        }
      }
      if (!st && legacyQStatuses[qid] && STATUS_LIST.indexOf(legacyQStatuses[qid]) !== -1) {
        st = legacyQStatuses[qid];
        locs.forEach(function (loc) {
          writeChapterStatusSlot(loc.chId, loc.idx, st);
        });
      }
      if (st) {
        state.qStatuses[qid] = st;
      }
    });

    state.memos = readJson(STORAGE_MEMOS, {});
    state.qResults = readJson(STORAGE_QRESULTS, {});

    var prefs = readJson(STORAGE_PREFS, {});
    if (typeof prefs.subj === 'string') state.subj = prefs.subj;
    if (typeof prefs.currentKpId === 'string' && getPointById(prefs.currentKpId)) {
      state.currentKpId = prefs.currentKpId;
    }

    // 支持 URL 参数 ?kp=MNxxx 从主刷题页直达指定知识点
    try {
      var params = new URLSearchParams(root.location ? root.location.search : '');
      var kpParam = params.get('kp');
      if (kpParam && getPointById(kpParam)) {
        state.currentKpId = kpParam;
        state.subj = 'all';
        state.mfilter = 'all';
      }
    } catch (e) {}

    if (typeof prefs.originalMode === 'boolean') state.originalMode = prefs.originalMode;
    // 遵循主站深色模式或本页偏好
    if (typeof prefs.dark === 'boolean') {
      state.dark = prefs.dark;
    } else {
      try {
        state.dark = localStorage.getItem('darkMode') === '1' || localStorage.getItem('darkMode') === 'true';
      } catch (e) {}
    }
  }

  function savePrefs() {
    writeJson(STORAGE_PREFS, {
      subj: state.subj,
      currentKpId: state.currentKpId,
      originalMode: state.originalMode,
      dark: state.dark
    });
  }

  function getPointById(id) {
    for (var i = 0; i < allPoints.length; i++) {
      if (allPoints[i].id === id) return allPoints[i];
    }
    return null;
  }

  function matchesSearch(pt, q) {
    if (!q) return true;
    var needle = q.toLowerCase();
    var hay = [
      String(pt.sourceIndex || ''),
      '知识点' + String(pt.sourceIndex || '').padStart(3, '0'),
      pt.part || '',
      pt.theme || '',
      pt.prompt || '',
      pt.text || ''
    ].join(' ').toLowerCase();
    if (hay.indexOf(needle) !== -1) return true;

    var qids = pt.questionIds || [];
    for (var i = 0; i < qids.length; i++) {
      var qObj = questionsMap[qids[i]];
      if (qObj) {
        var ql = String(qObj.displayLabel || qObj.label || '').toLowerCase();
        if (ql.indexOf(needle) !== -1) return true;
      }
    }
    return false;
  }

  function getFilteredPoints() {
    return allPoints.filter(function (pt) {
      if (state.subj !== 'all' && pt.part !== state.subj) return false;
      var st = state.statuses[pt.id] || 'unmarked';
      if (state.mfilter !== 'all' && st !== state.mfilter) return false;
      if (!matchesSearch(pt, state.search)) return false;
      return true;
    });
  }

  function ensureValidCurrentKp(filtered) {
    if (!filtered.length) return null;
    for (var i = 0; i < filtered.length; i++) {
      if (filtered[i].id === state.currentKpId) return filtered[i];
    }
    state.currentKpId = filtered[0].id;
    state.currentQIdx = 0;
    state.showSol = false;
    return filtered[0];
  }

  function updateMasteryCounts() {
    var scoped = allPoints.filter(function (pt) {
      return state.subj === 'all' || pt.part === state.subj;
    });
    var counts = {
      all: scoped.length,
      unmarked: 0,
      proficient: 0,
      familiar: 0,
      vague: 0,
      rusty: 0,
      wrong: 0
    };
    scoped.forEach(function (pt) {
      var st = state.statuses[pt.id];
      if (st && counts[st] !== undefined) counts[st]++;
      else counts.unmarked++;
    });
    Object.keys(counts).forEach(function (k) {
      var el = document.querySelector('[data-mf="' + k + '"]');
      if (el) el.textContent = String(counts[k]);
    });

    // 学科总数标签
    var subjCounts = { all: allPoints.length, 马原: 0, 史纲: 0, 其他: 0 };
    allPoints.forEach(function (pt) {
      if (subjCounts[pt.part] !== undefined) subjCounts[pt.part]++;
    });
    Object.keys(subjCounts).forEach(function (k) {
      var el = document.querySelector('[data-subj-cnt="' + k + '"]');
      if (el) el.textContent = String(subjCounts[k]);
    });
  }

  function renderDrawer(filtered) {
    var list = document.getElementById('rcDrawerList');
    if (!list) return;
    list.innerHTML = '';

    if (!filtered.length) {
      var empty = document.createElement('div');
      empty.style.padding = '16px';
      empty.style.color = '#64748b';
      empty.textContent = '没有匹配的知识点';
      list.appendChild(empty);
      return;
    }

    var lastGroup = '';
    filtered.forEach(function (pt) {
      var group = (pt.part || '') + ' · ' + (pt.theme || '');
      if (group !== lastGroup) {
        lastGroup = group;
        var gh = document.createElement('div');
        gh.className = 'rc-drawer-group-title';
        gh.textContent = group;
        list.appendChild(gh);
      }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rc-drawer-item' + (pt.id === state.currentKpId ? ' active' : '');
      var st = state.statuses[pt.id] || 'unmarked';
      var qCount = (pt.questionIds || []).length;
      btn.innerHTML =
        '<span class="rc-dot is-' + st + '"></span>' +
        '<span>' + String(pt.sourceIndex).padStart(3, '0') + ' ' + escHtml(pt.prompt) + '</span>' +
        '<span class="rc-drawer-qcnt">' + qCount + '题</span>';
      btn.addEventListener('click', function () {
        selectKp(pt.id);
        var drawer = document.getElementById('rcIndexDrawer');
        if (drawer && window.innerWidth < 1200) drawer.hidden = true;
      });
      list.appendChild(btn);
    });
  }

  function renderMasteryDock(kp) {
    var btns = document.querySelectorAll('#rcMasteryBtns [data-rc-status]');
    var cur = kp ? (state.statuses[kp.id] || '') : '';
    btns.forEach(function (btn) {
      var s = btn.getAttribute('data-rc-status');
      btn.className = 'gel-btn btn-status' + (s === cur ? ' ' + s + ' active' : '');
    });
  }

  function toggleClozeNode(node) {
    if (!node) return;
    var next = !node.classList.contains('is-revealed');
    node.classList.toggle('is-revealed', next);
    node.setAttribute('aria-expanded', next ? 'true' : 'false');
  }

  function applyRevealAllState() {
    var body = document.getElementById('rcKpBody');
    var btn = document.getElementById('btnRcRevealAll');
    if (!body) return;
    var clozes = body.querySelectorAll('.rc-cloze');
    clozes.forEach(function (el) {
      el.classList.toggle('is-revealed', state.showAllCloze);
      el.setAttribute('aria-expanded', state.showAllCloze ? 'true' : 'false');
    });
    if (btn) {
      btn.textContent = state.showAllCloze ? '全部遮挡' : '全部显示';
      btn.classList.toggle('is-active', state.showAllCloze);
    }
  }

  function renderLeftCard(kp, filtered) {
    var noEl = document.getElementById('rcKpNo');
    var titleEl = document.getElementById('rcKpTitle');
    var themeEl = document.getElementById('rcThemeBadge');
    var partEl = document.getElementById('rcCardPart');
    var counterEl = document.getElementById('rcCardCounter');
    var fillEl = document.getElementById('rcProgressFill');
    var bodyEl = document.getElementById('rcKpBody');
    var memoBox = document.getElementById('rcKpMemoBox');
    var memoView = document.getElementById('rcKpMemoView');
    var origBtn = document.getElementById('btnRcOriginalMode');

    if (origBtn) origBtn.classList.toggle('is-active', state.originalMode);
    if (memoBox) memoBox.hidden = true;

    if (!kp) {
      if (noEl) noEl.textContent = '暂无卡片';
      if (titleEl) titleEl.textContent = '当前筛选条件下没有知识点';
      if (bodyEl) bodyEl.innerHTML = '<div class="rc-line">请切换上方学科或掌握度筛选条件，或清空搜索词。</div>';
      if (counterEl) counterEl.textContent = '0 / 0';
      if (fillEl) fillEl.style.width = '0%';
      renderMasteryDock(null);
      return;
    }

    var idxInFiltered = 0;
    for (var i = 0; i < filtered.length; i++) {
      if (filtered[i].id === kp.id) { idxInFiltered = i; break; }
    }

    if (noEl) noEl.textContent = '知识点 ' + String(kp.sourceIndex).padStart(3, '0');
    if (titleEl) titleEl.textContent = kp.prompt || '';
    if (themeEl) themeEl.textContent = kp.theme || kp.part || '';
    if (partEl) partEl.textContent = kp.part || '';
    if (counterEl) counterEl.textContent = (idxInFiltered + 1) + ' / ' + filtered.length;
    if (fillEl) fillEl.style.width = (((idxInFiltered + 1) / Math.max(1, filtered.length)) * 100).toFixed(1) + '%';

    var rawHtml = state.originalMode ? (kp.sourceHtml || kp.clozeHtml || '') : (kp.clozeHtml || kp.sourceHtml || '');
    // 确保史纲整体脉络 SVG/图片使用本地资源路径
    rawHtml = rawHtml.replace(/src=(["'])embedded-image\1/g, 'src="assets/politics/onepage/shi-gang-overview.png" class="rc-overview-img"');
    bodyEl.innerHTML = sanitizeRichHtml(rawHtml);

    // 绑定所有可点击遮挡块
    bodyEl.querySelectorAll('.rc-cloze').forEach(function (span) {
      span.addEventListener('click', function () {
        toggleClozeNode(span);
      });
      span.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleClozeNode(span);
        }
      });
    });

    // 绑定知识点内嵌图片点击放大
    bodyEl.querySelectorAll('img').forEach(function (img) {
      img.classList.add('rc-overview-img');
      img.addEventListener('click', function () {
        if (root.NotesImageStore && typeof root.NotesImageStore.openZoomModal === 'function') {
          root.NotesImageStore.openZoomModal(img.src, img.alt || kp.prompt);
        }
      });
    });

    // 个人备注回显
    var memoTxt = state.memos[kp.id] || '';
    if (memoView) {
      memoView.textContent = memoTxt;
      memoView.hidden = !memoTxt;
    }

    applyRevealAllState();
    renderMasteryDock(kp);
  }

  function getFilteredQuestionsForKp(kp) {
    if (!kp || !Array.isArray(kp.questionIds)) return [];
    var allQs = kp.questionIds
      .map(function (qid) { return questionsMap[qid]; })
      .filter(Boolean);

    if (state.qfilter === 'all') return allQs;
    if (state.qfilter === 'wrong') {
      return allQs.filter(function (q) {
        return state.qResults[q.id] === 'wrong';
      });
    }
    return allQs.filter(function (q) {
      return q.sourceType === state.qfilter;
    });
  }

  function formatAnalysisBody(q) {
    var ans = (q.answer || '').trim();
    var exp = (q.analysis || q.explanation || '').trim();
    if (!exp) return '暂无文字解析，标准答案为 ' + (ans || '略') + '。';
    return exp;
  }

  function renderRightQuiz(kp) {
    var summaryEl = document.getElementById('rcQuizSummary');
    var pillsEl = document.getElementById('rcQNavPills');
    var qCard = document.getElementById('questionTextCard');
    var solBar = document.getElementById('rcSolBar');
    var sCard = document.getElementById('solutionTextCard');
    var emptyEl = document.getElementById('rcQuizEmpty');
    var toggleBtn = document.getElementById('btnRcToggleSol');

    if (root.PoliticsTextHighlighter && typeof root.PoliticsTextHighlighter.reset === 'function') {
      root.PoliticsTextHighlighter.reset();
    }

    var rawIds = (kp && Array.isArray(kp.questionIds)) ? kp.questionIds : [];
    var allKpQs = rawIds.map(function (qid) { return questionsMap[qid]; }).filter(Boolean);
    var realCnt = allKpQs.filter(function (q) { return q.sourceType === '真题'; }).length;
    var mockCnt = allKpQs.filter(function (q) { return q.sourceType === '模拟题'; }).length;
    if (summaryEl) {
      summaryEl.textContent = '共 ' + allKpQs.length + ' 题（真题 ' + realCnt + ' · 模拟题 ' + mockCnt + '）';
    }

    var qList = getFilteredQuestionsForKp(kp);
    pillsEl.innerHTML = '';

    var qmBar = document.getElementById('rcQMasteryBar');

    if (!kp || !qList.length) {
      qCard.style.display = 'none';
      if (qmBar) qmBar.style.display = 'none';
      solBar.style.display = 'none';
      sCard.style.display = 'none';
      emptyEl.hidden = false;
      emptyEl.textContent = !allKpQs.length
        ? '本知识点为脉络总览或纯口诀梳理，暂无关联练习题；可浏览左侧图示/内容或切换其他知识点刷题。'
        : '当前筛选条件下（' + state.qfilter + '）暂无题目，可点击「全部」查看全部关联题目。';
      return;
    }

    emptyEl.hidden = true;
    if (state.currentQIdx >= qList.length || state.currentQIdx < 0) state.currentQIdx = 0;

    // 渲染关联题号按钮（同时带 5 级掌握度圆点与作答正误高亮）
    qList.forEach(function (q, idx) {
      var pill = document.createElement('button');
      pill.type = 'button';
      var res = state.qResults[q.id] || '';
      var qst = state.qStatuses[q.id] || 'unmarked';
      pill.className = 'rc-qpill' +
        (res === 'correct' ? ' is-correct' : res === 'wrong' ? ' is-wrong' : '') +
        (idx === state.currentQIdx ? ' is-active' : '');
      pill.innerHTML =
        '<span class="rc-dot is-' + qst + '" title="' + escHtml(STATUS_LABELS[qst] || '未标记') + '"></span>' +
        '<span>' + escHtml(q.displayLabel || q.label || ('第' + (idx + 1) + '题')) + '</span>' +
        '<span class="rc-qpill-src">' + escHtml(q.sourceType || '') + '</span>';
      pill.addEventListener('click', function () {
        state.currentQIdx = idx;
        state.showSol = false;
        renderRightQuiz(kp);
      });
      pillsEl.appendChild(pill);
    });

    // 渲染当前题目卡片（完全复用本站 PoliticsGrading / PoliticsChoiceNotes / PoliticsTextHighlighter）
    var q = qList[state.currentQIdx];
    renderLinkedQuestionMasteryBar(q, pillsEl.children[state.currentQIdx]);
    var isMulti = q.type === 'multi';
    var badgeText = isMulti ? '多选题' : '单选题';
    var badgeClass = isMulti ? 'multi' : 'single';
    var qTitleMeta = [q.displayLabel || q.label, q.sourceType, q.part].filter(Boolean).join(' · ');

    qCard.style.display = '';
    qCard.innerHTML = '';

    var headerRow = document.createElement('div');
    headerRow.className = 'q-header-row';
    headerRow.innerHTML =
      '<span class="q-type-badge ' + badgeClass + '">' + badgeText + '</span>' +
      '<span class="q-num-badge">' + escHtml(qTitleMeta) + ' （第 ' + (state.currentQIdx + 1) + ' / ' + qList.length + ' 题）</span>';
    qCard.appendChild(headerRow);

    var stemEl = document.createElement('div');
    stemEl.className = 'q-stem';
    stemEl.textContent = q.stem || '';
    qCard.appendChild(stemEl);

    var choicesEl = document.createElement('div');
    choicesEl.className = 'q-choices';
    var chMap = q.choices || {};
    ['A', 'B', 'C', 'D'].forEach(function (key) {
      if (!chMap[key]) return;
      var item = document.createElement('div');
      item.className = 'q-choice-item';
      item.dataset.choice = key;
      item.innerHTML =
        '<span class="choice-key">' + key + '</span>' +
        '<span class="choice-text">' + escHtml(chMap[key]) + '</span>';
      item.addEventListener('click', function () {
        if (!isMulti) {
          choicesEl.querySelectorAll('.q-choice-item').forEach(function (el) {
            if (el !== item) el.classList.remove('is-selected');
          });
          item.classList.toggle('is-selected');
        } else {
          item.classList.toggle('is-selected');
        }
      });
      choicesEl.appendChild(item);
    });
    qCard.appendChild(choicesEl);

    if (root.PoliticsGrading && typeof root.PoliticsGrading.mount === 'function') {
      root.PoliticsGrading.mount(qCard, q);
      // 批改提交后同步更新右侧题目 pill 正确/错误高亮状态
      var submitBtn = qCard.querySelector('.politics-grade-submit');
      var resEl = qCard.querySelector('.politics-grade-result');
      if (submitBtn && resEl) {
        submitBtn.addEventListener('click', function () {
          var st = resEl.dataset.status;
          if (st === 'correct' || st === 'incorrect') {
            state.qResults[q.id] = st === 'correct' ? 'correct' : 'wrong';
            writeJson(STORAGE_QRESULTS, state.qResults);
            var activePill = pillsEl.children[state.currentQIdx];
            if (activePill) {
              activePill.classList.toggle('is-correct', st === 'correct');
              activePill.classList.toggle('is-wrong', st === 'incorrect');
            }
          }
        });
      }
    }

    if (root.PoliticsChoiceNotes && typeof root.PoliticsChoiceNotes.mount === 'function') {
      root.PoliticsChoiceNotes.mount(qCard, 'kaoyan_pol_recite_choice_notes_v1_' + q.id);
    }

    // 渲染解析区
    solBar.style.display = '';
    if (toggleBtn) {
      var fnSpan = toggleBtn.querySelector('.func-name');
      if (fnSpan) fnSpan.textContent = state.showSol ? '隐藏解析' : '显示解析';
    }

    if (state.showSol) {
      sCard.style.display = '';
      sCard.innerHTML = '';
      var ansBanner = document.createElement('div');
      ansBanner.className = 'sol-answer-banner';
      ansBanner.innerHTML =
        '<span class="sol-answer-label">正确答案</span>' +
        '<span class="sol-answer-val">' + escHtml(q.answer || '略') + '</span>';
      sCard.appendChild(ansBanner);

      var bodyWrap = document.createElement('div');
      bodyWrap.className = 'sol-analysis-body';
      bodyWrap.innerHTML = '<div class="sol-analysis-title">📖 解析精讲</div>';
      var contentEl = document.createElement('div');
      contentEl.className = 'sol-analysis-content';
      contentEl.textContent = formatAnalysisBody(q);
      bodyWrap.appendChild(contentEl);
      sCard.appendChild(bodyWrap);
    } else {
      sCard.style.display = 'none';
      sCard.innerHTML = '';
    }

    // 挂载 7 色荧光笔（覆盖题干/选项与解析正文）
    if (root.PoliticsTextHighlighter && typeof root.PoliticsTextHighlighter.mount === 'function') {
      var hlKey = 'kaoyan_pol_recite_hl_v1_' + q.id;
      root.PoliticsTextHighlighter.mount(qCard, hlKey);
      if (state.showSol) {
        root.PoliticsTextHighlighter.mount(sCard, hlKey);
      }
    }
  }

  function renderAll() {
    document.body.classList.toggle('dark-mode', state.dark);
    var darkBtn = document.getElementById('btnRcDark');
    if (darkBtn) darkBtn.textContent = state.dark ? '☀️' : '🌙';

    updateMasteryCounts();
    var filtered = getFilteredPoints();
    var kp = ensureValidCurrentKp(filtered);
    renderDrawer(filtered);
    renderLeftCard(kp, filtered);
    renderRightQuiz(kp);
    savePrefs();
  }

  function selectKp(id) {
    state.currentKpId = id;
    state.currentQIdx = 0;
    state.showSol = false;
    state.showAllCloze = false;
    renderAll();
  }

  function stepKp(delta) {
    var filtered = getFilteredPoints();
    if (!filtered.length) return;
    var curIdx = 0;
    for (var i = 0; i < filtered.length; i++) {
      if (filtered[i].id === state.currentKpId) { curIdx = i; break; }
    }
    var nextIdx = (curIdx + delta + filtered.length) % filtered.length;
    selectKp(filtered[nextIdx].id);
  }

  function renderLinkedQuestionMasteryBar(q, activePill) {
    var qmBar = document.getElementById('rcQMasteryBar');
    if (!qmBar) return;
    if (!q) {
      qmBar.style.display = 'none';
      return;
    }
    qmBar.style.display = '';
    var curSt = state.qStatuses[q.id] || '';
    qmBar.querySelectorAll('[data-rc-qstatus]').forEach(function (btn) {
      var s = btn.getAttribute('data-rc-qstatus');
      btn.className = 'gel-btn btn-status' + (s === curSt ? ' ' + s + ' active' : '');
    });
    if (activePill) {
      var dot = activePill.querySelector('.rc-dot');
      if (dot) dot.className = 'rc-dot is-' + (curSt || 'unmarked');
    }
  }

  function setLinkedQuestionStatus(q, status) {
    if (!q || STATUS_LIST.indexOf(status) === -1) return;
    var next = state.qStatuses[q.id] === status ? '' : status;
    if (next) state.qStatuses[q.id] = next;
    else delete state.qStatuses[q.id];
    writeJson(STORAGE_QSTATUSES, state.qStatuses);

    var locs = syncIndex.q[q.id] || [];
    locs.forEach(function (loc) {
      writeChapterStatusSlot(loc.chId, loc.idx, next);
    });

    var pillsEl = document.getElementById('rcQNavPills');
    var activePill = pillsEl ? pillsEl.children[state.currentQIdx] : null;
    renderLinkedQuestionMasteryBar(q, activePill);
  }

  function setKpStatus(status) {
    var filtered = getFilteredPoints();
    var kp = ensureValidCurrentKp(filtered);
    if (!kp || STATUS_LIST.indexOf(status) === -1) return;
    var next = state.statuses[kp.id] === status ? '' : status;
    if (next) state.statuses[kp.id] = next;
    else delete state.statuses[kp.id];
    writeJson(STORAGE_STATUSES, state.statuses);

    var loc = syncIndex.kp[kp.id];
    if (loc) {
      writeChapterStatusSlot(loc.chId, loc.idx, next);
    }
    renderAll();
  }

  function jumpToSourceIndex(rawNo) {
    var n = parseInt(rawNo, 10);
    if (!n || n < 1 || n > 100) return;
    for (var i = 0; i < allPoints.length; i++) {
      if (allPoints[i].sourceIndex === n) {
        state.subj = 'all';
        state.mfilter = 'all';
        state.search = '';
        var searchInput = document.getElementById('rcSearchInput');
        if (searchInput) searchInput.value = '';
        syncFilterButtonClasses();
        selectKp(allPoints[i].id);
        return;
      }
    }
  }

  function syncFilterButtonClasses() {
    document.querySelectorAll('#rcSubjTabs .rc-subj-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-subj') === state.subj);
    });
    document.querySelectorAll('#rcMasteryFilters .rc-mfilter').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-mfilter') === state.mfilter);
    });
    document.querySelectorAll('#rcQuizFilters .rc-qfilter').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-qfilter') === state.qfilter);
    });
  }

  function bindEvents() {
    document.querySelectorAll('#rcSubjTabs .rc-subj-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.subj = btn.getAttribute('data-subj') || 'all';
        state.currentQIdx = 0;
        state.showSol = false;
        syncFilterButtonClasses();
        renderAll();
      });
    });

    document.querySelectorAll('#rcMasteryFilters .rc-mfilter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.mfilter = btn.getAttribute('data-mfilter') || 'all';
        state.currentQIdx = 0;
        state.showSol = false;
        syncFilterButtonClasses();
        renderAll();
      });
    });

    document.querySelectorAll('#rcQuizFilters .rc-qfilter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.qfilter = btn.getAttribute('data-qfilter') || 'all';
        state.currentQIdx = 0;
        state.showSol = false;
        syncFilterButtonClasses();
        var filtered = getFilteredPoints();
        renderRightQuiz(ensureValidCurrentKp(filtered));
      });
    });

    var searchInput = document.getElementById('rcSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.search = searchInput.value.trim();
        renderAll();
      });
    }

    var jumpInput = document.getElementById('rcJumpInput');
    var jumpBtn = document.getElementById('btnRcJump');
    if (jumpBtn && jumpInput) {
      jumpBtn.addEventListener('click', function () { jumpToSourceIndex(jumpInput.value); });
      jumpInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') jumpToSourceIndex(jumpInput.value);
      });
    }

    var drawer = document.getElementById('rcIndexDrawer');
    var drawerBtn = document.getElementById('btnRcDrawer');
    var drawerClose = document.getElementById('btnRcDrawerClose');
    if (drawerBtn && drawer) {
      drawerBtn.addEventListener('click', function () { drawer.hidden = !drawer.hidden; });
    }
    if (drawerClose && drawer) {
      drawerClose.addEventListener('click', function () { drawer.hidden = true; });
    }

    var darkBtn = document.getElementById('btnRcDark');
    if (darkBtn) {
      darkBtn.addEventListener('click', function () {
        state.dark = !state.dark;
        renderAll();
      });
    }

    var revealBtn = document.getElementById('btnRcRevealAll');
    if (revealBtn) {
      revealBtn.addEventListener('click', function () {
        state.showAllCloze = !state.showAllCloze;
        applyRevealAllState();
      });
    }

    var origBtn = document.getElementById('btnRcOriginalMode');
    if (origBtn) {
      origBtn.addEventListener('click', function () {
        state.originalMode = !state.originalMode;
        renderAll();
      });
    }

    var memoBtn = document.getElementById('btnRcMemo');
    var memoBox = document.getElementById('rcKpMemoBox');
    var memoInput = document.getElementById('rcKpMemoInput');
    var memoSave = document.getElementById('btnRcMemoSave');
    var memoCancel = document.getElementById('btnRcMemoCancel');
    if (memoBtn && memoBox && memoInput) {
      memoBtn.addEventListener('click', function () {
        var kp = getPointById(state.currentKpId);
        if (!kp) return;
        memoInput.value = state.memos[kp.id] || '';
        memoBox.hidden = !memoBox.hidden;
        if (!memoBox.hidden) memoInput.focus();
      });
      if (memoCancel) {
        memoCancel.addEventListener('click', function () { memoBox.hidden = true; });
      }
      if (memoSave) {
        memoSave.addEventListener('click', function () {
          var kp = getPointById(state.currentKpId);
          if (!kp) return;
          var txt = memoInput.value.trim();
          if (txt) state.memos[kp.id] = txt;
          else delete state.memos[kp.id];
          writeJson(STORAGE_MEMOS, state.memos);
          memoBox.hidden = true;
          renderAll();
        });
      }
    }

    document.querySelectorAll('#rcMasteryBtns [data-rc-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setKpStatus(btn.getAttribute('data-rc-status'));
      });
    });

    document.querySelectorAll('#rcQMasteryBtns [data-rc-qstatus]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kp = getPointById(state.currentKpId);
        var qList = getFilteredQuestionsForKp(kp);
        var q = qList[state.currentQIdx];
        if (q) setLinkedQuestionStatus(q, btn.getAttribute('data-rc-qstatus'));
      });
    });

    var prevCardBtn = document.getElementById('btnRcPrevCard');
    var nextCardBtn = document.getElementById('btnRcNextCard');
    if (prevCardBtn) prevCardBtn.addEventListener('click', function () { stepKp(-1); });
    if (nextCardBtn) nextCardBtn.addEventListener('click', function () { stepKp(1); });

    var prevQBtn = document.getElementById('btnRcPrevQ');
    var nextQBtn = document.getElementById('btnRcNextQ');
    if (prevQBtn) {
      prevQBtn.addEventListener('click', function () {
        var kp = getPointById(state.currentKpId);
        var qList = getFilteredQuestionsForKp(kp);
        if (!qList.length) return;
        state.currentQIdx = (state.currentQIdx - 1 + qList.length) % qList.length;
        state.showSol = false;
        renderRightQuiz(kp);
      });
    }
    if (nextQBtn) {
      nextQBtn.addEventListener('click', function () {
        var kp = getPointById(state.currentKpId);
        var qList = getFilteredQuestionsForKp(kp);
        if (!qList.length) return;
        state.currentQIdx = (state.currentQIdx + 1) % qList.length;
        state.showSol = false;
        renderRightQuiz(kp);
      });
    }

    var toggleSolBtn = document.getElementById('btnRcToggleSol');
    if (toggleSolBtn) {
      toggleSolBtn.addEventListener('click', function () {
        state.showSol = !state.showSol;
        renderRightQuiz(getPointById(state.currentKpId));
      });
    }

    // 快捷键支持（忽略输入框内）
    document.addEventListener('keydown', function (e) {
      var active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepKp(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepKp(1);
      } else if (e.key === ' ' && e.altKey) {
        e.preventDefault();
        state.showSol = !state.showSol;
        renderRightQuiz(getPointById(state.currentKpId));
      } else if (e.key === ' ' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        if (!active || !active.classList || !active.classList.contains('rc-cloze')) {
          e.preventDefault();
          state.showAllCloze = !state.showAllCloze;
          applyRevealAllState();
        }
      }
    });
  }

  function init() {
    loadPersistedState();
    syncFilterButtonClasses();
    bindEvents();
    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);

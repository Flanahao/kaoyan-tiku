
    // ===== 章节数据（已移至 js/chapters.js）=====

    let curSubjectId = 'shu1';
    let curSubject = SUBJECTS[0];
    let CHAPTERS = curSubject.chapters;   // 当前科目章节数组（原 const 改 let，切换科目时重赋值）
    function getCurrentSubject() { return curSubject; }
    let lastPracticeSubjectId = 'shu1';

    function isPracticeSubjectId(subjectId) {
      return subjectId === 'shu1' || subjectId === 'zhuanye' || subjectId === 'math_moni' || subjectId === 'math_xuantian' || subjectId === 'politics';
    }

    function getCurrentSubjectId() {
      return curSubjectId;
    }

    function lastPracticeSubjectStorageKey() {
      return userStoragePrefix() + 'kaoyan_last_practice_subject';
    }

    function rememberLastPracticeSubject(subjectId) {
      if (!isPracticeSubjectId(subjectId)) return;
      lastPracticeSubjectId = subjectId;
      safeStorageSet(lastPracticeSubjectStorageKey(), subjectId);
    }

    function getLastPracticeSubjectId() {
      var saved = safeStorageGet(lastPracticeSubjectStorageKey());
      if (isPracticeSubjectId(saved)) return saved;
      if (isPracticeSubjectId(lastPracticeSubjectId)) return lastPracticeSubjectId;
      if (isPracticeSubjectId(curSubjectId)) return curSubjectId;
      return 'shu1';
    }

    // ===== 状态变量 (0-based) =====
    let currentChapterId = 'ch1';
    let current = 0;
    let appBootToken = 0;
    // 解析默认保持隐藏，避免切题时遮挡刷题区域。
    let showSolution = false;
    let defaultShowSolution = false;
    let statuses = {};
    let qBad = {};   // R键：题目图不达标  { idx: true }
    let sBad = {};   // T键：解析图不达标  { idx: true }
    let currentFilters = new Set(['all']);
    let subMode = false; // F键：小题选择模式（仅当前题组含子题时生效）
    let visualRows = []; // W/S 视觉行映射，每个元素是一个数组包含该行的 group.startIdx

    function isAllFilterActive() {
      return currentFilters.has('all') || currentFilters.size === 0;
    }

    function getChapter() { return CHAPTERS.find(c => c.id === currentChapterId); }
    function chapterById(id) { return CHAPTERS.find(c => c.id === id); }

    function getValidPracticeChapter() {
      if (!isPracticeSubjectId(curSubjectId)) return null;
      if (!curSubject || curSubject.id !== curSubjectId || !Array.isArray(CHAPTERS)) return null;
      const ch = getChapter();
      if (!ch || !(Number(ch.total) > 0)) return null;
      return ch;
    }

    function ensurePracticeActionContext(actionName) {
      const ch = getValidPracticeChapter();
      if (getWorkbenchView() === 'practice' && ch) return ch;
      console.warn('[practice] ignored invalid action:', actionName, {
        subjectId: curSubjectId,
        chapterId: currentChapterId,
        view: getWorkbenchView()
      });
      // 旧版本可能留下“英语科目 + 数学练习壳”的半初始化状态。
      // 首次误触只负责恢复到最近一次数学/专业课，不执行本次写操作。
      if (curSubjectId === 'english' && getWorkbenchView() === 'practice') {
        openLastPracticeSubject();
      }
      return null;
    }

    function syncPoliticsMockExamState(visible) {
      if (!window.PoliticsMockExam) return;
      const active = Boolean(visible && curSubjectId === 'politics');
      window.PoliticsMockExam.syncContext({
        subjectId: active ? curSubjectId : '',
        chapter: active ? getChapter() : null,
        current: current,
        switchTo: switchTo,
        setSolutionVisible: function (show) {
          showSolution = Boolean(show);
          updateSolutionUI();
        },
        userStoragePrefix: userStoragePrefix
      });
    }

    function setPracticeSidebarVisible(visible) {
      const sidebar = document.getElementById('practiceSidebar') || document.querySelector('.sidebar-right');
      if (!sidebar) return;
      sidebar.hidden = !visible;
      sidebar.setAttribute('aria-hidden', visible ? 'false' : 'true');
      syncPoliticsMockExamState(visible);
    }
    window.setPracticeSidebarVisible = setPracticeSidebarVisible;

    // ===== 合并章节（1000题并入30讲/36讲）辅助 =====
    // 当前索引所属分区：idx 落在合并章节的 1000题 段 → '1000题'；否则按标签分类
    function partOfIdx(idx) {
      const ch = getChapter();
      if (ch && ch.q1000Total && idx >= ch.ownTotal) return '1000题';
      return classifyLabel(ch ? ch.labels[idx] : '');
    }
    // 笔记命名空间键：避免「30讲例1-1」与「1000题1-1」笔记键冲突。
    // 返回 '<源章节id>::<标签>'，源章节 = 1000题伴章（1000段）或本章（自身段）。
    function notesKeyFor(idx) {
      const ch = getChapter();
      const label = ch.labels[idx];
      if (ch.q1000Total && idx >= ch.ownTotal) {
        return chapterById(ch.q1000Id).id + '::' + label;
      }
      return ch.id + '::' + label;
    }

    // ===== 题组（父题/子题）解析 =====
    // 去掉 label 末尾括号及内容（支持 (1)、(a)、(I)、全角括号），得到父题号
    function stripSubSuffix(label) { return String(label).replace(/\s*[\(（][^\)）]*[\)）]\s*$/, ''); }
    // 提取 label 末尾括号内容，如 '3-4(1)' -> '(1)'；无括号返回原 label
    function subSuffix(label) { const m = String(label).match(/[\(（][^\)）]*[\)）]\s*$/); return m ? m[0].trim() : String(label); }

    // 为章节计算 subGroups / groupForIdx（懒计算，缓存在章节对象上）
    function ensureGroups(ch) {
      if (ch.subGroups && ch.groupForIdx) return;
      const labels = ch.labels || [];
      const groups = [];
      let i = 0;
      while (i < labels.length) {
        const parent = stripSubSuffix(labels[i]);
        const hasParen = parent !== labels[i];
        let j = i + 1;
        if (hasParen) {
          while (j < labels.length && stripSubSuffix(labels[j]) === parent && stripSubSuffix(labels[j]) !== labels[j]) j++;
        }
        groups.push({ parentLabel: parent, startIdx: i, count: j - i, isParent: hasParen && (j - i) > 1 });
        i = j;
      }
      ch.subGroups = groups;
      ch.groupForIdx = new Array(labels.length);
      groups.forEach(g => { for (let k = 0; k < g.count; k++) ch.groupForIdx[g.startIdx + k] = g; });
    }

    // 题组内当前筛选下可见的索引列表
    // filteredSet 可传入预计算的筛中索引集合，避免在 renderNav 等热路径中反复调用 getFilteredIndices()。
    // 传入 null 且当前为「全部」筛选时，直接返回整组（跳过 Set 构建）。
    function groupVisibleIndices(g, filteredSet) {
      if (!filteredSet) {
        if (isAllFilterActive()) {
          return Array.from({ length: g.count }, (_, k) => g.startIdx + k);
        }
        filteredSet = new Set(getFilteredIndices());
      }
      const out = [];
      for (let k = 0; k < g.count; k++) { const idx = g.startIdx + k; if (filteredSet.has(idx)) out.push(idx); }
      return out;
    }
    const APP_MODE = 'local';
    const LOCAL_USER_ID = 'guest';

    function safeStorageGet(key) {
      try {
        return localStorage.getItem(key);
      } catch (error) {
        console.warn('[storage] get failed', key, error);
        return null;
      }
    }

    function safeStorageSet(key, value) {
      try {
        localStorage.setItem(key, value);
        return true;
      } catch (error) {
        console.warn('[storage] set failed (可能配额已满):', key, error);
        var statusNode = document.getElementById('syncStatus');
        if (statusNode) {
          statusNode.textContent = '本地存储空间不足，请导出备份';
          statusNode.classList.add('is-error');
        }
        return false;
      }
    }

    function safeStorageRemove(key) {
      try {
        localStorage.removeItem(key);
        return true;
      } catch (error) {
        console.warn('[storage] remove failed', key, error);
        return false;
      }
    }

    async function computeSha256(str) {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        try {
          const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
          return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
        } catch (e) {}
      }
      let h = 0;
      for (let i = 0; i < str.length; i++) {
        h = ((h << 5) - h) + str.charCodeAt(i);
        h |= 0;
      }
      return 'fallback_' + Math.abs(h).toString(16);
    }

    function getSignedInUserId() {
      return LOCAL_USER_ID;
    }
    function userStoragePrefix() {
      const uid = getSignedInUserId();
      return uid ? 'user_' + uid + '_' : '';
    }
    function storageKey() { return userStoragePrefix() + currentChapterId + '_' + curSubject.storageSuffix + '_status'; }
    function qBadStorageKey() { return userStoragePrefix() + currentChapterId + '_' + curSubject.storageSuffix + '_qbad'; }
    function sBadStorageKey() { return userStoragePrefix() + currentChapterId + '_' + curSubject.storageSuffix + '_sbad'; }
    function chapterStatusKey(ch) { return userStoragePrefix() + ch.id + '_' + curSubject.storageSuffix + '_status'; }
    function safeSetItem(k, v) {
      safeStorageSet(k, v);
    }
    function totalQuestions() {
      const ch = getChapter();
      return ch ? Number(ch.total || 0) : 0;
    }

    // ===== 筛选相关 =====
    function updateFilterButtons() {
      document.querySelectorAll('.filter-btn').forEach(b => {
        const active = currentFilters.has(b.dataset.filter);
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    function applyFilters(filterKeys) {
      const keys = Array.isArray(filterKeys) ? filterKeys.filter(Boolean) : [filterKeys];
      currentFilters = new Set(keys.length ? keys : ['all']);
      updateFilterButtons();
      saveGlobalFilters(); // 筛选状态持久化（跨会话记忆）
      const filtered = getFilteredIndices();
      updateFilterCounts();
      if (filtered.length > 0 && !isFiltered(current)) {
        switchTo(filtered[0]);
      } else {
        renderNav();
      }
    }

    function applyFilter(filterKey) {
      // 顶部状态筛选保持单选；内部流程可通过 applyFilters 组合多个状态。
      applyFilters([filterKey]);
    }

    function getFilteredIndices() {
      const ch = getChapter();
      if (!ch || !(Number(ch.total) > 0)) return [];
      const all = Array.from({ length: ch.total }, function(_, i) { return i; });
      if (isAllFilterActive()) return all;
      return all.filter(function(i) {
        // 带笔记
        if (currentFilters.has('unmarked')) {
          if (notesData[notesKeyFor(i)] || hasQuestionImagesAnnotated(i)) return true;
        }
        const s = statuses[i] || '';
        // 合并筛选：熟练 = proficient(lv5) + familiar(lv4)
        if (currentFilters.has('proficient') && (s === 'proficient' || s === 'familiar')) return true;
        // 模糊 = vague(lv3) + rusty(lv2)
        if (currentFilters.has('vague') && (s === 'vague' || s === 'rusty')) return true;
        // 不会 = wrong(lv1)
        if (currentFilters.has('wrong') && s === 'wrong') return true;
        return false;
      });
    }
    function filteredIndex(idx) { return getFilteredIndices().indexOf(idx); }
    function isFiltered(idx) { return filteredIndex(idx) !== -1; }

    // ===== localStorage 持久化（按书分离：合并章节的自身部分与1000题部分分开存取） =====
    // 合并章节（ch 有 q1000Id）：内存态 statuses/qBad/sBad 用合并索引承载，
    // 保存时按 [本章自身段, 1000题伴章段] 拆到两本书各自的存储键，加载时反向合并。
    // 非合并章节与现状完全一致（单一源）。→ 进度天然按书分开。
    function statusSources(ch) {
      ch = ch || getChapter();
      if (!ch) return [];
      // 合并章节：自身段长度为 ownTotal；非合并章节用 total
      const srcs = [{ ch: ch, offset: 0, len: (ch.q1000Total ? ch.ownTotal : ch.total) }];
      if (ch && ch.q1000Id) {
        const companion = chapterById(ch.q1000Id);
        if (companion) {
          srcs.push({ ch: companion, offset: ch.ownTotal, len: ch.q1000Total });
        }
      }
      return srcs;
    }
    // 通用：按「源章节+偏移」拆合（statuses/qBad/sBad 共用）
    function loadIndexedObj(readRaw) {
      const out = {};
      statusSources().forEach(function (src) {
        let o = {};
        try { o = JSON.parse(readRaw(src.ch)) || {}; } catch (e) { o = {}; }
        for (var k = 0; k < src.len; k++) {
          if (o[k] !== undefined) out[src.offset + k] = o[k];
        }
      });
      return out;
    }
    function saveIndexedObj(obj, writeRaw, removeRaw) {
      statusSources().forEach(function (src) {
        const part = {};
        for (var k = 0; k < src.len; k++) {
          if (obj[src.offset + k] !== undefined) part[k] = obj[src.offset + k];
        }
        const keys = Object.keys(part);
        if (keys.length > 0) writeRaw(src.ch, JSON.stringify(part));
        else if (removeRaw) removeRaw(src.ch); // 空源不写、清掉残留空对象，保持存储干净
      });
    }
    function loadStatuses() {
      statuses = loadIndexedObj(function (ch) { return localStorage.getItem(chapterStatusKey(ch)); });
    }

    // 兼容今天下午旧版本的本地键名，并把已登录用户的云端状态回填到新版键名。
    // 新版不能因为改了 UI/命名空间就让既有刷题记录“消失”。
    function mergeStatus(targetKey, value) {
      if (!value || typeof value !== 'object') return;
      var current = {};
      try { current = JSON.parse(localStorage.getItem(targetKey) || '{}'); } catch (e) {}
      var changed = false;
      Object.keys(value).forEach(function (key) {
        if (current[key] === undefined && value[key]) { current[key] = value[key]; changed = true; }
      });
      if (changed) localStorage.setItem(targetKey, JSON.stringify(current));
    }
    // ===== 历史旧数据安全迁移与多账号选择 =====
    async function migrateHistoricalUserData() {
      // 1. 扫描 localStorage 中的所有历史命名空间
      var historicalUids = new Set();
      var hasLegacyUnprefixed = false;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        var m = k.match(/^user_([a-zA-Z0-9-]+)_/);
        if (m) {
          var uid = m[1];
          if (uid !== 'guest' && uid !== 'migration') {
            historicalUids.add(uid);
          }
        } else if (
          k.indexOf('annot_') === 0 ||
          k.indexOf('sm2_') === 0 ||
          k === 'kaoyan_english_vocabulary_v2' ||
          k === 'kaoyan_resume' ||
          k === 'kaoyan_subject' ||
          k === 'ui_filters' ||
          k === 'kaoyan_ui_filters' ||
          k.indexOf('_status') !== -1 ||
          k.indexOf('_notes') !== -1
        ) {
          hasLegacyUnprefixed = true;
        }
      }

      var uidList = Array.from(historicalUids);
      var idemRaw = safeStorageGet('kaoyan_migration_idempotent_v2');
      if (idemRaw) {
        try {
          var idem = JSON.parse(idemRaw);
          if (idem && idem.schemaVersion >= 2) {
            // 已完成过标准迁移且无新待选历史 UID
            return;
          }
        } catch (e) {}
      }

      // 若检测到多个历史用户命名空间，必须提示选择，禁止静默合并
      if (uidList.length >= 2) {
        promptMigrationSelection(uidList, hasLegacyUnprefixed);
        return;
      }

      // 仅有单个历史 UID 或仅有旧无前缀键时，直接安全迁移
      var targetUid = uidList.length === 1 ? uidList[0] : null;
      await executeDataMigration(targetUid, hasLegacyUnprefixed);
    }

    function promptMigrationSelection(uidList, hasLegacyUnprefixed) {
      var modal = document.getElementById('migrationPickerModal');
      var listEl = document.getElementById('migrationAccountList');
      var btnConfirm = document.getElementById('btnConfirmMigration');
      var btnSkip = document.getElementById('btnSkipMigration');
      if (!modal || !listEl || !btnConfirm || !btnSkip) return;

      var selected = uidList[0];
      var html = '';
      uidList.forEach(function (uid, idx) {
        var count = 0;
        var bytes = 0;
        var prefix = 'user_' + uid + '_';
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(prefix) === 0) {
            count++;
            var val = localStorage.getItem(k) || '';
            bytes += (k.length + val.length) * 2;
          }
        }
        var kb = (bytes / 1024).toFixed(1);
        html += '<label style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--border);border-radius:8px;cursor:pointer">' +
          '<input type="radio" name="migrationUid" value="' + uid + '"' + (idx === 0 ? ' checked' : '') + '>' +
          '<div><div style="font-weight:600;color:var(--text)">账号：' + uid + '</div>' +
          '<div style="font-size:12px;color:var(--text-muted)">' + count + ' 条记录 · 约 ' + kb + ' KB</div></div>' +
          '</label>';
      });
      listEl.innerHTML = html;
      listEl.onchange = function (e) {
        if (e.target && e.target.name === 'migrationUid') {
          selected = e.target.value;
        }
      };

      modal.style.display = 'flex';
      modal.hidden = false;

      btnSkip.onclick = function () {
        modal.style.display = 'none';
        modal.hidden = true;
        safeStorageSet('kaoyan_migration_idempotent_v2', JSON.stringify({
          schemaVersion: 2,
          completedAt: new Date().toISOString(),
          skipped: true
        }));
      };

      btnConfirm.onclick = async function () {
        modal.style.display = 'none';
        modal.hidden = true;
        await executeDataMigration(selected, hasLegacyUnprefixed);
      };
    }

    async function executeDataMigration(sourceUid, includeLegacyUnprefixed) {
      // 1. 迁移前生成完整 JSON 备份，防止异常或空间超额
      var fullBackup = {
        schemaVersion: 2,
        appVersion: '2.1.0',
        createdAt: new Date().toISOString(),
        sourceOrigin: window.location.origin,
        keyCount: localStorage.length,
        storageData: {}
      };
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k) fullBackup.storageData[k] = localStorage.getItem(k);
      }
      var backupStr = JSON.stringify(fullBackup);
      fullBackup.checksum = await computeSha256(backupStr);
      safeStorageSet('kaoyan_migration_backup_' + Date.now(), JSON.stringify(fullBackup));

      var tmpPrefix = 'user_guest_migration_v2_tmp_';
      try {
        // 2. 将选定 UID 数据或无前缀数据提取并写入临时目标键
        var srcPrefix = sourceUid ? 'user_' + sourceUid + '_' : '';

        // 掌握度、笔记、SM-2、报错等
        SUBJECTS.forEach(function (subject) {
          subject.chapters.forEach(function (ch) {
            // 掌握度
            var targetStatusKey = 'user_guest_' + ch.id + '_' + subject.storageSuffix + '_status';
            var curStatus = {};
            try { curStatus = JSON.parse(safeStorageGet(targetStatusKey) || '{}'); } catch (e) {}
            var srcStatusCandidates = [];
            if (srcPrefix) {
              srcStatusCandidates.push(srcPrefix + ch.id + '_' + subject.storageSuffix + '_status');
            }
            if (includeLegacyUnprefixed) {
              srcStatusCandidates.push(ch.id + '_' + subject.storageSuffix + '_status');
              srcStatusCandidates.push(ch.id + '_status');
              srcStatusCandidates.push(ch.id + '_shu1_status');
            }
            srcStatusCandidates.forEach(function (sk) {
              var sVal = safeStorageGet(sk);
              if (sVal) {
                try {
                  var obj = JSON.parse(sVal);
                  Object.keys(obj).forEach(function (qIdx) {
                    if (curStatus[qIdx] === undefined && obj[qIdx]) curStatus[qIdx] = obj[qIdx];
                  });
                } catch (e) {}
              }
            });
            if (Object.keys(curStatus).length > 0) {
              safeStorageSet(tmpPrefix + targetStatusKey, JSON.stringify(curStatus));
            }

            // 笔记
            var targetNotesKey = 'user_guest_' + ch.id + '_' + subject.storageSuffix + '_notes';
            var curNotes = {};
            try { curNotes = JSON.parse(safeStorageGet(targetNotesKey) || '{}'); } catch (e) {}
            var srcNotesCandidates = [];
            if (srcPrefix) srcNotesCandidates.push(srcPrefix + ch.id + '_' + subject.storageSuffix + '_notes');
            if (includeLegacyUnprefixed) srcNotesCandidates.push(ch.id + '_' + subject.storageSuffix + '_notes');
            srcNotesCandidates.forEach(function (nk) {
              var nVal = safeStorageGet(nk);
              if (nVal) {
                try {
                  var nobj = JSON.parse(nVal);
                  Object.keys(nobj).forEach(function (qk) {
                    if (!curNotes[qk] && nobj[qk]) curNotes[qk] = nobj[qk];
                  });
                } catch (e) {}
              }
            });
            if (Object.keys(curNotes).length > 0) {
              safeStorageSet(tmpPrefix + targetNotesKey, JSON.stringify(curNotes));
            }

            // SM-2
            var targetSm2Key = 'user_guest_sm2_' + subject.id + '_' + ch.id;
            var curSm2 = {};
            try { curSm2 = JSON.parse(safeStorageGet(targetSm2Key) || '{}'); } catch (e) {}
            var srcSm2Candidates = [];
            if (srcPrefix) srcSm2Candidates.push(srcPrefix + 'sm2_' + subject.id + '_' + ch.id);
            if (includeLegacyUnprefixed) srcSm2Candidates.push('sm2_' + subject.id + '_' + ch.id);
            srcSm2Candidates.forEach(function (smk) {
              var smVal = safeStorageGet(smk);
              if (smVal) {
                try {
                  var smObj = JSON.parse(smVal);
                  Object.keys(smObj).forEach(function (qk) {
                    var sItem = smObj[qk];
                    var cItem = curSm2[qk];
                    if (!cItem || (sItem && sItem.updatedAt && (!cItem.updatedAt || sItem.updatedAt > cItem.updatedAt))) {
                      curSm2[qk] = sItem;
                    }
                  });
                } catch (e) {}
              }
            });
            if (Object.keys(curSm2).length > 0) {
              safeStorageSet(tmpPrefix + targetSm2Key, JSON.stringify(curSm2));
            }
          });
        });

        // 标注
        for (var l = 0; l < localStorage.length; l++) {
          var lk = localStorage.key(l);
          if (!lk) continue;
          if (srcPrefix && lk.indexOf(srcPrefix + 'annot_') === 0) {
            var rawAnnot = safeStorageGet(lk);
            var annotSub = lk.substring(srcPrefix.length);
            var tKey = 'user_guest_' + annotSub;
            if (!safeStorageGet(tKey) && rawAnnot) {
              safeStorageSet(tmpPrefix + tKey, rawAnnot);
            }
          } else if (includeLegacyUnprefixed && lk.indexOf('annot_') === 0 && lk.indexOf('user_') !== 0) {
            var srcRaw = safeStorageGet(lk);
            var srcK = normalizeAnnotSrc(lk.substring('annot_'.length));
            var tK = annotKey(srcK);
            if (!safeStorageGet(tK) && srcRaw) {
              safeStorageSet(tmpPrefix + tK, srcRaw);
            }
          }
        }

        // 英语词汇
        var targetEngKey = 'user_guest_kaoyan_english_vocabulary_v2';
        var engCandidates = [];
        if (srcPrefix) engCandidates.push(srcPrefix + 'kaoyan_english_vocabulary_v2');
        if (includeLegacyUnprefixed) engCandidates.push('kaoyan_english_vocabulary_v2');
        engCandidates.forEach(function (ek) {
          var eVal = safeStorageGet(ek);
          if (eVal) {
            try {
              var eObj = JSON.parse(eVal);
              if (eObj && Array.isArray(eObj.items) && !safeStorageGet(targetEngKey)) {
                safeStorageSet(tmpPrefix + targetEngKey, eVal);
              }
            } catch (e) {}
          }
        });

        // UI 偏好
        var uiKeys = ['ui_filters', 'kaoyan_ui_filters', 'kaoyan_resume', 'kaoyan_subject', 'kaoyan_review_session'];
        uiKeys.forEach(function (uk) {
          var targetUk = 'user_guest_' + uk.replace(/^kaoyan_/, '');
          var cand = [];
          if (srcPrefix) cand.push(srcPrefix + uk);
          if (includeLegacyUnprefixed) cand.push(uk);
          cand.forEach(function (k) {
            var uVal = safeStorageGet(k);
            if (uVal && !safeStorageGet(targetUk)) {
              safeStorageSet(tmpPrefix + targetUk, uVal);
            }
          });
        });

        // 3. 校验临时键并提交写入正式目标键
        var tmpKeys = [];
        for (var t = 0; t < localStorage.length; t++) {
          var tk = localStorage.key(t);
          if (tk && tk.indexOf(tmpPrefix) === 0) tmpKeys.push(tk);
        }
        tmpKeys.forEach(function (tk) {
          var actualTargetKey = tk.substring(tmpPrefix.length);
          var content = safeStorageGet(tk);
          if (content !== null) {
            safeStorageSet(actualTargetKey, content);
          }
          safeStorageRemove(tk); // 清理临时键
        });

        // 4. 源键严格只读保留，禁止 removeItem(sourceKey)
        // 5. 写入幂等完成标记
        safeStorageSet('kaoyan_migration_idempotent_v2', JSON.stringify({
          schemaVersion: 2,
          completedAt: new Date().toISOString(),
          sourceUid: sourceUid || 'legacy_unprefixed',
          checksum: fullBackup.checksum
        }));

        loadAnnotations();
      } catch (err) {
        console.error('[migration] 执行数据迁移失败，执行回滚:', err);
        // 清理所有残留临时键
        for (var r = 0; r < localStorage.length; r++) {
          var rk = localStorage.key(r);
          if (rk && rk.indexOf(tmpPrefix) === 0) safeStorageRemove(rk);
        }
      }
    }

    // ===== 完整学习记录导出与导入 =====
    async function exportFullStudyBackup(isSilentSnapshot) {
      var payload = {
        statuses: {},
        notes: {},
        annotations: {},
        sm2: {},
        qBad: {},
        sBad: {},
        resume: safeStorageGet('user_guest_kaoyan_resume') || null,
        english: safeStorageGet('user_guest_kaoyan_english_vocabulary_v2') || null,
        studyAnalytics: {
          settings: safeStorageGet('user_guest_study_dashboard_settings_v1') || null,
          events: safeStorageGet('user_guest_study_events_v1') || null
        },
        uiPreferences: {
          filters: safeStorageGet('user_guest_ui_filters') || null,
          subject: safeStorageGet('user_guest_kaoyan_subject') || null,
          mathSolutionPref: safeStorageGet('user_guest_math_ui_solution') || null,
          proSolutionPref: safeStorageGet('user_guest_professional_ui_solution') || null,
          reviewSession: safeStorageGet('user_guest_kaoyan_review_session') || null
        },
        dailyStudyWheelHistory: safeStorageGet(userStoragePrefix() + 'daily_study_wheel_history_v1') || null,
        dailyStudyWheelRoundsV2: safeStorageGet(userStoragePrefix() + 'daily_study_wheel_rounds_v2') || null,
        dailyStudyWheelDaily: safeStorageGet(userStoragePrefix() + 'daily_study_wheel_daily_v1') || null,
        dailyStudyWheelUndo: safeStorageGet(userStoragePrefix() + 'daily_study_wheel_undo_v1') || null,
        dailyMathWheel: safeStorageGet(userStoragePrefix() + 'daily_math_wheel_v1') || null,
        examResults: safeStorageGet(window.ExamResults.key(userStoragePrefix())) || null,
        camp14State: safeStorageGet(userStoragePrefix() + 'kaoyan_camp14_state_v1') || null,
        noteImages: null
      };

      if (!isSilentSnapshot && window.NotesImageStore && typeof window.NotesImageStore.exportAllImages === 'function') {
        payload.noteImages = await window.NotesImageStore.exportAllImages();
      } else {
        delete payload.noteImages;
      }

      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('user_guest_') !== 0) continue;
        var val = safeStorageGet(k);
        if (!val) continue;
        if (k.endsWith('_status')) payload.statuses[k] = val;
        else if (k.endsWith('_notes')) payload.notes[k] = val;
        else if (k.indexOf('_annot_') !== -1) payload.annotations[k] = val;
        else if (k.indexOf('_sm2_') !== -1) payload.sm2[k] = val;
        else if (k.endsWith('_qbad')) payload.qBad[k] = val;
        else if (k.endsWith('_sbad')) payload.sBad[k] = val;
      }

      var exportObj = {
        schemaVersion: 3,
        appVersion: '2.2.0',
        exportedAt: new Date().toISOString(),
        sourceOrigin: window.location.origin,
        checksumAlgorithm: 'SHA-256',
        checksum: '',
        payload: payload
      };

      var payloadStr = JSON.stringify(payload);
      exportObj.checksum = await computeSha256(payloadStr);
      var jsonStr = JSON.stringify(exportObj, null, 2);

      if (isSilentSnapshot) {
        safeStorageSet('kaoyan_backup_before_overwrite_' + Date.now(), jsonStr);
        return jsonStr;
      }

      // 下载文件 kaoyan-tiku-backup-YYYY-MM-DD.json
      var blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      var d = new Date();
      var dateStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var filename = 'kaoyan-tiku-backup-' + dateStr + '.json';
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
    }

    var _pendingImportObj = null;
    async function handleBackupFileSelected(file) {
      if (!file) return;
      try {
        var text = await file.text();
        var data = JSON.parse(text);
        if (!data || typeof data !== 'object' || !data.payload) {
          alert('文件格式错误：未检测到合法的题库备份数据');
          return;
        }
        if (data.schemaVersion && data.schemaVersion > 3) {
          alert('该备份来自更新版本的题库 (schemaVersion: ' + data.schemaVersion + ')，当前版本可能无法完全解析');
        }
        if (data.checksum && data.checksumAlgorithm === 'SHA-256') {
          var calcChecksum = await computeSha256(JSON.stringify(data.payload));
          if (calcChecksum !== data.checksum) {
            console.warn('[import] 校验码不匹配', calcChecksum, data.checksum);
          }
        }
        _pendingImportObj = data;

        // 计算导入概览
        var p = data.payload;
        var statusCount = Object.keys(p.statuses || {}).length;
        var notesCount = Object.keys(p.notes || {}).length;
        var annotCount = Object.keys(p.annotations || {}).length;
        var sm2Count = Object.keys(p.sm2 || {}).length;
        var englishCount = 0;
        try {
          var engObj = typeof p.english === 'string' ? JSON.parse(p.english) : p.english;
          if (engObj && Array.isArray(engObj.items)) englishCount = engObj.items.length;
        } catch (e) {}

        var analyticsEventsCount = 0;
        try {
          if (p.studyAnalytics && p.studyAnalytics.events) {
            var evArr = typeof p.studyAnalytics.events === 'string' ? JSON.parse(p.studyAnalytics.events) : p.studyAnalytics.events;
            if (Array.isArray(evArr)) analyticsEventsCount = evArr.length;
          }
        } catch (e) {}

        var summaryEl = document.getElementById('backupImportSummary');
        if (summaryEl) {
          summaryEl.innerHTML = '<b>备份导出时间：</b>' + (data.exportedAt || '未知') + '<br>' +
            '<b>包含数据项：</b><br>' +
            '• 章节进度记录：' + statusCount + ' 份<br>' +
            '• 题目笔记记录：' + notesCount + ' 份<br>' +
            '• 图片手绘标注：' + annotCount + ' 处<br>' +
            '• SM-2 复习规划：' + sm2Count + ' 份<br>' +
            '• 英语词汇记录：' + englishCount + ' 词' +
            (analyticsEventsCount > 0 ? ('<br>• 学习行为事件：' + analyticsEventsCount + ' 条') : '');
        }

        var modal = document.getElementById('backupImportModal');
        if (modal) {
          modal.style.display = 'flex';
          modal.hidden = false;
        }
      } catch (err) {
        alert('读取备份文件失败：' + (err.message || err));
      }
    }

    async function applyImportPayload(mode) {
      var modal = document.getElementById('backupImportModal');
      if (modal) {
        modal.style.display = 'none';
        modal.hidden = true;
      }
      if (!_pendingImportObj || !_pendingImportObj.payload) return;
      var p = _pendingImportObj.payload;

      // 先校验备份里的真题统计；损坏字段不应覆盖现有记录。
      var importedExamResults = null;
      if (p.examResults) {
        try {
          importedExamResults = typeof p.examResults === 'string' ? JSON.parse(p.examResults) : p.examResults;
          if (!importedExamResults || typeof importedExamResults !== 'object' || Array.isArray(importedExamResults)) importedExamResults = null;
        } catch (error) { importedExamResults = null; }
      }

      if (mode === 'overwrite') {
        // 覆盖前必须先自动生成一份当前数据备份并可供下载
        await exportFullStudyBackup(true);
        // 覆盖写入
        if (p.statuses) Object.keys(p.statuses).forEach(function (k) { safeStorageSet(k, p.statuses[k]); });
        if (p.notes) Object.keys(p.notes).forEach(function (k) { safeStorageSet(k, p.notes[k]); });
        if (p.annotations) Object.keys(p.annotations).forEach(function (k) { safeStorageSet(k, p.annotations[k]); });
        if (p.sm2) Object.keys(p.sm2).forEach(function (k) { safeStorageSet(k, p.sm2[k]); });
        if (p.qBad) Object.keys(p.qBad).forEach(function (k) { safeStorageSet(k, p.qBad[k]); });
        if (p.sBad) Object.keys(p.sBad).forEach(function (k) { safeStorageSet(k, p.sBad[k]); });
        if (importedExamResults) safeStorageSet(window.ExamResults.key(userStoragePrefix()), JSON.stringify(importedExamResults));
        if (p.resume) safeStorageSet('user_guest_kaoyan_resume', typeof p.resume === 'string' ? p.resume : JSON.stringify(p.resume));
        if (p.english) safeStorageSet('user_guest_kaoyan_english_vocabulary_v2', typeof p.english === 'string' ? p.english : JSON.stringify(p.english));
        if (p.studyAnalytics) {
          if (p.studyAnalytics.settings) {
            safeStorageSet('user_guest_study_dashboard_settings_v1', p.studyAnalytics.settings);
          }
          if (p.studyAnalytics.events) {
            safeStorageSet('user_guest_study_events_v1', p.studyAnalytics.events);
          }
        }
        if (p.uiPreferences) {
          if (p.uiPreferences.filters) safeStorageSet('user_guest_ui_filters', p.uiPreferences.filters);
          if (p.uiPreferences.subject) safeStorageSet('user_guest_kaoyan_subject', p.uiPreferences.subject);
        }
        if (p.dailyStudyWheelHistory) {
          safeStorageSet(
            userStoragePrefix() + 'daily_study_wheel_history_v1',
            typeof p.dailyStudyWheelHistory === 'string'
              ? p.dailyStudyWheelHistory
              : JSON.stringify(p.dailyStudyWheelHistory)
          );
        }
        if (p.dailyStudyWheelRoundsV2) {
          safeStorageSet(
            userStoragePrefix() + 'daily_study_wheel_rounds_v2',
            typeof p.dailyStudyWheelRoundsV2 === 'string'
              ? p.dailyStudyWheelRoundsV2
              : JSON.stringify(p.dailyStudyWheelRoundsV2)
          );
        }
        if (p.dailyStudyWheelDaily) {
          safeStorageSet(
            userStoragePrefix() + 'daily_study_wheel_daily_v1',
            typeof p.dailyStudyWheelDaily === 'string'
              ? p.dailyStudyWheelDaily
              : JSON.stringify(p.dailyStudyWheelDaily)
          );
        }
        if (p.dailyStudyWheelUndo) {
          safeStorageSet(
            userStoragePrefix() + 'daily_study_wheel_undo_v1',
            typeof p.dailyStudyWheelUndo === 'string'
              ? p.dailyStudyWheelUndo
              : JSON.stringify(p.dailyStudyWheelUndo)
          );
        }
        if (p.dailyMathWheel) {
          safeStorageSet(
            userStoragePrefix() + 'daily_math_wheel_v1',
            typeof p.dailyMathWheel === 'string'
              ? p.dailyMathWheel
              : JSON.stringify(p.dailyMathWheel)
          );
        }
      } else {
        // 合并模式 (merge)：仅填补缺失或合并新词，不覆盖已有进度
        if (importedExamResults) {
          var examKey = window.ExamResults.key(userStoragePrefix());
          var currentExamResults = window.ExamResults.read(localStorage, userStoragePrefix());
          Object.keys(importedExamResults).forEach(function (id) {
            if (!Object.prototype.hasOwnProperty.call(currentExamResults, id)) currentExamResults[id] = importedExamResults[id];
          });
          safeStorageSet(examKey, JSON.stringify(currentExamResults));
        }
        if (p.statuses) {
          Object.keys(p.statuses).forEach(function (k) {
            var cur = {};
            try { cur = JSON.parse(safeStorageGet(k) || '{}'); } catch (e) {}
            var imp = {};
            try { imp = JSON.parse(p.statuses[k] || '{}'); } catch (e) {}
            var changed = false;
            Object.keys(imp).forEach(function (idx) {
              if (cur[idx] === undefined && imp[idx]) { cur[idx] = imp[idx]; changed = true; }
            });
            if (changed) safeStorageSet(k, JSON.stringify(cur));
          });
        }
        if (p.notes) {
          Object.keys(p.notes).forEach(function (k) {
            var cur = {};
            try { cur = JSON.parse(safeStorageGet(k) || '{}'); } catch (e) {}
            var imp = {};
            try { imp = JSON.parse(p.notes[k] || '{}'); } catch (e) {}
            var changed = false;
            Object.keys(imp).forEach(function (qk) {
              if (!cur[qk] && imp[qk]) { cur[qk] = imp[qk]; changed = true; }
            });
            if (changed) safeStorageSet(k, JSON.stringify(cur));
          });
        }
        if (p.annotations) {
          Object.keys(p.annotations).forEach(function (k) {
            if (!safeStorageGet(k)) safeStorageSet(k, p.annotations[k]);
          });
        }
        if (p.sm2) {
          Object.keys(p.sm2).forEach(function (k) {
            var cur = {};
            try { cur = JSON.parse(safeStorageGet(k) || '{}'); } catch (e) {}
            var imp = {};
            try { imp = JSON.parse(p.sm2[k] || '{}'); } catch (e) {}
            var changed = false;
            Object.keys(imp).forEach(function (qk) {
              var sItem = imp[qk];
              var cItem = cur[qk];
              if (!cItem || (sItem && sItem.updatedAt && (!cItem.updatedAt || sItem.updatedAt > cItem.updatedAt))) {
                cur[qk] = sItem;
                changed = true;
              }
            });
            if (changed) safeStorageSet(k, JSON.stringify(cur));
          });
        }
        if (p.english) {
          try {
            var impEng = typeof p.english === 'string' ? JSON.parse(p.english) : p.english;
            var curEng = JSON.parse(safeStorageGet('user_guest_kaoyan_english_vocabulary_v2') || '{"items":[]}');
            if (impEng && Array.isArray(impEng.items)) {
              var curIds = new Set(curEng.items.map(function (it) { return it.id; }));
              var changed = false;
              impEng.items.forEach(function (it) {
                if (!curIds.has(it.id)) { curEng.items.push(it); changed = true; }
              });
              if (changed) safeStorageSet('user_guest_kaoyan_english_vocabulary_v2', JSON.stringify(curEng));
            }
          } catch (e) {}
        }
        if (p.studyAnalytics) {
          var settingsKey = 'user_guest_study_dashboard_settings_v1';
          var eventsKey = 'user_guest_study_events_v1';
          if (p.studyAnalytics.settings && !safeStorageGet(settingsKey)) {
            safeStorageSet(settingsKey, p.studyAnalytics.settings);
          }
          try {
            var currentEvents = JSON.parse(safeStorageGet(eventsKey) || '[]');
            var importedEvents = JSON.parse(p.studyAnalytics.events || '[]');
            if (!Array.isArray(currentEvents)) currentEvents = [];
            if (!Array.isArray(importedEvents)) importedEvents = [];
            var ids = new Set(currentEvents.map(function (item) { return item && item.id; }));
            importedEvents.forEach(function (item) {
              if (item && item.id && !ids.has(item.id)) {
                currentEvents.push(item);
                ids.add(item.id);
              }
            });
            currentEvents.sort(function (a, b) { return Number(a.ts) - Number(b.ts); });
            if (currentEvents.length > 10000) currentEvents = currentEvents.slice(-10000);
            safeStorageSet(eventsKey, JSON.stringify(currentEvents));
          } catch (error) {
            console.warn('[import] study analytics merge failed', error);
          }
        }
        if (p.dailyStudyWheelHistory) {
          try {
            var histKey = userStoragePrefix() + 'daily_study_wheel_history_v1';
            var curHistRaw = safeStorageGet(histKey);
            var impH = typeof p.dailyStudyWheelHistory === 'string' ? JSON.parse(p.dailyStudyWheelHistory) : p.dailyStudyWheelHistory;
            if (!curHistRaw) {
              safeStorageSet(histKey, JSON.stringify(impH));
            } else {
              var curH = JSON.parse(curHistRaw);
              ['math', 'major'].forEach(function (sub) {
                if (!curH[sub]) curH[sub] = { round: 1, completed: [] };
                if (!impH[sub]) return;
                curH[sub].round = Math.max(curH[sub].round || 1, impH[sub].round || 1);
                var set = new Set(curH[sub].completed.map(function (c) { return c && c.chapterId; }));
                (impH[sub].completed || []).forEach(function (c) {
                  if (c && c.chapterId && !set.has(c.chapterId)) {
                    curH[sub].completed.push(c);
                    set.add(c.chapterId);
                  }
                });
              });
              safeStorageSet(histKey, JSON.stringify(curH));
            }
          } catch (e) {
            console.warn('[import] dailyStudyWheelHistory merge failed', e);
          }
        }
        if (p.dailyStudyWheelDaily) {
          try {
            var dailyKey = userStoragePrefix() + 'daily_study_wheel_daily_v1';
            var curDailyRaw = safeStorageGet(dailyKey);
            var impD = typeof p.dailyStudyWheelDaily === 'string' ? JSON.parse(p.dailyStudyWheelDaily) : p.dailyStudyWheelDaily;
            if (!curDailyRaw) {
              safeStorageSet(dailyKey, JSON.stringify(impD));
            } else {
              var curD = JSON.parse(curDailyRaw);
              if (impD && impD.date && curD && curD.date) {
                if (impD.date > curD.date) {
                  safeStorageSet(dailyKey, JSON.stringify(impD));
                } else if (impD.date === curD.date) {
                  ['math', 'major'].forEach(function (sub) {
                    if (!curD[sub]) curD[sub] = { rounds: [] };
                    if (!impD[sub]) return;
                    var rSet = new Set(curD[sub].rounds.map(function (r) { return r && r.chapterId; }));
                    (impD[sub].rounds || []).forEach(function (r) {
                      if (r && r.chapterId && !rSet.has(r.chapterId)) {
                        curD[sub].rounds.push(r);
                        rSet.add(r.chapterId);
                      }
                    });
                  });
                  safeStorageSet(dailyKey, JSON.stringify(curD));
                }
              }
            }
          } catch (e) {
            console.warn('[import] dailyStudyWheelDaily merge failed', e);
          }
        }
        if (p.dailyStudyWheelRoundsV2) {
          try {
            var r2Key = userStoragePrefix() + 'daily_study_wheel_rounds_v2';
            var curR2Raw = safeStorageGet(r2Key);
            if (!curR2Raw) {
              safeStorageSet(r2Key, typeof p.dailyStudyWheelRoundsV2 === 'string' ? p.dailyStudyWheelRoundsV2 : JSON.stringify(p.dailyStudyWheelRoundsV2));
            } else {
              var curR2 = JSON.parse(curR2Raw);
              var impR2 = typeof p.dailyStudyWheelRoundsV2 === 'string' ? JSON.parse(p.dailyStudyWheelRoundsV2) : p.dailyStudyWheelRoundsV2;
              if (impR2 && impR2.date && curR2 && curR2.date && impR2.date > curR2.date) {
                safeStorageSet(r2Key, JSON.stringify(impR2));
              } else if (impR2 && impR2.date === curR2.date) {
                ['math', 'major'].forEach(function (subk) {
                  var curList = Array.isArray(curR2[subk]) ? curR2[subk] : (curR2[subk] && curR2[subk].rounds) || [];
                  var impList = Array.isArray(impR2[subk]) ? impR2[subk] : (impR2[subk] && impR2[subk].rounds) || [];
                  if (impList.length > curList.length) {
                    curR2[subk] = impList;
                  }
                });
                safeStorageSet(r2Key, JSON.stringify(curR2));
              }
            }
          } catch (e) {
            console.warn('[import] dailyStudyWheelRoundsV2 merge failed', e);
          }
        }
        if (p.dailyMathWheel) {
          try {
            var wheelKey = userStoragePrefix() + 'daily_math_wheel_v1';
            var curWheelRaw = safeStorageGet(wheelKey);
            if (!curWheelRaw) {
              safeStorageSet(wheelKey, typeof p.dailyMathWheel === 'string' ? p.dailyMathWheel : JSON.stringify(p.dailyMathWheel));
            } else {
              var curW = JSON.parse(curWheelRaw);
              var impW = typeof p.dailyMathWheel === 'string' ? JSON.parse(p.dailyMathWheel) : p.dailyMathWheel;
              if ((!curW || !curW.result) && (impW && impW.result)) {
                safeStorageSet(wheelKey, JSON.stringify(impW));
              } else if (impW && impW.date && curW && curW.date && impW.date > curW.date) {
                safeStorageSet(wheelKey, JSON.stringify(impW));
              }
            }
          } catch (e) {
            console.warn('[import] dailyMathWheel merge failed', e);
          }
        }
      }

      loadAnnotations();
      await initAppSession();
      if (window.StudyAnalytics && typeof window.StudyAnalytics.render === 'function') {
        window.StudyAnalytics.render();
      }
      if (window.DailyStudyWheel && typeof window.DailyStudyWheel.render === 'function') {
        window.DailyStudyWheel.render();
      }
      if (window.DailyMathWheel && typeof window.DailyMathWheel.render === 'function') {
        window.DailyMathWheel.render();
      }
      if (p && p.camp14State) {
        try {
          var c14Key = userStoragePrefix() + 'kaoyan_camp14_state_v1';
          var impC14 = typeof p.camp14State === 'string' ? JSON.parse(p.camp14State) : p.camp14State;
          if (mode === 'overwrite') {
            safeStorageSet(c14Key, JSON.stringify(impC14));
          } else {
            var curC14Raw = safeStorageGet(c14Key);
            var curC14 = curC14Raw ? JSON.parse(curC14Raw) : {};
            curC14.checked = Object.assign({}, curC14.checked || {}, impC14.checked || {});
            curC14.manualDone = Object.assign({}, curC14.manualDone || {}, impC14.manualDone || {});
            curC14.dayNotes = Object.assign({}, curC14.dayNotes || {}, impC14.dayNotes || {});
            var seenMockIds = new Set((curC14.elasticMocks || []).map(function (m) { return m && m.id; }));
            var mergedMocks = Array.isArray(curC14.elasticMocks) ? curC14.elasticMocks.slice() : [];
            (Array.isArray(impC14.elasticMocks) ? impC14.elasticMocks : []).forEach(function (m) {
              if (m && m.id && !seenMockIds.has(m.id)) {
                seenMockIds.add(m.id);
                mergedMocks.push(m);
              }
            });
            curC14.elasticMocks = mergedMocks;
            safeStorageSet(c14Key, JSON.stringify(curC14));
          }
        } catch (e) {
          console.warn('[import] camp14State restore failed', e);
        }
      }
      if (p && p.noteImages && window.NotesImageStore && typeof window.NotesImageStore.importAllImages === 'function') {
        await window.NotesImageStore.importAllImages(p.noteImages, mode === 'overwrite');
      }
      if (window.KaoyanCamp14 && typeof window.KaoyanCamp14.render === 'function') {
        window.KaoyanCamp14.render();
      }
      alert(mode === 'overwrite' ? '已成功覆盖恢复学习记录！' : '已成功合并学习记录！');
    }
    function saveStatuses() {
      saveIndexedObj(statuses,
        function (ch, val) { 
          localStorage.setItem(chapterStatusKey(ch), val); 
        },
        function (ch) { 
          localStorage.removeItem(chapterStatusKey(ch)); 
        });
    }
    function loadQBad() {
      qBad = loadIndexedObj(function (ch) { return localStorage.getItem(userStoragePrefix() + ch.id + '_' + curSubject.storageSuffix + '_qbad'); });
    }
    function saveQBad() {
      saveIndexedObj(qBad,
        function (ch, val) { 
          localStorage.setItem(userStoragePrefix() + ch.id + '_' + curSubject.storageSuffix + '_qbad', val); 
        },
        function (ch) { 
          localStorage.removeItem(userStoragePrefix() + ch.id + '_' + curSubject.storageSuffix + '_qbad'); 
        });
    }
    function loadSBad() {
      sBad = loadIndexedObj(function (ch) { return localStorage.getItem(userStoragePrefix() + ch.id + '_' + curSubject.storageSuffix + '_sbad'); });
    }
    function saveSBad() {
      saveIndexedObj(sBad,
        function (ch, val) { 
          localStorage.setItem(userStoragePrefix() + ch.id + '_' + curSubject.storageSuffix + '_sbad', val); 
        },
        function (ch) { 
          localStorage.removeItem(userStoragePrefix() + ch.id + '_' + curSubject.storageSuffix + '_sbad'); 
        });
    }

    // ===== 全局 UI 状态持久化（跨会话记忆） =====
    // 全局键：状态筛选（跨章节/科目保持）；科目键：解析显示偏好（showSolution 当前态 + defaultShowSolution 默认态）
    // 均带用户前缀：换账号不串入他人筛选/偏好
    function globalUIFilterKey() { return userStoragePrefix() + 'ui_filters'; }
    function uiSolutionStorageKey() { return userStoragePrefix() + curSubjectId + '_ui_solution'; }

    function loadGlobalFilters() {
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem(globalUIFilterKey())); } catch (e) { saved = null; }
      if (!saved || !Array.isArray(saved) || saved.length === 0) {
        currentFilters = new Set(['all']);
        return;
      }
      // 只保留合法筛选键；「全部」与其他组合互斥
      var valid = ['all', 'proficient', 'vague', 'wrong', 'unmarked'].filter(function (k) { return saved.indexOf(k) !== -1; });
      if (valid.indexOf('all') !== -1) currentFilters = new Set(['all']);
      else if (valid.length > 0) currentFilters = new Set(valid);
      else currentFilters = new Set(['all']);
    }
    function saveGlobalFilters() {
      try { localStorage.setItem(globalUIFilterKey(), JSON.stringify(Array.from(currentFilters))); } catch (e) {}
    }

    function loadSolutionPref() {
      var v = null;
      try { v = JSON.parse(localStorage.getItem(uiSolutionStorageKey())); } catch (e) { v = null; }
      // 兼容旧版无前缀键（shu1_ui_solution 等）：账号隔离改造后新键为空时回退读旧键，
      // 避免老用户解析显示偏好（默认显示/隐藏）在首次加载时丢失。
      if (!v) {
        var legacyKey = curSubjectId + '_ui_solution';
        if (legacyKey !== uiSolutionStorageKey()) {
          try { v = JSON.parse(localStorage.getItem(legacyKey)); } catch (e) { v = null; }
        }
      }
      if (v && typeof v.def === 'boolean') defaultShowSolution = v.def;
      else defaultShowSolution = false;
      if (v && typeof v.show === 'boolean') showSolution = v.show;
      else showSolution = defaultShowSolution;
    }
    function saveSolutionPref() {
      try { localStorage.setItem(uiSolutionStorageKey(), JSON.stringify({ show: !!showSolution, def: !!defaultShowSolution })); } catch (e) {}
    }

    // ===== 笔记数据（按书分离：复合键 '<源章节id>::<label>'） =====
    // 合并章节的 1000题 段笔记落到 1000题 伴章的存储对象（键 1-1），自身段落到本章对象（键 例1-1）。
    // 复合键含源章节 id，天然避免「30讲例1-1」与「1000题1-1」互相覆盖。
    let notesData = {};
    let notesDirty = false; // 笔记编辑态是否有未保存改动（用于切题/切章/切科目时自动保存）
    function notesSourceId(idx) {
      const ch = getChapter();
      if (ch.q1000Total && idx >= ch.ownTotal) return chapterById(ch.q1000Id).id;
      return ch.id;
    }
    function loadNotes() {
      autoSaveNotes(); // 重建前先保存未提交的编辑内容（覆盖 applyResumeBook 等直接调 loadNotes 的路径）
      const ch = getChapter();
      notesData = {};
      const srcIds = [ch.id];
      if (ch.q1000Id) srcIds.push(ch.q1000Id);
      srcIds.forEach(function (cid) {
        let o = {};
        try { o = JSON.parse(localStorage.getItem(userStoragePrefix() + cid + '_' + curSubject.storageSuffix + '_notes')) || {}; } catch (e) { o = {}; }
        for (var k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) notesData[cid + '::' + k] = o[k]; }
      });
    }
    function saveNotes() {
      const ch = getChapter();
      const srcIds = [ch.id];
      if (ch.q1000Id) srcIds.push(ch.q1000Id);
      srcIds.forEach(function (cid) {
        const part = {};
        for (var k in notesData) {
          if (Object.prototype.hasOwnProperty.call(notesData, k) && k.indexOf(cid + '::') === 0) {
            part[k.substring(cid.length + 2)] = notesData[k];
          }
        }
        const key = userStoragePrefix() + cid + '_' + curSubject.storageSuffix + '_notes';
        const keys = Object.keys(part);
        if (keys.length > 0) {
          localStorage.setItem(key, JSON.stringify(part));
        } else {
          localStorage.removeItem(key); // 空源不写、清残留空对象
        }
      });
    }

    function getStatusClass(idx) {
      const s = statuses[idx];
      if (s === 'proficient') return 'proficient';
      if (s === 'familiar') return 'familiar';
      if (s === 'vague') return 'vague';
      if (s === 'rusty') return 'rusty';
      if (s === 'wrong') return 'wrong';
      return '';
    }

    // ===== 图片路径（按当前科目的 getImgPath） =====
        function getImgPath(idx) {
      const ch = getChapter();
      // 合并章节的 1000题 段：路径路由到 1000题 伴章（标签与目录均为 pb_ 前缀）
      if (ch.q1000Total && idx >= ch.ownTotal) {
        const qc = chapterById(ch.q1000Id);
        return curSubject.getImgPath(qc, qc.labels[idx - ch.ownTotal]);
      }
      return curSubject.getImgPath(ch, ch.labels[idx]);
    }


    // ===== 章节切换 =====
    function switchChapter(chapterId) {
      const ch = CHAPTERS.find(c => c.id === chapterId);
      if (!ch || ch.total === 0) { alert('该章节尚未导入'); return; }
      autoSaveNotes(); // 切章前保存未提交的笔记（loadNotes 会重建 notesData）
      currentChapterId = chapterId;
      current = 0;
      showSolution = defaultShowSolution;
      // 小题模式（F）是全局开关，切章不重置，跨章保持
      loadStatuses(); loadQBad(); loadSBad(); loadNotes(); loadSm2();
      // 每次切章先清除错题本返回状态（错题本跳题会在 switchTo 之后重新置位）
      showWrongBookReturnBtn(false);
      // 全局筛选跨章保持：不重置、不按章恢复，仅加载本章数据后定位到第一条筛中题
      updateFilterButtons();
      updateFilterCounts();
      // 优先恢复章节级停靠记录（切回某章回到上次停的题），再走定位逻辑。
      // 仅恢复位置，不恢复小题模式（全局开关由 F 控制，跨章保持）
      const chResume = loadChapterResume(ch.id);
      if (chResume) {
        current = chResume.idx;
        // 若全局筛选激活且恢复位置被筛掉，跳到第一条筛中题
        if (!isAllFilterActive()) {
          const filtered = getFilteredIndices();
          if (filtered.length > 0 && filtered.indexOf(current) === -1) current = filtered[0];
        }
        renderTitle();
        switchTo(current);
        return;
      }
      // 定位逻辑：无章节记忆时落在第一道可见题（源序第一条）。
      // 不再按 partOrder 跳到"第一分区第一个"——避免落到习题区导致按 A 跳回上一分区末尾。
      // partOrder 仅用于侧栏显示排序（renderNav），不影响切章落点。
      let target = 0;
      const filtered = getFilteredIndices();
      target = filtered.length > 0 ? filtered[0] : 0;
      renderTitle();
      // switchTo 内部已调用 renderStats + renderNav，此处不重复渲染
      switchTo(target);
    }

    function gotoPrevChapter() {
      let idx = CHAPTERS.findIndex(c => c.id === currentChapterId);
      for (let i = idx - 1; i >= 0; i--) { if (CHAPTERS[i].total > 0) { switchChapter(CHAPTERS[i].id); return; } }
    }
    function gotoNextChapter() {
      let idx = CHAPTERS.findIndex(c => c.id === currentChapterId);
      for (let i = idx + 1; i < CHAPTERS.length; i++) { if (CHAPTERS[i].total > 0) { switchChapter(CHAPTERS[i].id); return; } }
    }

    // ===== 章节标题栏（三级面板式下拉） =====
    function getUniqueWbs() {
      var wbs = [];
      CHAPTERS.forEach(function(c) { if (c.wb && wbs.indexOf(c.wb) === -1) wbs.push(c.wb); });
      return wbs;
    }

    // 关闭所有标题下拉面板
    function closeAllTitlePanels() {
      document.querySelectorAll('.title-trigger.open').forEach(function(t) { t.classList.remove('open'); });
      document.querySelectorAll('.title-panel.open').forEach(function(p) { p.classList.remove('open'); });
    }

    // 填充某个面板的选项
    function fillPanel(panelId, items, idKey, textKey, activeId, onClick) {
      var panel = document.getElementById(panelId);
      panel.innerHTML = '';
      items.forEach(function(item) {
        var btn = document.createElement('button');
        btn.className = 'title-option';
        if ((idKey ? item[idKey] : item) === activeId) btn.classList.add('active');
        btn.textContent = textKey ? item[textKey] : item;
        btn.addEventListener('click', function(e) {
          e.stopPropagation();
          closeAllTitlePanels();
          onClick(item);
        });
        panel.appendChild(btn);
      });
    }

    // 书籍展示名称 + 固定排序（按当前科目的 wbOrder）
    function getSortedWbs() {
      var existing = getUniqueWbs();
      var result = [];
      var order = curSubject ? curSubject.wbOrder : [];
      order.forEach(function(entry) {
        if (existing.indexOf(entry.wb) !== -1) result.push(entry);
      });
      return result;
    }

    // 填充书籍面板
    function fillWbPanel(activeWb) {
      var entries = getSortedWbs();
      fillPanel('panelWb', entries, 'wb', 'label', activeWb, function(entry) {
        document.getElementById('txtWb').textContent = entry.label;
        // 切书先尝试恢复该书的停靠位置；无记录才落到第一学科第一章节
        if (applyResumeBook(entry.wb)) return;
        var subjs = getSortedSubjs(entry.wb);
        if (subjs.length > 0) {
          var firstSubj = subjs[0];
          document.getElementById('txtSubj').textContent = firstSubj;
          fillSubjPanel(entry.wb, firstSubj);
          var firstCh = CHAPTERS.find(function(c) { return c.wb === entry.wb && c.subj === firstSubj; });
          if (firstCh) {
            document.getElementById('txtChapter').textContent = firstCh.short;
            fillChapterPanel(entry.wb, firstSubj, firstCh.id);
            switchChapter(firstCh.id);
          }
        }
      });
    }

    // 学科固定排序（按当前科目的 subjOrder）
    function getSortedSubjs(wb) {
      var subjs = [];
      CHAPTERS.forEach(function(c) { if (c.wb === wb && c.subj && subjs.indexOf(c.subj) === -1) subjs.push(c.subj); });
      var sorted = [];
      var order = curSubject ? curSubject.subjOrder : [];
      order.forEach(function(s) { if (subjs.indexOf(s) !== -1) sorted.push(s); });
      subjs.forEach(function(s) { if (sorted.indexOf(s) === -1) sorted.push(s); }); // 未列出的学科放末尾
      return sorted;
    }

    // 填充学科面板
    function fillSubjPanel(wb, activeSubj) {
      var subjs = getSortedSubjs(wb);
      fillPanel('panelSubj', subjs, null, null, activeSubj, function(subj) {
        document.getElementById('txtSubj').textContent = subj;
        var firstCh = CHAPTERS.find(function(c) { return c.wb === wb && c.subj === subj; });
        if (firstCh) {
          document.getElementById('txtChapter').textContent = firstCh.short;
          fillChapterPanel(wb, subj, firstCh.id);
          switchChapter(firstCh.id);
        }
      });
    }

    // 填充章节面板
    function fillChapterPanel(wb, subj, activeId) {
      var chs = CHAPTERS.filter(function(c) { return c.wb === wb && c.subj === subj; });
      fillPanel('panelChapter', chs, 'id', 'short', activeId, function(ch) {
        document.getElementById('txtChapter').textContent = ch.short;
        switchChapter(ch.id);
      });
    }

    function renderTitle() {
      var ch = getChapter();
      var wb = ch.wb || '';
      var subj = ch.subj || '';

      var wbLabel = getWbLabel(wb); // 按当前科目的 wbOrder 映射显示名
      document.getElementById('txtWb').textContent = wbLabel;
      document.getElementById('txtSubj').textContent = subj;
      document.getElementById('txtChapter').textContent = ch.short;

      fillWbPanel(wb);
      fillSubjPanel(wb, subj);
      fillChapterPanel(wb, subj, ch.id);

      // 学科下拉可见性：当前书籍仅一个学科时隐藏（标题栏只需 书籍+章节；
      // 数学各书有 高数/线代/概率论 三学科，保留学科下拉）
      var ddSubjEl = document.getElementById('ddSubj');
      if (ddSubjEl) ddSubjEl.style.display = getSortedSubjs(wb).length > 1 ? '' : 'none';
      renderExamEntry();
    }

    function renderExamEntry() {
      var reciteQuick = document.getElementById('btnPoliticsReciteQuick');
      if (reciteQuick) {
        reciteQuick.style.display = (getWorkbenchView() === 'practice' && !reviewSession && curSubjectId === 'politics') ? 'inline-flex' : 'none';
      }
      var form = document.getElementById('examEntry');
      if (!form) return;
      var chapter = getChapter();
      var visible = getWorkbenchView() === 'practice' && !reviewSession && window.ExamResults.isPaper(curSubjectId, chapter);
      form.hidden = !visible;
      if (!visible) return;
      var record = window.ExamResults.get(localStorage, userStoragePrefix(), curSubjectId, chapter.id);
      document.getElementById('examHours').value = record.minutes === null ? '' : Math.floor(record.minutes / 60);
      document.getElementById('examMinutes').value = record.minutes === null ? '' : record.minutes % 60;
      document.getElementById('examScore').value = record.score === null ? '' : record.score;
      document.getElementById('examEntryStatus').textContent = '';
    }

    document.addEventListener('DOMContentLoaded', function () {
      var form = document.getElementById('examEntry');
      if (!form) return;
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var status = document.getElementById('examEntryStatus');
        try {
          window.ExamResults.save(localStorage, userStoragePrefix(), curSubjectId, getChapter(), {
            hours: document.getElementById('examHours').value,
            minutes: document.getElementById('examMinutes').value,
            score: document.getElementById('examScore').value
          });
          status.textContent = '已保存';
        } catch (error) { status.textContent = error.name === 'QuotaExceededError' ? '存储空间不足' : error.message; }
      });
    });

    // 面板展开/收起 + 外部点击关闭
    (function () {
      document.addEventListener('DOMContentLoaded', function () {
        function togglePanel(ddId, trigId) {
          var trig = document.getElementById(trigId);
          var panel = document.getElementById(ddId.replace('dd', 'panel'));
          if (!trig || !panel) return;
          trig.addEventListener('click', function(e) {
            e.stopPropagation();
            // 复习中标题只读：不响应下拉点击（保留文本标签供查看书/模块/章节）
            if (reviewSession) return;
            var isOpen = panel.classList.contains('open');
            closeAllTitlePanels();
            if (!isOpen) {
              panel.classList.add('open');
              trig.classList.add('open');
            }
          });
        }
        togglePanel('ddWb', 'trigWb');
        togglePanel('ddSubj', 'trigSubj');
        togglePanel('ddChapter', 'trigChapter');
        togglePanel('ddWbWrongbook', 'trigWbWrongbook');

        document.addEventListener('click', function(e) {
          var openPanels = document.querySelectorAll('.title-panel.open');
          if (openPanels.length === 0) return;
          var inside = false;
          openPanels.forEach(function(p) { if (p.parentElement.contains(e.target)) inside = true; });
          if (!inside) closeAllTitlePanels();
        });
      });
    })();

    // ===== 自动分区：从 label 推断所属类别（按当前科目） =====
    // 合并章节（1000题并入）分区顺序为 例题 → 习题 → 1000题；其余章节用科目 partOrder
    function getPartOrder() {
      const ch = getChapter();
      if (ch && ch.q1000Total) return ['例题', '习题', '1000题'];
      return curSubject ? curSubject.partOrder : ['例题', '习题'];
    }

    function classifyLabel(label) {
      return curSubject ? curSubject.classifyLabel(label) : (label.startsWith('例') ? '例题' : '习题');
    }

    // ===== 渲染章节统计面板 =====
    // 合并章节（1000题并入）按书分两块统计：第1块=自身部分，第2块=1000题部分；
    // 进度分别累计，实现「进度按书分开」。非合并章节单块渲染（与现状一致）。
    function renderStats() {
      const ch = getChapter();
      const hasMerge = ch && ch.q1000Total;
      const segs = hasMerge
        ? [{ label: getWbLabel(ch.wb), start: 0, len: ch.ownTotal },
           { label: '1000题', start: ch.ownTotal, len: ch.q1000Total }]
        : [{ label: '', start: 0, len: ch.total }];
      const html = segs.map(function (seg) {
        let lv5 = 0, lv4 = 0, lv3 = 0, lv2 = 0, lv1 = 0, un = 0;
        for (let i = seg.start; i < seg.start + seg.len; i++) {
          const s = statuses[i];
          if (s === 'proficient') lv5++;
          else if (s === 'familiar') lv4++;
          else if (s === 'vague') lv3++;
          else if (s === 'rusty') lv2++;
          else if (s === 'wrong') lv1++;
          else un++;
        }
        const done = lv5 + lv4 + lv3 + lv2 + lv1;
        const pct = seg.len > 0 ? Math.round(done / seg.len * 100) : 0;
        return '<div class="stats-seg">' +
          (seg.label ? '<div class="stats-seg-label">' + seg.label + '</div>' : '') +
          '<div class="stats-bar-wrap"><div class="stats-bar-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="stats-counts">' +
            '<span><span class="sc-dot" style="background:#389E0D"></span>熟练 ' + lv5 + '</span>' +
            '<span><span class="sc-dot" style="background:#7CB305"></span>较熟 ' + lv4 + '</span>' +
            '<span><span class="sc-dot" style="background:#FBC02D"></span>模糊 ' + lv3 + '</span>' +
            '<span><span class="sc-dot" style="background:#F57C00"></span>困难 ' + lv2 + '</span>' +
            '<span><span class="sc-dot" style="background:#D32F2F"></span>不会 ' + lv1 + '</span>' +
            '<span><span class="sc-dot" style="background:#bbb"></span>未做 ' + un + '</span>' +
          '</div>' +
        '</div>';
      }).join('');
      document.getElementById('statsPanel').innerHTML = html;
    }


    // ===== 全局仪表盘（环形热力图） =====
    // 书籍列表按当前科目（数学 4 本），用 getSortedWbs()
    var dashboardOpen = false;
    var activeWorkbenchView = 'practice';
    var wrongBookOpen = false;
    var sm2PanelOpen = false;
    // 全局进度处于详情视图时，用于「返回总览」按钮与鼠标后退键回总览
    var dashboardDetailReturn = false;
    var wrongBookReturn = false;

    function getBookChapters(wb, chapters) {
      // 第0讲（statsWb='1000题' 但 wb 已改 '基础30讲'）按 statsWb 归属统计书
      return (chapters || CHAPTERS).filter(function(c) { return (c.statsWb || c.wb) === wb && c.total > 0; });
    }

    function getChProgress(ch, subject) {
      var key = subject ? userStoragePrefix() + ch.id + '_' + subject.storageSuffix + '_status' : chapterStatusKey(ch);
      var statusObj;
      try { statusObj = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { statusObj = {}; }
      var done = 0;
      // 合并章节只统计自身部分（1000题部分由其伴章章对象统计）→ 进度按书分开
      var len = ch.ownTotal || ch.total;
      for (var i = 0; i < len; i++) {
        var s = statusObj[i];
        if (s === 'proficient' || s === 'familiar' || s === 'vague' || s === 'rusty' || s === 'wrong') done++;
      }
      return { progress: len > 0 ? done / len : 0, done: done, total: len };
    }

    function getChStats(ch, subject) {
      if (!subject) {
        console.warn('[stats] getChStats missing explicit subject parameter, falling back to curSubject', ch);
        subject = curSubject;
      }
      if (subject && subject.id === 'english') {
        var enKey = userStoragePrefix() + 'kaoyan_english_zhenti_status_v1';
        var enStatuses = {};
        try { enStatuses = JSON.parse(safeStorageGet(enKey) || '{}'); } catch (e) { enStatuses = {}; }
        var qids = ch.qids || [];
        var lv5 = 0, lv4 = 0, lv3 = 0, lv2 = 0, lv1 = 0;
        var len = ch.ownTotal || ch.total || qids.length;
        qids.forEach(function (qid) {
          var s = enStatuses[qid];
          if (s === 'proficient') lv5++;
          else if (s === 'familiar') lv4++;
          else if (s === 'vague') lv3++;
          else if (s === 'rusty') lv2++;
          else if (s === 'wrong') lv1++;
        });
        var done = lv5 + lv4 + lv3 + lv2 + lv1;
        return {
          lv5: lv5, lv4: lv4, lv3: lv3, lv2: lv2, lv1: lv1,
          proficient: lv5 + lv4, vague: lv3 + lv2, wrong: lv1,
          unmarked: Math.max(0, len - done), done: done,
          pct: len > 0 ? Math.round(done / len * 100) : 0
        };
      }
      var key = userStoragePrefix() + ch.id + '_' + subject.storageSuffix + '_status';
      var statusObj;
      try { statusObj = JSON.parse(safeStorageGet(key) || '{}'); } catch (e) { statusObj = {}; }
      var lv5 = 0, lv4 = 0, lv3 = 0, lv2 = 0, lv1 = 0;
      var len = ch.ownTotal || ch.total;
      for (var i = 0; i < len; i++) {
        var s = statusObj[i];
        if (s === 'proficient') lv5++;
        else if (s === 'familiar') lv4++;
        else if (s === 'vague') lv3++;
        else if (s === 'rusty') lv2++;
        else if (s === 'wrong') lv1++;
      }
      var done = lv5 + lv4 + lv3 + lv2 + lv1;
      return {
        lv5: lv5, lv4: lv4, lv3: lv3, lv2: lv2, lv1: lv1,
        proficient: lv5 + lv4, vague: lv3 + lv2, wrong: lv1,
        unmarked: len - done, done: done,
        pct: len > 0 ? Math.round(done / len * 100) : 0
      };
    }

    function getQuestionImagePath(index, subject) {
      var sub = subject || curSubject;
      var base = getImgPath(index);
      if (base && base.endsWith('_question')) return base + '.png';
      return base + '_question.png';
    }

    function dbLerpColor(c1, c2, t) {
      return [
        Math.round(c1[0] + (c2[0] - c1[0]) * t),
        Math.round(c1[1] + (c2[1] - c1[1]) * t),
        Math.round(c1[2] + (c2[2] - c1[2]) * t)
      ];
    }

    var BOOK_PROGRESS_COLORS = {
      mastered: '#4A90E2', // 熟练：蓝色
      fuzzy: '#8B5CF6',    // 模糊：紫色
      wrong: '#EF4444',    // 不会：红色
      track: '#e8e8e8'     // 未标记/背景轨道：原有浅灰
    };

    function drawDonut(canvas, chapters, label, subject) {
      if (!canvas) return;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      var dpr = window.devicePixelRatio || 1;
      var size = 260;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      canvas.style.width = size + 'px';
      canvas.style.height = size + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var cx = size / 2, cy = size / 2;
      var outerR = 108;
      var innerR = 28;
      var ringCount = chapters ? chapters.length : 0;
      if (ringCount === 0) {
        ctx.fillStyle = '#999';
        ctx.font = '14px "Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('(无数据)', cx, cy);
        return;
      }
      var ringWidth = (outerR - innerR) / ringCount;

      ctx.clearRect(0, 0, size, size);

      var totalDone = 0, totalQ = 0;
      var totalMastered = 0, totalFuzzy = 0, totalWrong = 0;

      // Inner to outer: inner ring = chapter 0 (第1讲), outer ring = last chapter
      for (var i = 0; i < ringCount; i++) {
        var ri = innerR + i * ringWidth;
        var ro = innerR + (i + 1) * ringWidth;

        var ch = chapters[i];
        var chTotal = 0, chDone = 0;
        var chMastered = 0, chFuzzy = 0, chWrong = 0;

        if (ch && typeof ch.mastered === 'number') {
          chMastered = ch.mastered;
          chFuzzy = ch.fuzzy || ch.vague || 0;
          chWrong = ch.wrong || 0;
          chDone = ch.done != null ? ch.done : (chMastered + chFuzzy + chWrong);
          chTotal = ch.total || 0;
        } else if (ch && typeof ch.proficient === 'number') {
          chMastered = ch.proficient;
          chFuzzy = ch.vague || 0;
          chWrong = ch.wrong || 0;
          chDone = ch.done != null ? ch.done : (chMastered + chFuzzy + chWrong);
          chTotal = ch.total || 0;
        } else if (ch) {
          var st = getChStats(ch, subject);
          chMastered = st.proficient || 0;
          chFuzzy = st.vague || 0;
          chWrong = st.wrong || 0;
          chDone = st.done || 0;
          chTotal = ch.ownTotal || ch.total || 0;
        }

        totalDone += chDone;
        totalQ += chTotal;
        totalMastered += chMastered;
        totalFuzzy += chFuzzy;
        totalWrong += chWrong;

        var startAngle = -Math.PI / 2;
        var cursor = startAngle;

        // 1. 如果该章节有完成题目，按状态连续绘制彩色前景弧（熟练=蓝，模糊=紫，不会=红）
        if (chTotal > 0 && chDone > 0) {
          var segs = [
            { val: chMastered, color: BOOK_PROGRESS_COLORS.mastered },
            { val: chFuzzy, color: BOOK_PROGRESS_COLORS.fuzzy },
            { val: chWrong, color: BOOK_PROGRESS_COLORS.wrong }
          ];
          for (var s = 0; s < segs.length; s++) {
            if (segs[s].val <= 0) continue;
            var sweep = (segs[s].val / chTotal) * 2 * Math.PI;
            if (sweep <= 0) continue;
            ctx.beginPath();
            ctx.arc(cx, cy, ro, cursor, cursor + sweep);
            ctx.arc(cx, cy, ri, cursor + sweep, cursor, true);
            ctx.closePath();
            ctx.fillStyle = segs[s].color;
            ctx.fill();
            cursor += sweep;
          }
        }

        // 2. 剩余未完成部分绘制原有浅灰背景轨道 (#e8e8e8)
        var endAngle = startAngle + 2 * Math.PI;
        if (cursor < endAngle - 0.0001) {
          ctx.beginPath();
          ctx.arc(cx, cy, ro, cursor, endAngle);
          ctx.arc(cx, cy, ri, endAngle, cursor, true);
          ctx.closePath();
          ctx.fillStyle = BOOK_PROGRESS_COLORS.track;
          ctx.fill();
        }
      }

      // Center circle with slight shadow (半径 28，白色内圆核 + 微柔阴影)
      ctx.beginPath();
      ctx.arc(cx, cy, innerR, 0, 2 * Math.PI);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Center text (书名与百分比)
      var pct = totalQ > 0 ? Math.round(totalDone / totalQ * 100) : 0;
      ctx.fillStyle = '#333';
      ctx.font = 'bold 12px "Microsoft YaHei","PingFang SC",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy - 9);

      ctx.fillStyle = '#1557a6';
      ctx.font = 'bold 17px "Microsoft YaHei","PingFang SC",sans-serif';
      ctx.fillText(pct + '%', cx, cy + 11);

      canvas._donutData = {
        total: totalQ,
        done: totalDone,
        mastered: totalMastered,
        fuzzy: totalFuzzy,
        wrong: totalWrong,
        percent: pct,
        label: label
      };
    }
    window.drawDonut = drawDonut;
    window.BOOK_PROGRESS_COLORS = BOOK_PROGRESS_COLORS;

    function setPanelTitle(text, wrongbookMode) {
      var bar = document.getElementById('chapterTitleBar');
      var panelTitle = document.getElementById('panelTitle');
      if (!bar || !panelTitle) return;
      var dropdowns = bar.querySelectorAll('.title-dropdown');
      if (text) {
        panelTitle.textContent = text;
        panelTitle.style.display = '';
        dropdowns.forEach(function(d) {
          if (wrongbookMode && d.id === 'ddWbWrongbook') d.style.display = ''; // 错题本模式保留书籍下拉
          else d.style.display = 'none';
        });
      } else {
        panelTitle.style.display = 'none';
        dropdowns.forEach(function(d) {
          if (d.id === 'ddWbWrongbook') d.style.display = 'none'; // 退出错题本模式隐藏书籍下拉
          else d.style.display = '';
        });
      }
    }

    function setBtnNavText(btnId, text, iconId, key) {
      var btn = document.getElementById(btnId);
      if (!btn) return;
      var navText = btn.querySelector('.nav-text');
      if (navText) {
        navText.textContent = text;
      } else {
        var iconHtml = iconId ? '<span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#' + iconId + '"></use></svg></span>' : '';
        var keyHtml = key ? '<span class="sol-key">' + key + '</span>' : '';
        btn.innerHTML = iconHtml + '<span class="nav-text">' + text + '</span>' + keyHtml;
      }
    }

    function setWorkbenchView(view) {
      var allowed = {
        practice: true,
        dashboard: true,
        wrongBook: true,
        sm2: true,
        english: true
      };

      var nextView = allowed[view]
        ? view
        : 'practice';

      activeWorkbenchView = nextView;

      var mainContent =
        document.getElementById('mainAreaContent');

      var dashboardPanel =
        document.getElementById('dashboardPanel');

      var wrongBookPanel =
        document.getElementById('wrongBookPanel');

      var sm2Panel =
        document.getElementById('sm2Panel');

      var englishPanel =
        document.getElementById('englishPanel');

      var layout =
        document.querySelector('.app-layout');

      if (mainContent) {
        mainContent.style.display =
          nextView === 'practice'
            ? ''
            : 'none';
      }

      if (dashboardPanel) {
        dashboardPanel.style.display =
          nextView === 'dashboard'
            ? ''
            : 'none';
      }

      if (wrongBookPanel) {
        wrongBookPanel.style.display =
          nextView === 'wrongBook'
            ? ''
            : 'none';
      }

      if (sm2Panel) {
        sm2Panel.style.display =
          nextView === 'sm2'
            ? 'block'
            : 'none';
      }

      if (englishPanel) {
        englishPanel.hidden =
          nextView !== 'english';
      }

      if (layout) {
        layout.classList.toggle(
          'english-mode',
          nextView === 'english'
        );
        layout.classList.toggle(
          'dashboard-wide',
          nextView === 'dashboard'
        );
      }

      setPracticeSidebarVisible(
        nextView === 'practice'
      );

      // 兼容现有代码：这些 boolean 从此由同一个状态源同步。
      dashboardOpen =
        nextView === 'dashboard';

      wrongBookOpen =
        nextView === 'wrongBook';

      sm2PanelOpen =
        nextView === 'sm2';

      if (nextView !== 'dashboard') {
        dashboardDetailReturn = false;
        showDashboardBackBtn(false);
      }

      if (nextView !== 'wrongBook') {
        wrongBookReturn = false;
        showWrongBookReturnBtn(false);
      }

      setBtnNavText(
        'btnDashboard',
        nextView === 'dashboard'
          ? '返回章节'
          : '全局进度',
        'icon-chart',
        'V'
      );

      setBtnNavText(
        'btnWrongBook',
        nextView === 'wrongBook'
          ? '返回章节'
          : '错题本',
        'icon-notebook',
        'B'
      );

      // HTML 原本就是 M 键 + “间隔复习”，不要退回 R / “SM-2复习”。
      setBtnNavText(
        'btnSm2PanelSidebar',
        nextView === 'sm2'
          ? '返回章节'
          : '间隔复习',
        'icon-refresh',
        'M'
      );

      setBtnNavText(
        'btnEnglish',
        nextView === 'english'
          ? '返回刷题'
          : '英语词汇'
      );

      if (
        nextView === 'practice' ||
        nextView === 'english'
      ) {
        setPanelTitle('');
      }

      renderExamEntry();

      return nextView;
    }

    function getWorkbenchView() {
      return activeWorkbenchView;
    }

    // 保留旧 API，避免其它代码调用失效。
    // 注意：这里不再调用 closeEnglishVocabulary，防止互调递归。
    function closeAllWorkbenchPanels(except) {
      var map = {
        dashboard: 'dashboard',
        wrongBook: 'wrongBook',
        sm2: 'sm2',
        english: 'english'
      };

      return setWorkbenchView(
        map[except] || 'practice'
      );
    }

    window.setWorkbenchView = setWorkbenchView;
    window.getWorkbenchView = getWorkbenchView;
    window.getCurrentSubjectId = getCurrentSubjectId;
    window.getLastPracticeSubjectId = getLastPracticeSubjectId;
    window.closeAllWorkbenchPanels = closeAllWorkbenchPanels;
    window.renderTitle = renderTitle;
    window.switchSubject = switchSubject;
    window.switchChapter = switchChapter;
    window.switchTo = switchTo;
    window.toggleSm2Panel = toggleSm2Panel;
    window.openWeakChapter = openWeakChapter;
    window.getCurrentPracticeState = function () {
      return {
        curSubjectId: curSubjectId,
        currentChapterId: currentChapterId,
        current: current,
        statuses: Object.assign({}, statuses),
        sm2: Object.assign({}, sm2),
        reviewSession: reviewSession ? {
          queueLength: reviewSession.queue ? reviewSession.queue.length : 0,
          currentIdx: reviewSession.currentIdx,
          queue: reviewSession.queue
        } : null
      };
    };
    window.collectWeakChaptersForSubject = collectWeakChaptersForSubject;

    function openLastPracticeSubject() {
      const targetId = getLastPracticeSubjectId();
      if (!isPracticeSubjectId(targetId)) return false;
      if (curSubjectId !== targetId) {
        switchSubject(targetId);
      } else {
        setWorkbenchView('practice');
        renderTitle();
        switchTo(current);
        setPracticeSidebarVisible(true);
      }
      return true;
    }
    window.openLastPracticeSubject = openLastPracticeSubject;

    function toggleDashboard() {
      if (getWorkbenchView() === 'dashboard') {
        if (curSubjectId === 'english' && typeof window.openEnglishVocabulary === 'function') {
          window.openEnglishVocabulary();
        } else {
          setWorkbenchView('practice');
          renderTitle();
        }
        return;
      }

      setWorkbenchView('dashboard');
      renderDashboardOverview();
      setPanelTitle('全局学习进度');
    }

    function showDashboardBackBtn(show) {
      const btn = document.getElementById('btnBackDashboard');
      if (btn) {
        btn.style.display = show ? '' : 'none';
        if (show) alignBackBtnToMainArea(btn); // 显示时动态对齐下方图片区左缘
      }
      dashboardDetailReturn = show;
    }
    function backToDashboardOverview() {
      // 从详情视图回到全局进度总览
      renderDashboardOverview();
    }
    function createDashboardProgressCard(options) {
      var attrs = [];
      if (options.cardKey) attrs.push('data-card-key="' + options.cardKey + '"');
      if (options.action) attrs.push('data-action="' + options.action + '"');
      if (options.subjectId) attrs.push('data-subject-id="' + options.subjectId + '"');
      if (options.wb) attrs.push('data-wb="' + options.wb + '"');
      if (options.ariaLabel) attrs.push('aria-label="' + options.ariaLabel + '"');

      return '<div class="db-donut-card book-progress-card" ' + attrs.join(' ') + '>' +
        '<canvas id="' + options.canvasId + '"></canvas>' +
        '<div style="text-align:center;font-size:12px;color:#64748b">' + (options.subjectLabel || '') + '</div></div>';
    }

    function getSubjectBookLabel(
      subject,
      wb
    ) {
      var order =
        subject &&
        Array.isArray(subject.wbOrder)
          ? subject.wbOrder
          : [];

      for (
        var i = 0;
        i < order.length;
        i += 1
      ) {
        if (order[i].wb === wb) {
          return order[i].label;
        }
      }

      return wb || '';
    }

    function getDashboardChapterDueCount(
      ch,
      subject,
      nowTime
    ) {
      if (!ch || !subject) {
        return 0;
      }

      var key =
        userStoragePrefix() +
        'sm2_' +
        subject.id +
        '_' +
        ch.id;

      var data = {};

      try {
        data =
          JSON.parse(
            safeStorageGet(key) || '{}'
          ) || {};
      } catch (e) {
        data = {};
      }

      var due = 0;

      Object.keys(data).forEach(
        function (itemKey) {
          var item = data[itemKey];

          if (
            item &&
            item.nextReview &&
            item.nextReview <= nowTime
          ) {
            due += 1;
          }
        }
      );

      return due;
    }

    function escapeDashboardText(value) {
      return String(
        value == null ? '' : value
      ).replace(
        /[&<>"']/g,
        function (char) {
          return {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
          }[char];
        }
      );
    }

    function collectWeakChaptersForSubject(subjectId, limit) {
      var subject = SUBJECTS.find(function (item) {
        return item.id === subjectId;
      });

      if (!subject) return [];

      var nowTime = Date.now();
      var rows = [];
      var chapters = (subject.chapters || []).filter(function (ch) {
        // 兼容历史合并章节模型；当前独立书籍不会受影响
        return ch && !ch.q1000Id && Number(ch.total || ch.ownTotal || 0) > 0;
      });

      chapters.forEach(function (ch, chapterOrder) {
        var stats = getChStats(ch, subject);
        var total = Number(ch.ownTotal || ch.total || 0);
        if (total <= 0) return;

        var wrong = Number(stats.wrong || 0);
        var vague = Number(stats.vague || 0);
        var dueCount = getDashboardChapterDueCount(ch, subject, nowTime);

        if (wrong <= 0 && vague <= 0 && dueCount <= 0) return;

        var wrongRate = wrong / total;
        var vagueRate = vague / total;
        var duePressure = Math.min(dueCount, 10) / 10;
        var score = wrongRate * 0.55 + vagueRate * 0.30 + duePressure * 0.15;

        rows.push({
          subjectId: subject.id,
          subjectName: subject.name,
          analyticsGroup: subject.analyticsGroup,
          chapterId: ch.id,
          chapterName: ch.short || ch.name || ch.id,
          bookId: ch.wb || ch.statsWb || '',
          bookLabel: getSubjectBookLabel(subject, ch.wb || ch.statsWb || ''),
          wrong: wrong,
          vague: vague,
          dueCount: dueCount,
          total: total,
          score: score,
          chapterOrder: chapterOrder
        });
      });

      rows.sort(function (a, b) {
        return (b.score - a.score) ||
          (b.wrong - a.wrong) ||
          (b.vague - a.vague) ||
          (b.dueCount - a.dueCount) ||
          (a.chapterOrder - b.chapterOrder);
      });

      return rows.slice(0, Math.max(0, Number(limit) || 0));
    }

    function createWeakChapterCardHtml(item, rank) {
      var subjectName = escapeDashboardText(item.subjectName || '');
      var bookLabel = escapeDashboardText(item.bookLabel || '');
      var bookId = escapeDashboardText(item.bookId || item.bookLabel || '');
      var chapterName = escapeDashboardText(item.chapterName || '');
      var subjectId = escapeDashboardText(item.subjectId || '');
      var chapterId = escapeDashboardText(item.chapterId || '');

      return '' +
        '<div class="db-weak-card"' +
          ' tabindex="0"' +
          ' role="button"' +
          ' data-subject-id="' + subjectId + '"' +
          ' data-chapter-id="' + chapterId + '"' +
          ' data-book-id="' + bookId + '"' +
          ' data-chapter-name="' + chapterName + '"' +
          ' aria-label="进入' + subjectName + ' ' + chapterName + '">' +
          '<span class="db-weak-rank">#' + rank + '</span>' +
          '<span class="db-weak-meta">' + subjectName + (bookLabel ? ' · ' + bookLabel : '') + '</span>' +
          '<strong class="db-weak-name">' + chapterName + '</strong>' +
          '<span class="db-weak-metrics">' +
            '<span>不会 ' + item.wrong + '</span>' +
            '<span>模糊 ' + item.vague + '</span>' +
            '<span>到期 ' + item.dueCount + '</span>' +
          '</span>' +
          '<div class="db-weak-actions" style="margin-top:10px;display:flex;justify-content:flex-end;">' +
            '<button type="button" class="db-weak-set-topic-btn" title="将此章节设为今日专题">设为今日专题</button>' +
          '</div>' +
        '</div>';
    }

    function renderWeakChapterSubjectGrid(gridId, items, emptyText) {
      var grid = document.getElementById(gridId);
      if (!grid) return;

      var list = Array.isArray(items) ? items : [];

      if (list.length === 0) {
        grid.innerHTML = '<div class="db-weak-empty">' +
          escapeDashboardText(emptyText) +
          '</div>';
        return;
      }

      grid.innerHTML = list.map(function (item, index) {
        return createWeakChapterCardHtml(item, index + 1);
      }).join('');
    }

    function bindWeakChapterSectionClicks() {
      var section = document.getElementById('dbWeakSection');
      if (!section || section.dataset.boundWeakClick === '1') return;

      section.dataset.boundWeakClick = '1';

      section.addEventListener('click', function (event) {
        var setTopicBtn = event.target.closest('.db-weak-set-topic-btn');
        if (setTopicBtn) {
          event.stopPropagation();
          var card = setTopicBtn.closest('.db-weak-card[data-subject-id][data-chapter-id]');
          if (!card) return;
          var subjectId = card.getAttribute('data-subject-id');
          var chapterId = card.getAttribute('data-chapter-id');
          var bookId = card.getAttribute('data-book-id') || '';
          var chapterName = card.getAttribute('data-chapter-name') || '';
          if (typeof window.setWeakChapterAsDailyTopic === 'function') {
            window.setWeakChapterAsDailyTopic(subjectId, bookId, chapterId, chapterName);
          } else if (window.StudyAnalytics && typeof window.StudyAnalytics.setWeakChapterAsDailyTopic === 'function') {
            window.StudyAnalytics.setWeakChapterAsDailyTopic(subjectId, bookId, chapterId, chapterName);
          }
          return;
        }

        var card = event.target.closest('.db-weak-card[data-subject-id][data-chapter-id]');
        if (!card || !section.contains(card)) return;

        openWeakChapter(
          card.getAttribute('data-subject-id'),
          card.getAttribute('data-chapter-id')
        );
      });

      section.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          if (event.target.classList && event.target.classList.contains('db-weak-set-topic-btn')) {
            return;
          }
          var card = event.target.closest('.db-weak-card[data-subject-id][data-chapter-id]');
          if (card && section.contains(card)) {
            event.preventDefault();
            openWeakChapter(
              card.getAttribute('data-subject-id'),
              card.getAttribute('data-chapter-id')
            );
          }
        }
      });
    }

    function openWeakChapter(
      subjectId,
      chapterId
    ) {
      var subject =
        SUBJECTS.find(function (item) {
          return item.id === subjectId;
        });

      if (!subject) {
        return;
      }

      var chapter =
        (subject.chapters || [])
          .find(function (item) {
            return item.id === chapterId;
          });

      if (!chapter) {
        return;
      }

      if (curSubjectId !== subjectId) {
        switchSubject(subjectId);
      }

      setWorkbenchView('practice');
      setPanelTitle('');
      switchChapter(chapterId);
    }

    function renderWeakChapterTop3() {
      var mathWeak = collectWeakChaptersForSubject('shu1', 3);
      var majorWeak = collectWeakChaptersForSubject('zhuanye', 3);

      renderWeakChapterSubjectGrid(
        'dbWeakMathGrid',
        mathWeak,
        '数学目前暂无薄弱章节'
      );

      renderWeakChapterSubjectGrid(
        'dbWeakMajorGrid',
        majorWeak,
        '专业课目前暂无薄弱章节'
      );

      bindWeakChapterSectionClicks();
    }

    function renderDashboardOverview() {
      showDashboardBackBtn(false);
      document.getElementById('dbOverview').style.display = '';
      document.getElementById('dbDetail').style.display = 'none';
      renderExamSummary();

      // 1. 顶部 Hero 卡片打招呼与时间段判断
      var hour = new Date().getHours();
      var greeting = '早上好';
      if (hour >= 11 && hour < 14) greeting = '中午好';
      else if (hour >= 14 && hour < 18) greeting = '下午好';
      else if (hour >= 18 || hour < 5) greeting = '晚上好';
      var heroGreeting = document.getElementById('heroGreeting');
      if (heroGreeting) heroGreeting.textContent = greeting + '，开始高效学习吧';

      // 2. 统计所有科目的真实学习数据（完成题数、错题数、总题数、SM-2 待复习数、连续打卡天数）
      // 2. SM-2 今日到期仍然只针对数学/专业课题库
      var totalDue = 0;
      var nowTime = Date.now();

      SUBJECTS.forEach(function (subject) {
        var chs =
          (subject.chapters || []).filter(function (c) {
            return c && c.total > 0;
          });

        chs.forEach(function (c) {
          var sKey =
            userStoragePrefix() +
            'sm2_' +
            subject.id +
            '_' +
            c.id;

          try {
            var sm =
              JSON.parse(
                safeStorageGet(sKey) || '{}'
              );

            Object.keys(sm).forEach(function (k) {
              var item = sm[k];

              if (
                item &&
                item.nextReview &&
                item.nextReview <= nowTime
              ) {
                totalDue += 1;
              }
            });
          } catch (e) {}
        });
      });

      // 3. Hero / Dashboard 总量统一走 StudyAnalytics。
      // 全站 = 数学 + 专业课 + 英语。
      var analyticsTotals =
        window.StudyAnalytics &&
        typeof window.StudyAnalytics.getSubjectTotals === 'function'
          ? window.StudyAnalytics.getSubjectTotals()
          : null;

      var allTotals =
        analyticsTotals &&
        analyticsTotals.all
          ? analyticsTotals.all
          : null;

      // 仅在 StudyAnalytics 不可用时做题库级兜底。
      var fallbackDone = 0;
      var fallbackWrong = 0;
      var fallbackTotal = 0;

      if (!allTotals) {
        SUBJECTS.forEach(function (subject) {
          (subject.chapters || []).forEach(function (c) {
            if (!c || c.total <= 0) return;

            var st = getChStats(c, subject);
            var len = c.ownTotal || c.total || 0;

            fallbackDone += st.done || 0;
            fallbackWrong += st.wrong || 0;
            fallbackTotal += len;
          });
        });
      }

      var totalDone =
        allTotals
          ? Number(allTotals.done) || 0
          : fallbackDone;

      var totalWrong =
        allTotals
          ? Number(allTotals.wrong) || 0
          : fallbackWrong;

      var grandTotal =
        allTotals
          ? Number(allTotals.total) || 0
          : fallbackTotal;

      // 错题本只收数学/专业课题目，不把英语词汇 wrong 算进去。
      var questionWrong = fallbackWrong;

      if (analyticsTotals) {
        questionWrong =
          (Number(
            analyticsTotals.math &&
            analyticsTotals.math.wrong
          ) || 0) +
          (Number(
            analyticsTotals.major &&
            analyticsTotals.major.wrong
          ) || 0);
      }

      var streak =
        window.StudyAnalytics &&
        typeof window.StudyAnalytics.getStudyStreak === 'function'
          ? window.StudyAnalytics.getStudyStreak()
          : 0;

      // 4. Hero 与统计卡
      var totalPct =
        grandTotal > 0
          ? Math.round(
              totalDone / grandTotal * 100
            )
          : 0;

      var heroDueCount =
        document.getElementById('heroDueCount');

      var heroTotalPct =
        document.getElementById('heroTotalPct');

      var heroRingVal =
        document.getElementById('heroRingVal');

      if (heroDueCount) {
        heroDueCount.textContent = totalDue;
      }

      if (heroTotalPct) {
        heroTotalPct.textContent =
          totalPct + '%';
      }

      if (heroRingVal) {
        heroRingVal.textContent =
          totalPct + '%';
      }

      var dbStatDue =
        document.getElementById('dbStatDue');

      var dbStatDone =
        document.getElementById('dbStatDone');

      var dbStatWrong =
        document.getElementById('dbStatWrong');

      var dbStatStreak =
        document.getElementById('dbStatStreak');

      if (dbStatDue) {
        dbStatDue.textContent = totalDue;
      }

      if (dbStatDone) {
        dbStatDone.textContent = totalDone;
      }

      if (dbStatWrong) {
        dbStatWrong.textContent = totalWrong;
      }

      if (dbStatStreak) {
        dbStatStreak.textContent =
          streak + ' 天';
      }

      // 5. 快捷入口
      var widgetReviewPlan =
        document.getElementById(
          'widgetReviewPlan'
        );

      if (widgetReviewPlan) {
        widgetReviewPlan.textContent =
          totalDue > 0
            ? (
                '今日有 ' +
                totalDue +
                ' 道题目到期待复习，建议趁热打铁温习！'
              )
            : '今日暂无到期复习题目，记忆状态极佳！';
      }

      var widgetWrongPlan =
        document.getElementById(
          'widgetWrongPlan'
        );

      if (widgetWrongPlan) {
        widgetWrongPlan.textContent =
          questionWrong > 0
            ? (
                '数学/专业课累计收录 ' +
                questionWrong +
                ' 道不会题，点击前往逐个攻克。'
              )
            : '数学/专业课暂无不会题，继续保持！';
      }

      // 6. 薄弱章节 Top 3
      renderWeakChapterTop3();

      var grid = document.getElementById('dbGrid');
      var html = '';
      // 总进度必须跨科目展示，不能只显示当前正在刷的那本书。
      var books = [];
      SUBJECTS.forEach(function (subject) {
        (subject.wbOrder || []).forEach(function (book) {
          if (getBookChapters(book.wb, subject.chapters).length) {
            books.push({ wb: book.wb, label: book.label, subject: subject });
          }
        });
      });

      // 英语词汇进度卡：复用现有书籍进度卡视觉结构与同心页纹
      var engPrefix = (typeof userStoragePrefix === 'function') ? userStoragePrefix() : 'user_guest_';
      var english = null;
      try {
        english = JSON.parse(localStorage.getItem(engPrefix + 'kaoyan_english_vocabulary_v2') || '{"items":[]}');
      } catch (e) {
        english = { items: [] };
      }
      var words = english && Array.isArray(english.items) ? english.items : [];
      var englishTotal = words.length;
      var englishDone = 0;
      words.forEach(function (word) {
        var s = word && word.status;
        if (s === 'proficient' || s === 'familiar' || s === 'vague' || s === 'rusty' || s === 'wrong') {
          englishDone++;
        }
      });
      var englishPercent = englishTotal > 0 ? Math.round(englishDone / englishTotal * 100) : 0;

      // 生成与普通书籍同等密度（约25-30圈）的同心环数据
      var englishRings = [];
      if (words.length > 0) {
        var ringCount = Math.min(30, words.length);
        var chunkSize = Math.ceil(words.length / ringCount);
        for (var r = 0; r < ringCount; r++) {
          var rStart = r * chunkSize;
          var rEnd = Math.min(words.length, (r + 1) * chunkSize);
          if (rStart >= words.length) break;
          var rSlice = words.slice(rStart, rEnd);
          var rMastered = 0, rFuzzy = 0, rWrong = 0;
          for (var si = 0; si < rSlice.length; si++) {
            var st = rSlice[si] && rSlice[si].status;
            if (st === 'proficient' || st === 'familiar') rMastered++;
            else if (st === 'vague' || st === 'rusty') rFuzzy++;
            else if (st === 'wrong') rWrong++;
          }
          var rSliceDone = rMastered + rFuzzy + rWrong;
          englishRings.push({
            progress: rSlice.length > 0 ? rSliceDone / rSlice.length : 0,
            done: rSliceDone,
            total: rSlice.length,
            mastered: rMastered,
            fuzzy: rFuzzy,
            wrong: rWrong
          });
        }
      }
      if (englishRings.length === 0) {
        englishRings.push({ progress: 0, done: 0, total: 0, mastered: 0, fuzzy: 0, wrong: 0 });
      }

      html += createDashboardProgressCard({
        cardKey: 'english-vocabulary',
        action: 'english',
        canvasId: 'dbCanvasEnglish',
        centerTitle: '英语词汇',
        percent: englishPercent,
        subjectLabel: '英语',
        ariaLabel: '英语词汇，总进度 ' + englishPercent + '%，已标记 ' + englishDone + ' / ' + englishTotal
      });

      for (var b = 0; b < books.length; b++) {
        var wb = books[b].wb;
        var chapters = getBookChapters(wb, books[b].subject.chapters);
        var bTotal = 0, bDone = 0;
        chapters.forEach(function (ch) {
          var st = getChStats(ch, books[b].subject);
          var len = ch.ownTotal || ch.total || 0;
          bTotal += len;
          bDone += (st.done || 0);
        });
        var bPercent = bTotal > 0 ? Math.round(bDone / bTotal * 100) : 0;

        var cid = 'dbCanvas' + b;
        html += createDashboardProgressCard({
          subjectId: books[b].subject.id,
          wb: wb,
          canvasId: cid,
          subjectLabel: books[b].subject.name,
          ariaLabel: books[b].label + '，' + books[b].subject.name + '，总进度 ' + bPercent + '%'
        });
      }
      grid.innerHTML = html;
      grid.onclick = function (e) {
        var card = e.target.closest('.db-donut-card');
        if (!card) return;
        if (card.dataset.action === 'english') {
          if (window.openEnglishVocabulary) window.openEnglishVocabulary();
          return;
        }
        var sId = card.dataset.subjectId;
        var wbName = card.dataset.wb;
        if (sId && wbName) {
          openDashboardBook(sId, wbName);
        }
      };

      // Draw donuts after DOM update
      setTimeout(function() {
        var engCanvas = document.getElementById('dbCanvasEnglish');
        if (engCanvas) {
          drawDonut(engCanvas, englishRings, '英语词汇', null);
        }
        for (var b = 0; b < books.length; b++) {
          var wb = books[b].wb;
          var chapters = getBookChapters(wb, books[b].subject.chapters);
          var canvas = document.getElementById('dbCanvas' + b);
          if (canvas) {
            drawDonut(canvas, chapters, books[b].label, books[b].subject);
          }
        }
      }, 20);

      if (window.StudyAnalytics &&
          typeof window.StudyAnalytics.render === 'function') {
        window.StudyAnalytics.render();
      }
    }

    function renderExamSummary() {
      [['shu1', 'Math'], ['zhuanye', 'Major']].forEach(function (pair) {
        var subject = SUBJECTS.find(function (item) { return item.id === pair[0]; });
        var stats = window.ExamResults.summary(localStorage, userStoragePrefix(), pair[0], subject ? subject.chapters : []);
        document.getElementById('exam' + pair[1] + 'Time').textContent = window.ExamResults.formatMinutes(stats.averageMinutes);
        document.getElementById('exam' + pair[1] + 'Score').textContent = stats.averageScore === null ? '—' : stats.averageScore + ' / 150';
        document.getElementById('exam' + pair[1] + 'TimeCount').textContent = '（' + stats.timeCount + ' 套）';
        document.getElementById('exam' + pair[1] + 'ScoreCount').textContent = '（' + stats.scoreCount + ' 套）';
      });
    }

    // 从总进度卡片进入对应书籍时，先切换数据源，再展示该书的章节明细。
    function openDashboardBook(subjectId, wb) {
      if (subjectId === 'english') {
        switchSubject('english');
        return;
      }
      var bookSub =
        SUBJECTS.find(function (s) {
          return s.id === subjectId;
        }) || curSubject;

      if (curSubjectId !== subjectId) {
        switchSubject(subjectId);
      }

      setWorkbenchView('dashboard');
      setPanelTitle('全局学习进度');
      openDashboardDetail(wb, bookSub);
    }

    function openDashboardDetail(wb, bookSubject) {
      var bookSub = bookSubject || curSubject;
      showDashboardBackBtn(true);
      document.getElementById('dbOverview').style.display = 'none';
      document.getElementById('dbDetail').style.display = '';
      document.getElementById('dbDetailTitle').textContent = getWbLabel(wb) + ' — 章节进度';

      var chapters = getBookChapters(wb, bookSub.chapters);
      var grid = document.getElementById('dbDetailList');

      function cardHtml(ch) {
        var name = ch.short || ch.name;
        var stats = getChStats(ch, bookSub);
        return '<div class="db-chapter-card" data-cid="' + ch.id + '">' +
          '<div class="db-chapter-name">' + name + '</div>' +
          '<div class="db-chapter-bar"><div class="db-chapter-fill" style="width:' + stats.pct + '%"></div></div>' +
          '<div class="db-chapter-stats">' +
            '<span class="db-stat"><span class="db-stat-dot dot-mastered" style="background:#4A90E2"></span>熟练 ' + stats.proficient + '</span>' +
            '<span class="db-stat"><span class="db-stat-dot dot-fuzzy" style="background:#8B5CF6"></span>模糊 ' + stats.vague + '</span>' +
            '<span class="db-stat"><span class="db-stat-dot dot-wrong" style="background:#EF4444"></span>不会 ' + stats.wrong + '</span>' +
            '<span class="db-stat"><span class="db-stat-dot dot-unmarked" style="background:#DCE6F4"></span>未做 ' + stats.unmarked + '</span>' +
          '</div></div>';
      }

      // 按主学科分组，列顺序：高数 → 线代 → 概率论（其余排后）
      var colMap = {};
      chapters.forEach(function(ch) {
        var bs = baseSubject(ch.subj);
        (colMap[bs] = colMap[bs] || []).push(ch);
      });
      var SUBJECT_ORDER = ['高数', '线代', '概率论'];
      var colKeys = [];
      SUBJECT_ORDER.forEach(function(s) { if (colMap[s]) colKeys.push(s); });
      Object.keys(colMap).forEach(function(s) { if (colKeys.indexOf(s) === -1) colKeys.push(s); });

      var html = '';
      colKeys.forEach(function(bs) {
        var colChs = colMap[bs];
        html += '<div class="db-subject-col">' +
          '<div class="db-subject-header">' + bs + ' <span class="db-subject-count">' + colChs.length + ' 章</span></div>';
        // 列内含"基础篇/强化篇"多篇（如1000题）时，加子分组标题
        var hasSub = colChs.some(function(ch) { return /^(基础篇|强化篇)/.test(ch.subj); });
        if (hasSub) {
          ['基础篇', '强化篇'].forEach(function(pfx) {
            var group = colChs.filter(function(ch) { return String(ch.subj).indexOf(pfx) === 0; });
            if (group.length === 0) return;
            html += '<div class="db-subject-subheader">' + pfx + '</div>';
            group.forEach(function(ch) { html += cardHtml(ch); });
          });
        } else {
          colChs.forEach(function(ch) { html += cardHtml(ch); });
        }
        html += '</div>';
      });
      grid.innerHTML = html;
      grid.onclick = function (e) {
        var card = e.target.closest('.db-chapter-card');
        if (card && card.dataset.cid) {
          jumpToChapter(card.dataset.cid);
        }
      };
    }

    function jumpToChapter(chapterId) {
      setWorkbenchView('practice');
      setPanelTitle('');
      switchChapter(chapterId);
    }

    // Back button
    document.addEventListener('DOMContentLoaded', function() {
      // 「返回总览」按钮：全局进度处于详情视图时显示，点击回到总览（同时绑定后退）
      const dbBack = document.getElementById('btnBackDashboard');
      if (dbBack) dbBack.addEventListener('click', function() {
        backToDashboardOverview();
      });
      // 「返回错题本」按钮：从错题本跳题后显示，点击回到错题本面板（同时绑定后退）
      const wbBack = document.getElementById('btnBackWrongBook');
      if (wbBack) wbBack.addEventListener('click', function() {
        backToWrongBook();
      });
    });

    // ===== 错题本 =====
    // 从错题本跳题后，用于「返回错题本」按钮与鼠标后退键回错题本
    function showWrongBookReturnBtn(show) {
      const btn = document.getElementById('btnBackWrongBook');
      if (btn) {
        btn.style.display = show ? '' : 'none';
        if (show) alignBackBtnToMainArea(btn); // 显示时动态对齐下方图片区左缘
      }
      wrongBookReturn = show;
    }
    function alignBackBtnToMainArea(btn) {
      // left = 主区域左缘相对标题栏左缘的偏移（动态计算，避免硬编码宽度）
      const mainArea = document.querySelector('.main-area');
      const bar = document.getElementById('chapterTitleBar');
      if (!mainArea || !bar) return;
      const barRect = bar.getBoundingClientRect();
      const mainRect = mainArea.getBoundingClientRect();
      btn.style.left = (mainRect.left - barRect.left) + 'px';
    }
    function backToWrongBook() {
      setWorkbenchView('wrongBook');
      renderWrongBook();
      showWrongBookReturnBtn(false);
    }
    function toggleWrongBook() {
      if (getWorkbenchView() === 'wrongBook') {
        setWorkbenchView('practice');
        setPanelTitle('');
        renderTitle();
        return;
      }

      setWorkbenchView('wrongBook');
      renderWrongBook();
      showWrongBookReturnBtn(false);
    }

    // ===== 快捷键帮助模态 =====
    let shortcutHelpOpen = false;
    function toggleShortcutHelp() {
      shortcutHelpOpen = !shortcutHelpOpen;
      document.getElementById('shortcutOverlay').classList.toggle('show', shortcutHelpOpen);
    }

    // ===== 科目选择模态 =====
    let subjectPickerOpen = false;
    function openSubjectPicker() {
      subjectPickerOpen = true;
      const list = document.getElementById('subjectOptionList');
      if (list) {
        list.innerHTML = '';
        SUBJECTS.forEach(function (s) {
          const btn = document.createElement('button');
          btn.className = 'subject-option' + (s.id === curSubjectId ? ' active' : '');
          btn.dataset.subject = s.id;
          btn.innerHTML = (s.name || s.id) + '<span class="subj-desc">' + (s.desc || '') + '</span>';
          btn.addEventListener('click', function () { pickSubject(s.id); });
          list.appendChild(btn);
        });
      }
      document.getElementById('subjectOverlay').classList.add('show');
    }
    function closeSubjectPicker() {
      subjectPickerOpen = false;
      document.getElementById('subjectOverlay').classList.remove('show');
    }

    // ===== 记住上次位置（章节 + 题目 + 小题模式），按科目、再按书籍分别保存 =====
    // 键 <user_<uid>_>kaoyan_resume = JSON {
    //   '<科目id>': { ch, idx, sub },                      // 切科目时恢复
    //   '<科目id>::<书籍wb>': { ch, idx, sub }             // 切书籍时恢复
    // }
    function resumeStorageKey() { return userStoragePrefix() + 'kaoyan_resume'; }
    function subjectStorageKey() { return userStoragePrefix() + 'kaoyan_subject'; }
    function reviewSessionStorageKey() { return userStoragePrefix() + 'kaoyan_review_session'; }
    function saveResume() {
      var map = {};
      try { map = JSON.parse(localStorage.getItem(resumeStorageKey())) || {}; } catch (e) { map = {}; }
      map[curSubjectId] = { ch: currentChapterId, idx: current, sub: !!subMode };
      var wb = getChapter() ? getChapter().wb : '';
      if (wb) map[curSubjectId + '::' + wb] = { ch: currentChapterId, idx: current, sub: !!subMode };
      // 章节级记忆：切回某章时恢复上次停的题（键含 ch id，无 ch 字段）
      if (currentChapterId) map[curSubjectId + '::ch::' + currentChapterId] = { idx: current, sub: !!subMode };
      try { localStorage.setItem(resumeStorageKey(), JSON.stringify(map)); } catch (e) {}
    }
    // 读取某章的章节级停靠记录（无记录/记录失效返回 null）
    function loadChapterResume(chId) {
      var map = {};
      try { map = JSON.parse(localStorage.getItem(resumeStorageKey())) || {}; } catch (e) { map = {}; }
      var r = map[curSubjectId + '::ch::' + chId];
      if (!r) return null;
      var ch = CHAPTERS.find(function (c) { return c.id === chId; });
      if (!ch || ch.total === 0) return null;
      var idx = Math.min(Math.max(0, r.idx || 0), ch.total - 1);
      var subOk = false;
      if (r.sub) {
        ensureGroups(ch);
        var g = ch.groupForIdx[idx];
        subOk = !!(g && g.isParent && g.count > 1);
      }
      return { idx: idx, sub: subOk };
    }
    function loadResume(subjectId) {
      var map = {};
      try { map = JSON.parse(localStorage.getItem(resumeStorageKey())) || {}; } catch (e) { map = {}; }
      var r = map[subjectId];
      if (!r || !r.ch) return null;
      var subj = SUBJECTS.find(function (s) { return s.id === subjectId; });
      if (!subj) return null;
      var ch = subj.chapters.find(function (c) { return c.id === r.ch; });
      if (!ch || ch.total === 0) return null;
      var idx = Math.min(Math.max(0, r.idx || 0), ch.total - 1);
      // 小题模式仅当该题属于含子题的父题组时才恢复，避免无子题时残留
      var subOk = false;
      if (r.sub) {
        ensureGroups(ch);
        var g = ch.groupForIdx[idx];
        subOk = !!(g && g.isParent && g.count > 1);
      }
      return { ch: r.ch, idx: idx, sub: subOk };
    }
    // 切换到某本书时恢复该书停靠位置（切书不回到第1讲第1题）。
    // 返回 true 表示已恢复；false 表示无记录/记录失效，调用方走「第一学科第一章节」。
    function applyResumeBook(wb) {
      var map = {};
      try { map = JSON.parse(localStorage.getItem(resumeStorageKey())) || {}; } catch (e) { map = {}; }
      var r = map[curSubjectId + '::' + wb];
      if (!r || !r.ch) return false;
      var ch = CHAPTERS.find(function (c) { return c.id === r.ch; });
      if (!ch || ch.total === 0 || ch.wb !== wb) return false;
      var idx = Math.min(Math.max(0, r.idx || 0), ch.total - 1);
      var subOk = false;
      if (r.sub) {
        ensureGroups(ch);
        var g = ch.groupForIdx[idx];
        subOk = !!(g && g.isParent && g.count > 1);
      }
      // 改章节/题号前先保存未提交的笔记——loadNotes 内部会再调 autoSaveNotes，
      // 但那时 currentChapterId 已是新章节，必须先在此处用旧章节 current 落盘。
      autoSaveNotes();
      currentChapterId = ch.id;
      current = idx;
      // 小题模式（F）是全局开关，切书不重置、跨书保持
      loadStatuses(); loadQBad(); loadSBad(); loadNotes(); loadSm2();
      // 若全局筛选激活且恢复的位置被筛掉，跳到第一条筛中题，避免落在不可见题上
      if (!isAllFilterActive()) {
        const filtered = getFilteredIndices();
        if (filtered.length > 0 && filtered.indexOf(current) === -1) current = filtered[0];
      }
      renderTitle(); switchTo(current); updateFilterCounts();
      return true;
    }
    function switchSubject(subjectId) {
      const subj = SUBJECTS.find(s => s.id === subjectId);
      if (!subj) return;
      autoSaveNotes(); // 切科目前保存未提交的笔记（loadNotes 会重建 notesData）
      // 切科目时若有进行中的复习：提交已评级结果并清除续接会话（跨科目不保留）
      if (reviewSession) exitReviewSession();
      saveResume(); // 先记录当前科目停的位置，再切换
      if (isPracticeSubjectId(curSubjectId)) rememberLastPracticeSubject(curSubjectId);
      if (isPracticeSubjectId(subjectId)) rememberLastPracticeSubject(subjectId);
      curSubjectId = subjectId;
      curSubject = subj;
      CHAPTERS = subj.chapters;
      localStorage.setItem(subjectStorageKey(), subjectId);
      closeSubjectPicker();

      var crumbEl = document.getElementById('headerCurrentSection');
      if (crumbEl) {
        crumbEl.textContent = (subjectId === 'english') ? '考研英语' : '刷题工作台';
      }

      if (subjectId === 'english') {
        setWorkbenchView('english');
        if (typeof window.openEnglishVocabulary === 'function') {
          window.openEnglishVocabulary();
        }
        return;
      }

      migrateAllSm2();   // 切科目时也触发迁移（每个科目只跑一次）
      var resume = loadResume(subjectId);
      if (resume) {
        currentChapterId = resume.ch;
        current = resume.idx;
      } else {
        currentChapterId = subj.initChapterId;
        current = 0;
      }
      // 小题模式（F）是全局开关，切科目不重置、跨科目保持
      setWorkbenchView('practice');
      setPanelTitle('');
      wrongBookWb = null; // 无条件重置错题本书籍筛选（书籍列表按科目不同，防跨科目残留）
      closeAllTitlePanels(); // 关闭可能残留的标题下拉面板（切换后重建）
      loadStatuses(); loadQBad(); loadSBad(); loadNotes(); loadSm2();
      loadSolutionPref(); renderSolDefaultBtn(); updateSolutionUI(); // 解析默认按科目记忆
      renderTitle(); renderStats(); renderNav();
      // 若全局筛选激活且恢复的位置被筛掉，则跳到第一条筛中题，避免落在不可见题上
      if (!isAllFilterActive()) {
        const filtered = getFilteredIndices();
        if (filtered.length > 0 && filtered.indexOf(current) === -1) current = filtered[0];
      }
      switchTo(current);
      updateFilterCounts();
      setPracticeSidebarVisible(true);
    }
    function pickSubject(id) {
      const s = SUBJECTS.find(x => x.id === id);
      if (s) switchSubject(id);
      closeSubjectPicker();
    }
    document.addEventListener('DOMContentLoaded', function () {
      const btnSwitch = document.getElementById('btnSwitchSubject');
      if (btnSwitch) btnSwitch.onclick = openSubjectPicker;
      document.querySelectorAll('#subjectOverlay .subject-option').forEach(function (btn) {
        btn.addEventListener('click', function () { pickSubject(btn.dataset.subject); });
      });
      const so = document.getElementById('subjectOverlay');
      if (so) so.addEventListener('click', function (e) { if (e.target === this) closeSubjectPicker(); });
    });

    // 鼠标侧键后退：详情视图/从错题本跳题后，鼠标后退键回总览或错题本
    document.addEventListener('mouseup', function (e) {
      if (e.button !== 3) return; // 按钮 3 = 浏览器后退键（XButton1）
      if (dashboardDetailReturn) backToDashboardOverview();
      else if (wrongBookReturn) backToWrongBook();
    });
    // 窗口尺寸变化时，若返回按钮可见则重新对齐
    window.addEventListener('resize', function () {
      if (dashboardDetailReturn) {
        const dbtn = document.getElementById('btnBackDashboard');
        if (dbtn) alignBackBtnToMainArea(dbtn);
      }
      if (wrongBookReturn) {
        const btn = document.getElementById('btnBackWrongBook');
        if (btn) alignBackBtnToMainArea(btn);
      }
    });

    // ===== 错题本辅助函数 =====
    // 主学科：去掉"基础篇-/强化篇-"前缀（与全局进度一致）
    function baseSubject(subj) { return String(subj).replace(/^(基础篇|强化篇)[-—]/, ''); }
    function getWbLabel(wb) {
      var order = curSubject ? curSubject.wbOrder : [];
      for (var i = 0; i < order.length; i++) { if (order[i].wb === wb) return order[i].label; }
      return wb;
    }
    let wrongBookWb = null; // 错题本书籍筛选（null=未初始化，首次打开时跟随当前章节栏书籍）

    function updateWrongBookTitle() {
      // 错题本模式：保留标题栏书籍下拉，标题固定为「错题本」
      setPanelTitle('错题本', true);
    }

    function fillWrongBookWbPanel() {
      // 收集有错/糊题的书籍（1000题已并入 30讲/36讲：不再单列 1000题 书，
      // 其错题归入对应 base 书卡；第0讲 wb 已改 '基础30讲' 也并入）。
      var wbSet = new Set();
      for (const ch of CHAPTERS) {
        if (ch.total === 0) continue;
        if (ch.wb === '1000题') continue; // 数据源章节：错题由其 base 伴章汇总
        var key = chapterStatusKey(ch);
        var statusObj;
        try { statusObj = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { statusObj = {}; }
        var ownLen = ch.ownTotal || ch.total;
        for (var i = 0; i < ownLen; i++) {
          if (statusObj[i] === 'wrong' || statusObj[i] === 'vague') { wbSet.add(ch.wb); break; }
        }
        // 1000题 伴章部分也归入 base 书
        if (ch.q1000Id && !wbSet.has(ch.wb)) {
          var qc = chapterById(ch.q1000Id);
          var qkey = chapterStatusKey(qc);
          var qobj;
          try { qobj = JSON.parse(localStorage.getItem(qkey)) || {}; } catch (e) { qobj = {}; }
          for (var q = 0; q < qc.total; q++) {
            if (qobj[q] === 'wrong' || qobj[q] === 'vague') { wbSet.add(ch.wb); break; }
          }
        }
      }
      var entries = [];
      var order = curSubject ? curSubject.wbOrder : [];
      order.forEach(function(e) { if (wbSet.has(e.wb)) entries.push({ wb: e.wb, label: e.label }); });
      wbSet.forEach(function(w) { if (!entries.some(function(e) { return e.wb === w; })) entries.push({ wb: w, label: w }); });
      var defaultWb = order.length > 0 ? order[0].wb : (entries.length > 0 ? entries[0].wb : '');
      // 首次打开（null）：跟随当前章节栏选中的书籍；若该书无错题则回退到第一个有错题的书籍
      if (wrongBookWb === null) {
        var curWb = getChapter() ? getChapter().wb : null;
        wrongBookWb = (curWb && entries.some(function(e) { return e.wb === curWb; })) ? curWb : (entries.length > 0 ? entries[0].wb : defaultWb);
      } else if (!entries.some(function(e) { return e.wb === wrongBookWb; })) {
        wrongBookWb = entries.length > 0 ? entries[0].wb : defaultWb;
      }
      document.getElementById('txtWbWrongbook').textContent = getWbLabel(wrongBookWb);
      fillPanel('panelWbWrongbook', entries, 'wb', 'label', wrongBookWb, function(entry) {
        wrongBookWb = entry.wb;
        renderWrongBook();
      });
    }

    function renderWrongBook() {
      fillWrongBookWbPanel();
      updateWrongBookTitle();
      const grid = document.getElementById('wrongBookGrid');

      // 按书籍筛选 + 按学科分组收集。
      // 合并章节（有 q1000Id）：自身部分(ownTotal) + 伴章 1000题 部分(偏移 ownTotal) 一起进 base 书卡。
      const colMap = {};
      let totalWrong = 0;
      for (const ch of CHAPTERS) {
        if (ch.total === 0) continue;
        if (ch.wb !== wrongBookWb) continue;
        if (ch.wb === '1000题') continue;
        const groups = {}; // { wrong: [], rusty: [], vague: [], familiar: [] }
        // 自身部分
        var key = chapterStatusKey(ch);
        let statusObj;
        try { statusObj = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { statusObj = {}; }
        var ownLen = ch.ownTotal || ch.total;
        for (let i = 0; i < ownLen; i++) {
          var s = statusObj[i];
          if (s === 'wrong') (groups.wrong = groups.wrong || []).push(i);
          else if (s === 'rusty') (groups.rusty = groups.rusty || []).push(i);
          else if (s === 'vague') (groups.vague = groups.vague || []).push(i);
          else if (s === 'familiar') (groups.familiar = groups.familiar || []).push(i);
        }
        // 1000题 伴章部分
        if (ch.q1000Id) {
          var qc = chapterById(ch.q1000Id);
          var qkey = chapterStatusKey(qc);
          let qobj;
          try { qobj = JSON.parse(localStorage.getItem(qkey)) || {}; } catch (e) { qobj = {}; }
          for (let q = 0; q < qc.total; q++) {
            var qs = qobj[q];
            if (qs === 'wrong') (groups.wrong = groups.wrong || []).push(ch.ownTotal + q);
            else if (qs === 'rusty') (groups.rusty = groups.rusty || []).push(ch.ownTotal + q);
            else if (qs === 'vague') (groups.vague = groups.vague || []).push(ch.ownTotal + q);
            else if (qs === 'familiar') (groups.familiar = groups.familiar || []).push(ch.ownTotal + q);
          }
        }
        var totalCount = (groups.wrong ? groups.wrong.length : 0) + (groups.rusty ? groups.rusty.length : 0) + (groups.vague ? groups.vague.length : 0) + (groups.familiar ? groups.familiar.length : 0);
        if (totalCount === 0) continue;
        totalWrong += totalCount;
        const bs = baseSubject(ch.subj);
        (colMap[bs] = colMap[bs] || []).push({ ch, groups });
      }

      let html = '';
      if (totalWrong === 0) {
        html = '<div class="wrongbook-empty">暂无标记为「不会」「困难」「模糊」「较熟练」的题目</div>';
      } else {
        // 列顺序：高数 → 线代 → 概率论（其余排后）
        const SUBJECT_ORDER = ['高数', '线代', '概率论'];
        const colKeys = [];
        SUBJECT_ORDER.forEach(function(s) { if (colMap[s]) colKeys.push(s); });
        Object.keys(colMap).forEach(function(s) { if (colKeys.indexOf(s) === -1) colKeys.push(s); });
        colKeys.forEach(function(bs) {
          const items = colMap[bs];
          html += '<div class="db-subject-col">' +
            '<div class="db-subject-header">' + bs + ' <span class="db-subject-count">' + items.length + ' 讲</span></div>';
          items.forEach(function(item) {
            const ch = item.ch;
            const name = ch.short || ch.name;
            const labels = ch.labels || [];
            var g = item.groups;
            html += '<div class="wrongbook-chapter-card">' +
              '<div class="wrongbook-chapter-name">' + name +
              '<span class="wrongbook-status-count">' +
              (g.familiar ? '<span class="ws w-familiar">较熟 ' + g.familiar.length + '</span>' : '') +
              (g.vague ? '<span class="ws w-vague">模糊 ' + g.vague.length + '</span>' : '') +
              (g.rusty ? '<span class="ws w-rusty">困难 ' + g.rusty.length + '</span>' : '') +
              (g.wrong ? '<span class="ws w-wrong">不会 ' + g.wrong.length + '</span>' : '') +
              '</span></div>' +
              '<div class="wrongbook-q-grid">';
            function qItem(idx, cls, statTitle) {
              const label = labels[idx] || (idx + 1);
              const isQ = ch.q1000Total && idx >= ch.ownTotal;
              const tag = isQ ? '<span class="ws q1000-tag">1000</span>' : '';
              return '<span class="wrongbook-q-item ' + cls + '" data-chapter="' + ch.id + '" data-index="' + idx + '" title="第' + label + '题（' + statTitle + '）">' + label + tag + '</span>';
            }
            if (g.wrong) for (var wIdx of g.wrong) html += qItem(wIdx, 'wrong', '不会');
            if (g.rusty) for (var rIdx of g.rusty) html += qItem(rIdx, 'rusty', '困难');
            if (g.vague) for (var vIdx of g.vague) html += qItem(vIdx, 'vague', '模糊');
            if (g.familiar) for (var fIdx of g.familiar) html += qItem(fIdx, 'familiar', '较熟练');
            html += '</div></div>';
          });
          html += '</div>';
        });
      }
      grid.innerHTML = html;

      // 点击跳转
      grid.querySelectorAll('.wrongbook-q-item').forEach(function(el) {
        el.addEventListener('click', function() {
          const cid = this.getAttribute('data-chapter');
          const idx = parseInt(this.getAttribute('data-index'));
          setWorkbenchView('practice');
          setPanelTitle('');
          renderTitle();

          switchChapter(cid);
          switchTo(idx);

          showWrongBookReturnBtn(true);
        });
      });
    }

    // ===== 渲染题号网格 =====
    function renderNav() {
      const nav = document.getElementById('qnav');
      nav.innerHTML = '';
      const ch = getChapter();
      ensureGroups(ch);
      const cols = effectiveCols();
      nav.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
      const labels = ch.labels;
      const curGroup = ch.groupForIdx[current];
      // 预计算筛中索引集合，renderNav 内多处使用，避免重复调用 getFilteredIndices()。
      // 「全部」筛选下无需构建集合（所有组均可见）。
      const filteredSet = isAllFilterActive() ? null : new Set(getFilteredIndices());

      function appendBadges(btn, i) {
        const labels = ch.labels;
        // 该题组内任一题有笔记或有图片标注，就在题号右上角亮提示圆点
        let groupHasNote = false, groupHasAnnot = false;
        const g0 = ch.groupForIdx[i];
        const start = g0 ? g0.startIdx : i;
        const count = g0 ? g0.count : 1;
        for (var k = 0; k < count; k++) {
          const idx = start + k;
          if (notesData[notesKeyFor(idx)]) groupHasNote = true;
          if (hasQuestionImagesAnnotated(idx)) groupHasAnnot = true;
          if (groupHasNote && groupHasAnnot) break;
        }
        if (qBad[i] || sBad[i] || groupHasNote || groupHasAnnot) {
          const badgeSpan = document.createElement('span');
          badgeSpan.className = 'img-badges';
          if (qBad[i]) { const d = document.createElement('span'); d.className = 'qbad-dot'; d.textContent = 'Q'; badgeSpan.appendChild(d); }
          if (sBad[i]) { const d = document.createElement('span'); d.className = 'sbad-dot'; d.textContent = 'S'; badgeSpan.appendChild(d); }
          if (groupHasNote) { const d = document.createElement('span'); d.className = 'note-dot'; d.textContent = '●'; badgeSpan.appendChild(d); }
          if (groupHasAnnot) { const d = document.createElement('span'); d.className = 'annot-dot'; d.textContent = '●'; badgeSpan.appendChild(d); }
          btn.appendChild(badgeSpan);
        }
      }

      // 按类别聚合分区（同一类别只渲染一个分区标题，兼容单选/多选交替章节如毛中特导论、第四章等）
      var partOrder = getPartOrder(); // 当前科目分区顺序
      var partBuckets = Object.create(null);
      var orderedCats = [];
      partOrder.forEach(function(po) {
        partBuckets[po] = [];
        orderedCats.push(po);
      });
      ch.subGroups.forEach(function(g) {
        var cat = partOfIdx(g.startIdx);
        if (!partBuckets[cat]) {
          partBuckets[cat] = [];
          orderedCats.push(cat);
        }
        // 筛选时只渲染真正命中的题组；不要保留空白题号格，
        // 否则右侧导航会看起来没有跟随左侧状态实时变化。
        var matched = isAllFilterActive() || groupVisibleIndices(g, filteredSet).length > 0;
        if (matched) {
          partBuckets[cat].push(g);
        }
      });

      orderedCats.forEach(function(partLabel) {
        var secGroups = partBuckets[partLabel];
        if (!secGroups || secGroups.length === 0) return;

        // 分区标题
        var secTitle = document.createElement('div');
        secTitle.className = 'section-header';
        secTitle.textContent = partLabel;
        nav.appendChild(secTitle);

        secGroups.forEach(function(g) {
          var btn = document.createElement('button');
          btn.setAttribute('data-group-start', g.startIdx);
          btn.title = g.parentLabel;
          var inCurGroup = (curGroup === g);
          var cls = '';

          if (inCurGroup && (!g.isParent || !subMode)) { cls = 'active'; }

          var visIdx = groupVisibleIndices(g, filteredSet);
          var groupHasVisible = isAllFilterActive() || visIdx.length > 0;
          if (!groupHasVisible) cls += ' filtered-out';

          if (g.isParent) {
            cls += ' has-subs';
            var anyStatus = false;
            for (var k = 0; k < g.count; k++) { if (statuses[g.startIdx + k]) { anyStatus = true; break; } }
            if (anyStatus) cls += ' has-color';
            btn.className = cls.trim();

            for (var k = 0; k < g.count; k++) {
              var idx = g.startIdx + k;
              var bar = document.createElement('span');
              bar.className = 'sub-bar';
              var st = statuses[idx];
              if (st) bar.classList.add(st);
              if (inCurGroup && subMode && idx === current) bar.classList.add('active-sub');
              bar.style.width = (100 / g.count) + '%';
              bar.style.left = (k * 100 / g.count) + '%';
              btn.appendChild(bar);
            }

            var textSpan = document.createElement('span');
            textSpan.className = 'btn-text';
            textSpan.textContent = g.parentLabel;
            btn.appendChild(textSpan);
          } else {
            cls += ' ' + getStatusClass(g.startIdx);
            btn.className = cls.trim();
            btn.textContent = g.parentLabel;
          }

          appendBadges(btn, g.startIdx);

          btn.onclick = function() {
            // 点击侧栏定位到该题组第一个可见题；小题模式（F 全局开关）不重置，跨章/跨题保持
            if (visIdx.length > 0) { switchTo(visIdx[0]); }
          };
          nav.appendChild(btn);
        });
      });

      // 构建视觉行映射（W/S 导航用）
      buildVisualRows(nav);

      renderSubSelectBar(curGroup);
      const practiceSidebar = document.getElementById('practiceSidebar') || document.querySelector('.sidebar-right');
      syncPoliticsMockExamState(!practiceSidebar || !practiceSidebar.hidden);
    }

    // ===== 根据 DOM 构建视觉行映射 =====
    function buildVisualRows(nav) {
      visualRows = [];
      var btns = nav.querySelectorAll('button[data-group-start]');
      var lastTop = -1;
      btns.forEach(function(btn) {
        var top = btn.offsetTop;
        if (top !== lastTop) {
          visualRows.push([]);
          lastTop = top;
        }
        visualRows[visualRows.length - 1].push(parseInt(btn.getAttribute('data-group-start')));
      });
    }

    // W/S：按视觉行偏移（基于 DOM 实际布局，跳过 section header 行）
    function navByGroupOffset(offset) {
      var groups = visibleGroups();
      var g = currentGroup();
      if (!g || visualRows.length === 0) return;

      // 找到当前 group 在哪个视觉行、哪一列
      var curRow = -1, curCol = -1;
      for (var r = 0; r < visualRows.length; r++) {
        var col = visualRows[r].indexOf(g.startIdx);
        if (col !== -1) { curRow = r; curCol = col; break; }
      }
      if (curRow === -1) return;

      var targetRow = curRow + offset;
      if (targetRow < 0 || targetRow >= visualRows.length) return;

      var targetRowSids = visualRows[targetRow];
      // 目标列：优先与当前列同列；若当前列超出目标行长度（目标行较短，如末行不足一列），
      // 夹到目标行最后一个——如 13 题中第 10 题按 S 落到第 13 题（下一行最后一个）。
      var targetCol = Math.min(curCol, targetRowSids.length - 1);
      // 从目标列向外扩展，找最近的可见 group（处理筛选隐藏的题）。
      // 扩展半径覆盖整个目标行：目标行可能比当前列短（上一行/末行不足一列），
      // 此时旧代码 d 上限用 targetRowSids.length 够不到任何项 → S/W 无反应。
      for (var d = 0; d < targetRowSids.length; d++) {
        var left = targetCol - d, right = targetCol + d;
        if (left >= 0) {
          var tgL = groups.find(function(gr) { return gr.startIdx === targetRowSids[left]; });
          if (tgL && groupVisibleIndices(tgL).length > 0) { switchTo(groupVisibleIndices(tgL)[0]); return; }
        }
        if (right < targetRowSids.length && d > 0) {
          var tgR = groups.find(function(gr) { return gr.startIdx === targetRowSids[right]; });
          if (tgR && groupVisibleIndices(tgR).length > 0) { switchTo(groupVisibleIndices(tgR)[0]); return; }
        }
      }
    }

    function navUp() { navByGroupOffset(-1); }
    function navDown() { navByGroupOffset(1); }
    function renderSubSelectBar(curGroup) {
      const bar = document.getElementById('subSelectBar');
      if (!bar) return;

      if (!curGroup || !curGroup.isParent) {
        bar.innerHTML = '';
        bar.style.display = 'none';
        return;
      }

      bar.style.display = 'block';
      bar.innerHTML = '';
      const ch = getChapter();
      const labels = ch.labels;
      const filteredSet = new Set(getFilteredIndices());

      for (let k = 0; k < curGroup.count; k++) {
        const i = curGroup.startIdx + k;
        const btn = document.createElement('button');
        btn.className = 'sub-sel-btn';
        btn.textContent = subSuffix(labels[i]);
        btn.title = labels[i];

        // 未按F时所有子题高亮，按F后仅当前子题高亮
        if (!subMode || i === current) {
          btn.classList.add('active');
        }

        const visible = isAllFilterActive() || filteredSet.has(i);
        if (!visible) { btn.style.display = 'none'; }

        btn.onclick = function () {
          if (!isFiltered(i)) return;
          subMode = true;
          switchTo(i);
        };
        bar.appendChild(btn);
      }
    }

    // ===== 题组级 / 子题级导航 =====
    function visibleGroups() {
      const ch = getChapter();
      ensureGroups(ch);
      if (isAllFilterActive()) return ch.subGroups.slice();
      const filteredSet = new Set(getFilteredIndices());
      return ch.subGroups.filter(g => groupVisibleIndices(g, filteredSet).length > 0);
    }

    function currentGroup() {
      const ch = getChapter();
      ensureGroups(ch);
      return ch.groupForIdx[current];
    }

    function effectiveCols() {
      // 每行列数：按科目配置（数学为 5）；忽略章节数据中的 cols 字段
      return (curSubject && curSubject.navCols) ? curSubject.navCols : 5;
    }

    // A：上一题（题组级：跳上一题组最后一个可见子题；子题级：组内-1，越界跳上一组末尾）
    function navPrev() {
      const g = currentGroup();
      if (!g) return;
      if (subMode) {
        const vis = groupVisibleIndices(g);
        const pos = vis.indexOf(current);
        if (pos > 0) { switchTo(vis[pos - 1]); return; }
      }
      const groups = visibleGroups();
      const gi = groups.indexOf(g);
      if (gi <= 0) return;
      const pv = groupVisibleIndices(groups[gi - 1]);
      if (pv.length > 0) switchTo(pv[pv.length - 1]);
    }

    // D：下一题（题组级：跳下一题组第一个可见子题；子题级：组内+1，越界跳下一组开头）
    function navNext() {
      const g = currentGroup();
      if (!g) return;
      if (subMode) {
        const vis = groupVisibleIndices(g);
        const pos = vis.indexOf(current);
        if (pos !== -1 && pos < vis.length - 1) { switchTo(vis[pos + 1]); return; }
      }
      const groups = visibleGroups();
      const gi = groups.indexOf(g);
      if (gi === -1 || gi >= groups.length - 1) return;
      const nv = groupVisibleIndices(groups[gi + 1]);
      if (nv.length > 0) switchTo(nv[0]);
    }

    // F：切换小题选择模式（全局开关，跨章保持；当前题无子题时仅切换开关，导航仍正常逐题/逐组）
    function toggleSubMode() {
      const g = currentGroup();
      if (!g) return;
      subMode = !subMode;
      renderNav();
      renderSubSelectBar(g);
      // 同步更新题号标签
      const ch = getChapter();
      const labels = ch.labels;
      document.getElementById('qLabel').textContent = subMode ? labels[current] : g.parentLabel;
    }

    // ===== 切换题目 =====
    function updateSolutionUI() {
      const area = document.getElementById('solutionArea');
      const btn = document.getElementById('btnToggle');
      if (showSolution) {
        area.classList.add('show');
        btn.innerHTML = '<span class="func-name">隐藏解析</span><span class="key">Space</span>';
        btn.classList.add('hide');
        // 从隐藏切换为显示时，重新加载解析图并叠加标注：
        // 隐藏期间图片无实际尺寸，标注叠加会被跳过（避免 NaN 放大 bug），
        // 显示后再重新探测/渲染，等图片有尺寸后 onload 里会正常叠加。
        refreshSolutionAnnotations();
      } else {
        area.classList.remove('show');
        btn.innerHTML = '<span class="func-name">显示解析</span><span class="key">Space</span>';
        btn.classList.remove('hide');
      }
    }
    // 对当前已加载的解析图重新叠加标注（隐藏→显示后调用，修复 NaN 放大 bug）
    function refreshSolutionAnnotations() {
      const container = document.getElementById('solutionImgs');
      if (!container) return;
      container.querySelectorAll('.annot-wrapper').forEach(function (wrap) {
        const img = wrap.querySelector('.solution-img');
        const overlay = wrap.querySelector('.annot-overlay');
        if (img && overlay) renderImageAnnotation(img.src, img, overlay);
      });
    }

    function markImageMissing(imgEl, message) {
      if (!imgEl) return;
      imgEl.removeAttribute('src');
      imgEl.alt = message || '图片暂缺';
      imgEl.dataset.missing = '1';
      imgEl.classList.add('image-missing');
    }

    // ===== 图片双源容灾 Fallback =====
    function loadImageWithFallback(imgEl, localSrc, onLoadCallback, onFinalError) {
      imgEl.classList.remove('image-missing');
      delete imgEl.dataset.missing;
      imgEl.dataset.fallback = '0';
      const enableGithubRaw = safeStorageGet('kaoyan_enable_github_fallback') === 'true';
      imgEl.onerror = function() {
        if (enableGithubRaw && this.dataset.fallback === '0') {
          this.dataset.fallback = '1';
          const cdnPrefix = 'https://raw.githubusercontent.com/flanahao/kaoyan-tiku/main/';
          this.src = cdnPrefix + encodeURI(localSrc).replace(/#/g, '%23');
        } else {
          if (onFinalError) onFinalError();
        }
      };
      if (onLoadCallback) {
        imgEl.onload = onLoadCallback;
      }
      imgEl.src = encodeURI(localSrc).replace(/#/g, '%23');
    }

    // 解析图探测代次：切换题目时递增，onload 里丢弃过期题目遗留的图片。
    let _solutionImgGen = 0;
    function setSolutionImages(base) {
      const container = document.getElementById('solutionImgs');
      if (!container) return;
      container.innerHTML = '';
      const gen = ++_solutionImgGen;

      // 从 Manifest 中获取该题目的真实解析切片文件名数组（精准按需加载，彻底杜绝 404）
      const manifestList = (window.SOLUTION_MANIFEST && window.SOLUTION_MANIFEST[base]);
      if (window.SOLUTION_MANIFEST && (!manifestList || manifestList.length === 0)) {
        const wrap = document.createElement('div');
        wrap.className = 'annot-wrapper';
        const img = document.createElement('img');
        img.className = 'solution-img';
        wrap.appendChild(img);
        container.appendChild(wrap);
        markImageMissing(img, '解析图片暂缺，请反馈题号');
        return;
      }
      const fileList = Array.isArray(manifestList) ? manifestList : ['_solution.png'];

      fileList.forEach(function (sliceFilename, idx) {
        const src = base + sliceFilename;
        const img = document.createElement('img');
        img.className = 'solution-img';
        img.alt = '解析' + (idx > 0 ? '（' + (idx + 1) + '）' : '');

        const wrap = document.createElement('div');
        wrap.className = 'annot-wrapper';
        const overlay = document.createElement('div');
        overlay.className = 'annot-overlay';
        overlay.style.display = 'none';
        wrap.appendChild(img);
        wrap.appendChild(overlay);
        container.appendChild(wrap);

        loadImageWithFallback(img, src, function () {
          if (gen !== _solutionImgGen) return; // 已有更新的题目在加载，丢弃
          img.classList.toggle('sbad-border', !!sBad[current]);
          if (hasAnnotation(src)) renderImageAnnotation(src, img, overlay);
        }, function () {
          if (gen !== _solutionImgGen) return;
          if (idx === 0 && fileList.length === 1) {
            markImageMissing(img, '解析图片暂缺，请反馈题号');
          } else {
            if (wrap.parentNode === container) {
              container.removeChild(wrap);
            }
          }
        });
      });
    }

    // ===== 普通浏览标注叠加（切题即见） =====
    var _annotViewers = {}; // key: 归一化 src，value: MarkerView 实例

    // 在捕获阶段拦截只读标注容器内部抛出的 wheel 事件，彻底阻止 marker.js 内部 .canvas-container
    // 监听器执行 e.preventDefault()，从而彻底根除对 Element.prototype 的全局改写污染，
    // 同时保证父容器正常原生滚动、触摸和解析滚动。
    document.addEventListener('wheel', function (e) {
      const path = (typeof e.composedPath === 'function') ? e.composedPath() : [];
      for (let i = 0; i < path.length; i++) {
        const el = path[i];
        if (el && el.classList && (el.classList.contains('annot-overlay') || el.classList.contains('lightbox-annot-overlay'))) {
          e.stopImmediatePropagation();
          break;
        }
      }
    }, { capture: true });

    function clearImageAnnotation(src) {
      const key = normalizeAnnotSrc(src);
      const v = _annotViewers[key];
      if (v) { try { v.remove(); } catch (e) {} delete _annotViewers[key]; }
    }
    function renderImageAnnotation(src, imgEl, overlayEl) {
      const key = normalizeAnnotSrc(src);
      // 移除旧的 overlay
      if (overlayEl) overlayEl.innerHTML = '';
      clearImageAnnotation(key);
      const state = getAnnotation(key);
      if (!state || typeof markerjs3 === 'undefined' || !overlayEl) return;
      // 若图片处于 display:none（解析默认隐藏）或尚未布局出实际尺寸，此时创建 MarkerView 会用 0 尺寸
      // 计算 SVG 矩阵 → NaN → 标注区域被放大/错乱。等图片可见后再渲染（见 updateSolutionUI 的重新触发）。
      if (imgEl.getBoundingClientRect().width === 0 || imgEl.getBoundingClientRect().height === 0) return;
      overlayEl.style.display = '';
      try {
        const viewer = new markerjs3.MarkerView();
        _annotViewers[key] = viewer;
        overlayEl.appendChild(viewer);
        viewer.targetImage = imgEl;
        viewer.show(state);
      } catch (e) { /* 标注渲染失败时静默 */ }
    }
    function renderQuestionAnnotations() {
      const img = document.getElementById('questionImg');
      const overlay = document.getElementById('qAnnotOverlay');
      const src = img && img.src;
      if (!src || !overlay) return;
      if (img.complete && img.naturalWidth > 0) {
        renderImageAnnotation(img.src, img, overlay);
      } else {
        // onload 时重新读 img.src：本地图失败 CDN 兜底后是最终 URL，
        // 标注存在最终 URL 键下，必须用最终 src 查询（入口缓存 src 会导致兜底后标注不显示）
        img.onload = function() { renderImageAnnotation(img.src, img, overlay); };
      }
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function sanitizeOnePageHtml(html) {
      var raw = String(html || '').replace(/src=(["'])embedded-image\1/g, 'src="assets/politics/onepage/shi-gang-overview.png" class="rc-overview-img"');
      if (typeof DOMPurify !== 'undefined') {
        return DOMPurify.sanitize(raw, { ADD_ATTR: ['role', 'tabindex', 'aria-expanded', 'alt', 'src', 'class', 'style'] });
      }
      return raw;
    }

    function renderPoliticsReciteKpCard(card, q, idx, ch) {
      var kpNoStr = String(q.no || (idx + 1)).padStart(3, '0');
      var linkedCnt = Array.isArray(q.questionIds) ? q.questionIds.length : 0;
      var showAllCloze = false;
      var originalMode = false;

      card.innerHTML =
        '<div class="study-recite-head">' +
          '<div class="study-recite-meta">' +
            '<span class="q-type-badge kp-badge">知识点</span>' +
            '<span class="study-recite-theme">' + escapeHtml([q.part, q.theme].filter(Boolean).join(' · ')) + '</span>' +
            '<span class="study-recite-hint">点击遮挡部分查看答案 · 第 ' + (idx + 1) + ' / ' + (ch.total || 0) + ' 个</span>' +
          '</div>' +
          '<div class="study-recite-actions">' +
            '<button type="button" class="study-recite-btn" data-kp-act="reveal">全部显示</button>' +
            '<button type="button" class="study-recite-btn" data-kp-act="orig">原版彩字</button>' +
            '<a class="study-recite-btn is-jump" href="politics-recite.html?kp=' + encodeURIComponent(q.id || '') + '" title="打开左右分栏工作台对照背诵与刷题">分栏刷关联题 (' + linkedCnt + '题) →</a>' +
          '</div>' +
        '</div>' +
        '<div class="study-recite-title-row">' +
          '<span class="study-recite-no">知识点 ' + kpNoStr + '</span>' +
          '<h3 class="study-recite-title">' + escapeHtml(q.prompt || '') + '</h3>' +
        '</div>' +
        '<div class="study-recite-body"></div>';

      var bodyEl = card.querySelector('.study-recite-body');
      var revealBtn = card.querySelector('[data-kp-act="reveal"]');
      var origBtn = card.querySelector('[data-kp-act="orig"]');

      function toggleSpan(span) {
        var next = !span.classList.contains('is-revealed');
        span.classList.toggle('is-revealed', next);
        span.setAttribute('aria-expanded', next ? 'true' : 'false');
      }

      function paintBody() {
        var html = originalMode ? (q.sourceHtml || q.clozeHtml || '') : (q.clozeHtml || q.sourceHtml || '');
        bodyEl.innerHTML = sanitizeOnePageHtml(html);

        bodyEl.querySelectorAll('.rc-cloze').forEach(function(span) {
          span.classList.toggle('is-revealed', showAllCloze);
          span.setAttribute('aria-expanded', showAllCloze ? 'true' : 'false');
          span.addEventListener('click', function() { toggleSpan(span); });
          span.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleSpan(span);
            }
          });
        });

        bodyEl.querySelectorAll('img').forEach(function(img) {
          img.classList.add('rc-overview-img');
          img.addEventListener('click', function() {
            if (window.NotesImageStore && typeof window.NotesImageStore.openZoomModal === 'function') {
              window.NotesImageStore.openZoomModal(img.src, img.alt || q.prompt);
            }
          });
        });

        if (revealBtn) {
          revealBtn.textContent = showAllCloze ? '全部遮挡' : '全部显示';
          revealBtn.classList.toggle('is-active', showAllCloze);
          revealBtn.style.display = originalMode ? 'none' : '';
        }
        if (origBtn) {
          origBtn.classList.toggle('is-active', originalMode);
        }
      }

      if (revealBtn) {
        revealBtn.addEventListener('click', function() {
          showAllCloze = !showAllCloze;
          bodyEl.querySelectorAll('.rc-cloze').forEach(function(span) {
            span.classList.toggle('is-revealed', showAllCloze);
            span.setAttribute('aria-expanded', showAllCloze ? 'true' : 'false');
          });
          revealBtn.textContent = showAllCloze ? '全部遮挡' : '全部显示';
          revealBtn.classList.toggle('is-active', showAllCloze);
        });
      }

      if (origBtn) {
        origBtn.addEventListener('click', function() {
          originalMode = !originalMode;
          paintBody();
        });
      }

      paintBody();
      if (window.PoliticsTextHighlighter) {
        window.PoliticsTextHighlighter.reset();
      }
    }

    function renderPoliticsQuestionCard(q, idx, ch) {
      const card = document.getElementById('questionTextCard');
      if (!card || !q) return;
      if (q.type === 'recite_kp') {
        renderPoliticsReciteKpCard(card, q, idx, ch);
        return;
      }
      const isMulti = q.type === 'multi';
      const typeBadge = isMulti
        ? '<span class="q-type-badge multi">多选题</span>'
        : '<span class="q-type-badge single">单选题</span>';
      
      const choices = q.choices || {};
      let choicesHtml = '';
      ['A', 'B', 'C', 'D'].forEach(function(key) {
        if (choices[key] !== undefined && choices[key] !== null && choices[key] !== '') {
          var choiceContent = typeof renderNotesMarkdown === 'function' ? renderNotesMarkdown(choices[key]) : escapeHtml(choices[key]);
          choicesHtml += '<div class="q-choice-item" data-choice="' + key + '">' +
            '<span class="choice-key">' + key + '</span>' +
            '<div class="choice-text">' + choiceContent + '</div>' +
            '</div>';
        }
      });

      var stemContent = typeof renderNotesMarkdown === 'function' ? renderNotesMarkdown(q.stem || '') : escapeHtml(q.stem || '');

      card.innerHTML = 
        '<div class="q-header-row">' +
          typeBadge +
          '<span class="q-num-badge">第 ' + (idx + 1) + ' 题 / 共 ' + (ch.total || 0) + ' 题</span>' +
        '</div>' +
        '<div class="q-stem">' + stemContent + '</div>' +
        '<div class="q-choices">' + choicesHtml + '</div>';

      card.querySelectorAll('.q-choice-item').forEach(function(item) {
        item.addEventListener('click', function() {
          // 用户长按划选文字（荧光笔划词）时不触发选项勾选切换
          var sel = window.getSelection ? window.getSelection() : null;
          if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
            return;
          }
          if (!isMulti) {
            card.querySelectorAll('.q-choice-item').forEach(function(el) {
              if (el !== item) el.classList.remove('is-selected');
            });
          }
          item.classList.toggle('is-selected');
        });
      });

      if (curSubjectId === 'politics' && window.PoliticsGrading) {
        window.PoliticsGrading.mount(card, q);
      }

      if (curSubjectId === 'politics' && window.PoliticsMockExam) {
        window.PoliticsMockExam.onRenderQuestion(card, q, idx, ch);
      }

      // 只为政治肖1000题提供每个选项独立的个人文字备注。
      // 在既有选项点击监听和 PoliticsGrading.mount 之后挂载。
      if (curSubjectId === 'politics' && window.PoliticsChoiceNotes) {
        const optionNotesKey = userStoragePrefix() +
          'kaoyan_politics_choice_notes_v1_' + ch.id + '_' + idx;
        window.PoliticsChoiceNotes.mount(card, optionNotesKey);
      }

      // 政治肖1000题干与选项启用荧光笔
      if (curSubjectId === 'politics' && window.PoliticsTextHighlighter) {
        var textHlKey = userStoragePrefix() +
          'kaoyan_politics_text_hl_v1_' + ch.id + '_' + idx;
        window.PoliticsTextHighlighter.mount(card, textHlKey);
      }
    }

    function renderPoliticsSolutionCard(q) {
      const card = document.getElementById('solutionTextCard');
      if (!card || !q) return;
      if (q.type === 'recite_kp') {
        var linkedCnt = Array.isArray(q.questionIds) ? q.questionIds.length : 0;
        card.innerHTML =
          '<div class="sol-analysis-body" style="border-top:none;padding-top:0;">' +
            '<h4 class="sol-analysis-title">📖【一页纸原版彩色标注对照】</h4>' +
            '<div class="sol-analysis-content study-recite-orig-source">' +
              sanitizeOnePageHtml(q.sourceHtml || q.clozeHtml || '') +
            '</div>' +
            '<div class="study-recite-linked-note">' +
              '<span>对应一页纸真题/模拟题：<strong>' + linkedCnt + '</strong> 题</span>' +
              '<a class="study-recite-btn is-jump" href="politics-recite.html?kp=' + encodeURIComponent(q.id || '') + '">打开左右分栏同步练习 →</a>' +
            '</div>' +
          '</div>';
        card.querySelectorAll('img').forEach(function(img) {
          img.classList.add('rc-overview-img');
          img.addEventListener('click', function() {
            if (window.NotesImageStore && typeof window.NotesImageStore.openZoomModal === 'function') {
              window.NotesImageStore.openZoomModal(img.src, img.alt || q.prompt);
            }
          });
        });
        return;
      }
      const answer = q.answer || '暂缺';
      var analysisContent = typeof renderNotesMarkdown === 'function' ? renderNotesMarkdown(q.analysis || '暂无解析') : escapeHtml(q.analysis || '暂无解析');
      
      card.innerHTML = 
        '<div class="sol-answer-banner">' +
          '<span class="sol-answer-label">正确答案</span>' +
          '<span class="sol-answer-val">' + escapeHtml(answer) + '</span>' +
        '</div>' +
        '<div class="sol-analysis-body">' +
          '<h4 class="sol-analysis-title">📖【解析精讲】</h4>' +
          '<div class="sol-analysis-content">' + analysisContent + '</div>' +
        '</div>';

      // 政治肖1000题目、选项与解析正文启用荧光笔；不碰正确答案栏、批改或五级掌握度。
      if (curSubjectId === 'politics' && window.PoliticsTextHighlighter) {
        var textHlKey = userStoragePrefix() +
          'kaoyan_politics_text_hl_v1_' + currentChapterId + '_' + current;
        window.PoliticsTextHighlighter.mount(card, textHlKey);
      } else if (window.PoliticsTextHighlighter) {
        window.PoliticsTextHighlighter.reset();
      }
    }

    function switchTo(idx) {
      const ch = getValidPracticeChapter();
      const nextIdx = Number(idx);
      if (!ch || !Number.isInteger(nextIdx) || nextIdx < 0 || nextIdx >= Number(ch.total)) {
        console.warn('[practice] switchTo rejected invalid target:', {
          subjectId: curSubjectId,
          chapterId: currentChapterId,
          idx: idx
        });
        if (!ch && curSubjectId === 'english' && getWorkbenchView() === 'practice') {
          openLastPracticeSubject();
        }
        return false;
      }
      autoSaveNotes(); // 切题前保存未提交的笔记（当前仍是旧题，saveNote 用 current 定位正确）
      current = nextIdx;
      showSolution = defaultShowSolution;
      if (curSubjectId === 'politics' && window.PoliticsMockExam && window.PoliticsMockExam.isExamRunning(currentChapterId)) {
        showSolution = false;
      }

      const base = getImgPath(nextIdx);
      const qImg = document.getElementById('questionImg');
      const qCard = document.getElementById('questionTextCard');
      const sCard = document.getElementById('solutionTextCard');
      const solImgs = document.getElementById('solutionImgs');
      const isProfessional = Boolean(curSubject && (curSubject.id === 'zhuanye' || curSubject.id === 'professional'));

      if (ch && Array.isArray(ch.questions) && ch.questions[nextIdx]) {
        if (qImg) qImg.style.display = 'none';
        if (qCard) {
          qCard.style.display = 'block';
          renderPoliticsQuestionCard(ch.questions[nextIdx], nextIdx, ch);
        }
        if (solImgs) solImgs.style.display = 'none';
        if (sCard) {
          sCard.style.display = 'block';
          renderPoliticsSolutionCard(ch.questions[nextIdx]);
        }
      } else {
        // 从政治文字题切到图片题时清除仅属于旧解析的高亮层。
        if (window.PoliticsTextHighlighter) {
          window.PoliticsTextHighlighter.reset();
        }
        if (qCard) qCard.style.display = 'none';
        if (qImg) qImg.style.display = '';
        if (sCard) sCard.style.display = 'none';
        if (solImgs) solImgs.style.display = '';

        loadImageWithFallback(qImg, getQuestionImagePath(nextIdx, curSubject), function() {
          renderQuestionAnnotations();
        }, function() {
          markImageMissing(qImg, '题目图片暂缺，请反馈题号');
        });
        if (isProfessional && ch && ((ch.wb === '波哥讲义例题' || ch.wb === '波哥习题集' || ch.wb === '波哥强化习题集') && (!window.SOLUTION_MANIFEST || !window.SOLUTION_MANIFEST[base]))) {
          document.getElementById('solutionImgs').innerHTML = '<div class="section-empty" style="text-align:center;padding:12px">（该专业课题目暂无解析图）</div>';
        } else if (ch && ch.wb === '夜雨强化' && (!window.SOLUTION_MANIFEST || !window.SOLUTION_MANIFEST[base])) {
          document.getElementById('solutionImgs').innerHTML = '<div class="section-empty" style="text-align:center;padding:12px">（该强化讲义题目暂无解析图，请参考课程讲解）</div>';
        } else {
          setSolutionImages(base);
        }
      }
      renderQuestionAnnotations(); // 叠加已保存的图片标注（切题即见）
      updateSolutionUI();
      // 更新题号标签
      ensureGroups(ch);
      const g = ch.groupForIdx[current];
      const labels = ch.labels;
      let qLabelText;
      if (subMode) {
        qLabelText = labels[current];
      } else if (g && g.isParent) {
        qLabelText = g.parentLabel;
      } else {
        qLabelText = labels[current];
      }
      document.getElementById('qLabel').textContent = qLabelText;
      updateStatusBtns(); updateQBadBtn(); updateSBadBtn(); updateImgBadWarnings();
      renderNotes();
      renderStats();
      renderNav();
      renderSm2InfoBar();
      saveResume(); // 记住当前停的章节/题目/小题模式，刷新或切科目前保留
      try {
        var qEl = document.getElementById('questionImg');
        if (qEl && typeof qEl.scrollIntoView === 'function') {
          var rect = qEl.getBoundingClientRect();
          if (rect.top < 0 || rect.bottom > window.innerHeight) {
            qEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      } catch (e) {}
      return true;
    }

    // ===== 题目图/解析图不达标 =====
    function updateQBadBtn() { document.getElementById('btnQBad').classList.toggle('marked', !!qBad[current]); }
    function updateSBadBtn() { document.getElementById('btnSBad').classList.toggle('marked', !!sBad[current]); }

    function updateImgBadWarnings() {
      document.getElementById('qBadWarning').classList.toggle('show', !!qBad[current]);
      document.getElementById('sBadWarning').classList.toggle('show', !!sBad[current]);
      document.getElementById('questionImg').classList.toggle('qbad-border', !!qBad[current]);
      document.querySelectorAll('#solutionImgs .solution-img').forEach(img => {
        img.classList.toggle('sbad-border', !!sBad[current]);
      });
    }

    // ===== 笔记渲染 =====
    // Markdown + LaTeX 渲染：marked 转 HTML → DOMPurify 消毒 → auto-render 渲染 KaTeX → 再次消毒
    // 两次消毒：marked 默认放行内联 HTML（防 <img onerror> 等注入）；KaTeX \href 可能生成链接（防 javascript: 链接）
    function sanitizeNotesHtml(html) {
      if (typeof DOMPurify === 'undefined') return String(html).replace(/<[^>]*>/g, ''); // 无 DOMPurify 时兜底去标签
      return DOMPurify.sanitize(html, { ADD_ATTR: ['target', 'data-note-img', 'loading'] });
    }
    function hasExplicitNotesMathDelimiter(line) {
      var text = String(line || '').trim();
      if (!text) return false;

      // 已经由用户显式包裹的公式，不再进行裸公式自动包装。
      if (/\$\$[\s\S]*\$\$/.test(text)) return true;
      if (/(^|[^\\])\$[^$\n]+\$/.test(text)) return true;
      if (/\\\([\s\S]*\\\)/.test(text)) return true;
      if (/\\\[[\s\S]*\\\]/.test(text)) return true;
      if (/\\begin\{(?:equation\*?|align\*?|alignat\*?|gather\*?|CD)\}/.test(text)) return true;

      return false;
    }

    function looksLikeBareNotesLatex(line) {
      var text = String(line || '').trim();
      if (!text || hasExplicitNotesMathDelimiter(text)) return false;

      // Markdown 结构、图片语法、HTML、代码围栏等不自动包装。
      if (/^(?:#{1,6}\s|>|[-+*]\s|\d+[.)]\s|```|~~~|<[^>]+>|!\[[^\]]*\]\()/.test(text)) {
        return false;
      }

      var hasChinese = /[\u3400-\u9fff]/.test(text);
      var commands = text.match(/\\[A-Za-z]+/g) || [];

      // 常见数学命令。用户本次示例中的 stackrel/mathcal/longleftrightarrow/frac/quad/sigma
      // 都属于强数学信号。
      var strongCommand = /\\(?:frac|dfrac|tfrac|sqrt|sum|prod|int|oint|lim|stackrel|overset|underset|mathcal|mathbb|mathbf|mathrm|operatorname|sin|cos|tan|cot|sec|csc|log|ln|exp|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|rho|sigma|phi|psi|omega|infty|partial|nabla|quad|qquad|cdot|times|pm|mp|leq|geq|neq|approx|sim|to|rightarrow|leftarrow|leftrightarrow|longleftrightarrow|mapsto|left|right)\b/.test(text);

      var mathStructure = /(?:\^|_|=|<=|>=|<|>|\\[A-Za-z]+)/.test(text);

      // 强数学命令 + 数学结构，视为裸公式。
      if (strongCommand && (mathStructure || commands.length >= 2)) return true;

      // 没有中文自然语言时，LaTeX 命令配合上下标/等式也视为公式。
      if (!hasChinese && commands.length >= 1 && /(?:\^|_|=|<|>)/.test(text)) return true;

      // 兼容 x^2+y^2=1 这类没有反斜杠的简单独立数学行。
      if (
        !hasChinese &&
        commands.length === 0 &&
        /[=<>^_]/.test(text) &&
        /^[A-Za-z0-9\s+\-*/=<>^_{}()[\].,|:]+$/.test(text)
      ) {
        return true;
      }

      return false;
    }

    function normalizeBareNotesLatex(src) {
      var lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
      var fenceMarker = '';

      return lines.map(function (line) {
        var trimmed = line.trim();
        var fenceMatch = trimmed.match(/^(```|~~~)/);

        if (fenceMatch) {
          if (!fenceMarker) {
            fenceMarker = fenceMatch[1];
          } else if (fenceMarker === fenceMatch[1]) {
            fenceMarker = '';
          }
          return line;
        }

        if (fenceMarker || !trimmed) return line;

        if (looksLikeBareNotesLatex(trimmed)) {
          return '\\[' + trimmed + '\\]';
        }

        return line;
      }).join('\n');
    }

    function protectNotesMath(src) {
      var spans = [];

      function stash(math) {
        var index = spans.length;
        spans.push(math);
        return '\uE000' + index + '\uE001';
      }

      var text = String(src || '');

      // 先保护块级 LaTeX 环境。
      text = text.replace(
        /\\begin\{(equation\*?|align\*?|alignat\*?|gather\*?|CD)\}[\s\S]*?\\end\{\1\}/g,
        stash
      );

      // 再保护显式数学分隔符。
      text = text.replace(/\$\$[\s\S]*?\$\$/g, stash);
      text = text.replace(/\\\[[\s\S]*?\\\]/g, stash);
      text = text.replace(/\\\([\s\S]*?\\\)/g, stash);

      // 最后保护单美元内联公式；排除转义后的 \$。
      text = text.replace(/(^|[^\\])\$([^$\n]+?)\$/gm, function (_, prefix, body) {
        return prefix + stash('$' + body + '$');
      });

      return {
        text: text,
        spans: spans
      };
    }

    function renderNotesMarkdown(src) {
      if (!src) return '';

      var html = '';
      var mathSpans = [];

      try {
        // 1. 先把用户直接粘贴的裸 LaTeX 独立公式行规范化为 \[...\]。
        var normalizedSrc = normalizeBareNotesLatex(src);

        // 2. 在 Markdown 解析前保护所有数学区域，避免 marked 吞反斜杠。
        var protectedMath = protectNotesMath(normalizedSrc);
        mathSpans = protectedMath.spans;

        // 3. Markdown -> HTML。
        var md = marked.parse(protectedMath.text, { breaks: true });

        // 3.5 将 noteimg:// 占位解析为 data-note-img 与缓存图片 src，确保 DOMPurify 安全放行。
        if (window.NotesImageStore && typeof window.NotesImageStore.resolveHtmlImages === 'function') {
          md = window.NotesImageStore.resolveHtmlImages(md);
        }

        // 4. 第一次消毒。
        html = sanitizeNotesHtml(md);
      } catch (e) {
        console.warn('[notes] Markdown render failed:', e);
        html = String(src).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      }

      var holder = document.createElement('div');
      holder.innerHTML = html;

      // 5. 在 DOM text node 中还原原始 LaTeX 文本。
      restoreMathPlaceholders(holder, mathSpans);

      // 6. KaTeX auto-render。
      try {
        if (typeof renderMathInElement !== 'function') {
          console.error('[notes] KaTeX auto-render 未加载');
          return sanitizeNotesHtml(holder.innerHTML);
        }

        renderMathInElement(holder, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true },
            { left: '\\begin{equation}', right: '\\end{equation}', display: true },
            { left: '\\begin{equation*}', right: '\\end{equation*}', display: true },
            { left: '\\begin{align}', right: '\\end{align}', display: true },
            { left: '\\begin{align*}', right: '\\end{align*}', display: true },
            { left: '\\begin{alignat}', right: '\\end{alignat}', display: true },
            { left: '\\begin{alignat*}', right: '\\end{alignat*}', display: true },
            { left: '\\begin{gather}', right: '\\end{gather}', display: true },
            { left: '\\begin{gather*}', right: '\\end{gather*}', display: true },
            { left: '\\begin{CD}', right: '\\end{CD}', display: true }
          ],
          throwOnError: false,
          trust: false,
          ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
          errorCallback: function (message, error) {
            console.warn('[notes latex]', message, error);
          }
        });
      } catch (e) {
        console.warn('[notes] KaTeX render failed:', e);
      }

      // 7. KaTeX 渲染后再次消毒，保持当前安全策略。
      return sanitizeNotesHtml(holder.innerHTML);
    }

    // 把 N 占位符还原为原始 LaTeX 文本（text node，不经 HTML 解析）
    function restoreMathPlaceholders(root, spans) {
      if (!spans.length || !root) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        var txt = node.nodeValue || '';
        if (txt.indexOf('') === -1) continue;
        var frag = document.createDocumentFragment();
        var re = /([0-9]+)/g, m, last = 0, hit = false;
        while ((m = re.exec(txt)) !== null) {
          if (m.index > last) frag.appendChild(document.createTextNode(txt.substring(last, m.index)));
          var idx = parseInt(m[1], 10);
          if (spans[idx] !== undefined) frag.appendChild(document.createTextNode(spans[idx]));
          last = m.index + m[0].length;
          hit = true;
        }
        if (!hit) continue;
        if (last < txt.length) frag.appendChild(document.createTextNode(txt.substring(last)));
        node.parentNode.replaceChild(frag, node);
      }
    }

    function renderNotesIntoElement(el, src) {
      if (!el) return;
      el.innerHTML = renderNotesMarkdown(src || '');
      if (window.NotesImageStore && typeof window.NotesImageStore.hydrateImages === 'function') {
        window.NotesImageStore.hydrateImages(el);
      }
    }

    function flashNoteImageStatus(msg) {
      var el = document.getElementById('notesImgStatus');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(flashNoteImageStatus._timer);
      flashNoteImageStatus._timer = setTimeout(function () {
        el.classList.remove('show');
        el.textContent = '';
      }, 2400);
    }

    async function appendNoteImagesToTextarea(files) {
      if (!window.NotesImageStore || !files || !files.length) return;
      const textarea = document.getElementById('notesTextarea');
      if (!textarea) return;
      flashNoteImageStatus('正在处理图片...');
      try {
        const snippets = [];
        for (let i = 0; i < files.length; i++) {
          const saved = await window.NotesImageStore.saveImageBlob(files[i]);
          if (saved && saved.id) {
            snippets.push('![笔记图片](noteimg://' + saved.id + ')');
          }
        }
        if (!snippets.length) return;
        window.NotesImageStore.insertMarkdownAtCursor(textarea, snippets.join('\n'));
        notesDirty = true;
        clearTimeout(notesPreviewTimer);
        renderNotesIntoElement(document.getElementById('notesPreview'), textarea.value);
        flashNoteImageStatus('✓ 已插入 ' + snippets.length + ' 张图片');
      } catch (err) {
        console.warn('[notes-image] insert failed:', err);
        flashNoteImageStatus('⚠ 图片插入失败');
      }
    }

    // 编辑时右侧实时预览（防抖）
    var notesPreviewTimer = null;
    function updateNotesPreview() {
      clearTimeout(notesPreviewTimer);
      notesPreviewTimer = setTimeout(function() {
        var preview = document.getElementById('notesPreview');
        var textarea = document.getElementById('notesTextarea');
        renderNotesIntoElement(preview, textarea ? textarea.value : '');
      }, 200);
    }

    // 大牙肖八解析课件自动挂载（只读展示于肖秀荣八套卷笔记区上方，不影响个人笔记与图片粘贴）
    let presetDayaCollapsed = false;
    function getPresetNoteImages(chId, label) {
      const map = typeof window !== 'undefined' ? window.POLITICS_XIAO8_DAYA_NOTES : null;
      const chMap = map && chId ? map[chId] : null;
      const list = chMap && label ? chMap[label] : null;
      return Array.isArray(list) ? list : [];
    }
    function stripOldNoteImageLines(src) {
      return String(src || '')
        .split(/\r?\n/)
        .filter(function (line) {
          return !/^\s*!\[[^\]]*\]\(noteimg:\/\/[a-zA-Z0-9_-]+\)\s*$/.test(line);
        })
        .join('\n')
        .replace(/^\n+|\n+$/g, '');
    }
    function renderPresetNoteDaya(hasPersonalNote) {
      const box = document.getElementById('notesPresetDaya');
      const renderEl = document.getElementById('notesRender');
      if (!box) return false;
      const ch = getChapter();
      const label = (ch && Array.isArray(ch.labels) && ch.labels[current]) ? ch.labels[current] : '';
      const imgs = (curSubjectId === 'politics' && ch) ? getPresetNoteImages(ch.id, label) : [];

      if (!imgs.length) {
        box.style.display = 'none';
        box.innerHTML = '';
        if (renderEl) renderEl.classList.remove('is-empty-with-preset');
        return false;
      }

      box.style.display = '';
      box.classList.toggle('is-collapsed', presetDayaCollapsed);
      box.innerHTML = '';

      const head = document.createElement('div');
      head.className = 'notes-preset-daya-head';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'notes-preset-daya-title';
      titleWrap.innerHTML =
        '<span>🎓 大牙肖八解析课件</span>' +
        '<span class="notes-preset-daya-badge">' + imgs.length + ' 张</span>';
      head.appendChild(titleWrap);

      const actions = document.createElement('div');
      actions.className = 'notes-preset-daya-actions';

      const nk = notesKeyFor(current);
      const personalSrc = notesData[nk] || '';
      if (/noteimg:\/\/[a-zA-Z0-9_-]+/.test(personalSrc)) {
        const cleanBtn = document.createElement('button');
        cleanBtn.type = 'button';
        cleanBtn.className = 'notes-preset-daya-btn is-clean';
        cleanBtn.textContent = '🧹 清理旧手截';
        cleanBtn.title = '移除本题旧手动截图，仅保留文字笔记与大牙高清课件';
        cleanBtn.onclick = function () {
          const cleaned = stripOldNoteImageLines(notesData[nk]);
          if (cleaned) notesData[nk] = cleaned;
          else delete notesData[nk];
          saveNotes();
          renderNotes();
          renderNav();
        };
        actions.appendChild(cleanBtn);
      }

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'notes-preset-daya-btn';
      toggleBtn.textContent = presetDayaCollapsed ? '展开课件' : '收起课件';
      toggleBtn.onclick = function () {
        presetDayaCollapsed = !presetDayaCollapsed;
        box.classList.toggle('is-collapsed', presetDayaCollapsed);
        toggleBtn.textContent = presetDayaCollapsed ? '展开课件' : '收起课件';
      };
      actions.appendChild(toggleBtn);
      head.appendChild(actions);
      box.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'notes-preset-daya-grid';
      imgs.forEach(function (src, i) {
        const card = document.createElement('div');
        card.className = 'notes-preset-daya-card';

        const img = document.createElement('img');
        img.className = 'notes-preset-daya-img';
        img.loading = 'lazy';
        img.src = src;
        img.alt = (ch.short || ch.name || '肖八') + ' ' + label + ' 大牙解析 图' + (i + 1);
        img.onclick = function () {
          if (window.NotesImageStore && typeof window.NotesImageStore.openZoomModal === 'function') {
            window.NotesImageStore.openZoomModal(img.src, img.alt);
          }
        };
        card.appendChild(img);

        if (imgs.length > 1) {
          const cap = document.createElement('span');
          cap.className = 'notes-preset-daya-cap';
          cap.textContent = (i + 1) + ' / ' + imgs.length;
          card.appendChild(cap);
        }
        grid.appendChild(card);
      });
      box.appendChild(grid);

      if (renderEl) renderEl.classList.toggle('is-empty-with-preset', !hasPersonalNote);
      return true;
    }

    // 查看模式：渲染结果常驻显示在「笔记」下方
    function renderNotes() {
      const hasNote = notesData[notesKeyFor(current)];
      const duo = document.getElementById('notesDuo');
      if (duo) duo.style.display = 'none'; // 非编辑态隐藏双栏编辑区
      const render = document.getElementById('notesRender');
      render.style.display = '';
      renderNotesIntoElement(render, hasNote || '');
      renderPresetNoteDaya(!!hasNote);
      document.getElementById('btnNoteEdit').style.display = '';
      const btnImg = document.getElementById('btnNoteImg');
      if (btnImg) btnImg.style.display = 'none';
      document.getElementById('btnNoteSave').style.display = 'none';
      document.getElementById('btnNoteCancel').style.display = 'none';
      document.getElementById('btnNoteDelete').style.display = hasNote ? '' : 'none';
    }

    // ===== 题号右上角「有笔记 / 有标注」提示（右侧导航角标） =====
    // 指定题号 idx 的题目图/解析图是否有标注
    function hasQuestionImagesAnnotated(idx) {
      // 用 getImgPath(idx) 自动路由到伴章路径（1000题 段）
      const base = getImgPath(idx);
      if (hasAnnotation(base + '_question.png')) return true;
      for (var n = 1; n <= 20; n++) {
        if (hasAnnotation(n === 1 ? base + '_solution.png' : base + '_solution_' + n + '.png')) return true;
      }
      return false;
    }
    // 有笔记（按当前题号 label）或任一图片有标注 → 右侧导航题号亮提示圆点（见 renderNav/appendBadges）

    function enterEditMode() {
      const duo = document.getElementById('notesDuo');
      const render = document.getElementById('notesRender');
      const btnEdit = document.getElementById('btnNoteEdit');
      const btnImg = document.getElementById('btnNoteImg');
      const imgInput = document.getElementById('noteImgInput');
      const btnSave = document.getElementById('btnNoteSave');
      const btnCancel = document.getElementById('btnNoteCancel');
      const btnDelete = document.getElementById('btnNoteDelete');

      const label = getChapter().labels[current];
      const textarea = document.getElementById('notesTextarea');
      textarea.value = notesData[notesKeyFor(current)] || '';
      duo.style.display = '';
      render.style.display = 'none';
      btnEdit.style.display = 'none';
      if (btnImg) btnImg.style.display = '';
      btnSave.style.display = '';
      btnCancel.style.display = '';
      btnDelete.style.display = 'none';
      textarea.focus();
      notesDirty = false; // 进入编辑时重置（初始值即已保存内容）
      updateNotesPreview();

      // 实时预览（防抖）+ 标记未保存改动
      textarea.oninput = function() {
        notesDirty = true;
        updateNotesPreview();
      };
      // Enter 保存，Shift+Enter 换行
      textarea.onkeydown = function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          saveNote();
        }
      };
      // 支持 Ctrl+V 直接粘贴剪贴板图片（仅含文本时保留原文本/LaTeX粘贴行为）
      textarea.onpaste = function(e) {
        if (!window.NotesImageStore) return;
        const imgs = window.NotesImageStore.extractImagesFromClipboard(e.clipboardData);
        if (!imgs.length) return;
        e.preventDefault();
        appendNoteImagesToTextarea(imgs);
      };
      // 支持拖拽图片文件到编辑区插入
      duo.ondragover = function(e) {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1) {
          e.preventDefault();
          duo.classList.add('is-dragover');
        }
      };
      duo.ondragleave = function(e) {
        if (!duo.contains(e.relatedTarget)) {
          duo.classList.remove('is-dragover');
        }
      };
      duo.ondrop = function(e) {
        duo.classList.remove('is-dragover');
        if (!window.NotesImageStore || !e.dataTransfer) return;
        const imgs = window.NotesImageStore.extractImagesFromFileList(e.dataTransfer.files);
        if (!imgs.length) return;
        e.preventDefault();
        appendNoteImagesToTextarea(imgs);
      };
      if (btnImg && imgInput) {
        btnImg.onclick = function() { imgInput.click(); };
        imgInput.onchange = function() {
          if (!window.NotesImageStore) return;
          const imgs = window.NotesImageStore.extractImagesFromFileList(imgInput.files);
          if (imgs.length) appendNoteImagesToTextarea(imgs);
          imgInput.value = '';
        };
      }
    }

    // 浏览题目期间未点“编辑”时，直接按 Ctrl+V 粘贴截图也能自动进入编辑并插入图片
    if (typeof document !== 'undefined' && !window._notesGlobalImagePasteBound) {
      window._notesGlobalImagePasteBound = true;
      document.addEventListener('paste', function(e) {
        if (getWorkbenchView() !== 'practice') return;
        const lb = document.getElementById('lightbox');
        if (lb && lb.classList.contains('show')) return;
        const active = document.activeElement;
        if (active && active.id === 'notesTextarea') return;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
        if (!window.NotesImageStore) return;
        const imgs = window.NotesImageStore.extractImagesFromClipboard(e.clipboardData);
        if (!imgs.length) return;
        const ch = getValidPracticeChapter();
        if (!ch) return;
        e.preventDefault();
        enterEditMode();
        appendNoteImagesToTextarea(imgs);
      });
    }

    function saveNote() {
      const nk = notesKeyFor(current);
      const textarea = document.getElementById('notesTextarea');
      const val = textarea.value.trim();
      if (val) {
        notesData[nk] = val;
      } else {
        delete notesData[nk];
      }
      saveNotes();
      notesDirty = false;
      renderNotes(); // 保存后回到查看模式（渲染结果）
      renderNav();
    }

    // 离开编辑态前的自动保存：若有未提交改动且仍在编辑态，落盘并退出编辑态
    function autoSaveNotes() {
      if (!notesDirty) return;
      const duo = document.getElementById('notesDuo');
      if (duo && duo.style.display === 'none') { notesDirty = false; return; } // 已退出编辑态，忽略残留标志
      saveNote(); // 内部写 notesData + saveNotes + renderNotes（退出编辑态）+ 清零 notesDirty
    }

    function cancelNoteEdit() {
      notesDirty = false; // 用户主动放弃编辑，丢弃未保存内容
      renderNotes(); // 取消后回到查看模式（渲染结果）
    }

    function deleteNote() {
      delete notesData[notesKeyFor(current)];
      saveNotes();
      notesDirty = false;
      renderNotes();
      renderNav();
    }

    function focusNotes() {
      enterEditMode(); // N 键：直接进入编辑
    }

    function toggleQBad() { qBad[current] = !qBad[current]; if (!qBad[current]) delete qBad[current]; saveQBad(); updateQBadBtn(); updateImgBadWarnings(); renderNav(); }
    function toggleSBad() { sBad[current] = !sBad[current]; if (!sBad[current]) delete sBad[current]; saveSBad(); updateSBadBtn(); updateImgBadWarnings(); renderNav(); }

    // ===== 组合键检测（Z/X/C 5级打标） =====
    // 顺序无关：任意顺序按下 Z+X → 较熟练；X+C → 困难；单键 200ms 超时后触发各自等级
    // 注：C 也需等待 200ms（非立即触发），否则 C+X 无法识别为「困难」。
    let comboState = { z: false, x: false, c: false, timer: null };
    function resetCombo() {
      comboState.z = false; comboState.x = false; comboState.c = false;
      if (comboState.timer) { clearTimeout(comboState.timer); comboState.timer = null; }
    }
    function handleStatusKey(key) {
      // 注：调用方已在 keydown 中做了 INPUT/TEXTAREA 过滤
      var ch = key.toLowerCase();
      if (ch !== 'z' && ch !== 'x' && ch !== 'c') { resetCombo(); return; }
      comboState[ch] = true;
      // 清除之前的超时计时器（每次按键重新计时 200ms）
      if (comboState.timer) { clearTimeout(comboState.timer); comboState.timer = null; }
      // 检测组合键（顺序无关）
      // Z + X → 较熟练 (familiar, lv4)
      if (comboState.z && comboState.x) {
        setStatus('familiar'); resetCombo(); return;
      }
      // X + C → 困难 (rusty, lv2)
      if (comboState.x && comboState.c) {
        setStatus('rusty'); resetCombo(); return;
      }
      // 未形成组合，等待 200ms 后按单键触发
      comboState.timer = setTimeout(function() {
        if (comboState.z) { setStatus('proficient'); }
        else if (comboState.x) { setStatus('vague'); }
        else if (comboState.c) { setStatus('wrong'); }
        resetCombo();
      }, 200);
    }

    // ===== 掌握度 =====
    function updateStatusBtns() {
      const cur = statuses[current] || '';
      ['proficient', 'familiar', 'vague', 'rusty', 'wrong'].forEach(function(s) {
        const btn = document.getElementById('btn' + s.charAt(0).toUpperCase() + s.slice(1));
        if (!btn) return;
        btn.className = 'gel-btn btn-status' + (s === cur ? ' ' + s + ' active' : '');
      });
      // 同步移动端快捷药丸按钮状态
      const mWrong = document.getElementById('mBtnWrong');
      const mVague = document.getElementById('mBtnVague');
      const mProf = document.getElementById('mBtnProficient');
      if (mWrong) mWrong.classList.toggle('active', cur === 'wrong');
      if (mVague) mVague.classList.toggle('active', cur === 'vague');
      if (mProf) mProf.classList.toggle('active', cur === 'proficient');
    }

    function setStatus(status) {
      if (!ensurePracticeActionContext('setStatus')) return false;
      if (['proficient', 'familiar', 'vague', 'rusty', 'wrong'].indexOf(status) === -1) {
        console.warn('[practice] ignored invalid status:', status);
        return false;
      }
      const markedIdx = current;
      const had = statuses[markedIdx];
      // 复习会话中不允许取消标记（同一键重复选 = 正常记录，不 toggle off）
      const togglingOff = reviewSession ? false : (had === status);
      // 撤销栈：记录本次修改前的状态（仅一次；togglingOff 与置新值互斥）
      pushUndo(markedIdx, had, currentChapterId);
      if (togglingOff) { delete statuses[markedIdx]; }
      else { statuses[markedIdx] = status; }
      saveStatuses(); updateStatusBtns(); renderStats(); renderNav(); updateFilterCounts();

      if (!togglingOff &&
          window.StudyAnalytics &&
          typeof window.StudyAnalytics.recordStatus === 'function') {
        window.StudyAnalytics.recordStatus({
          subjectId: curSubjectId,
          chapterId: currentChapterId,
          idx: markedIdx,
          itemKey: String(markedIdx),
          status: status,
          source: reviewSession ? 'sm2' : 'mark'
        });
      }

      const scoreMap = { proficient: 5, familiar: 4, vague: 3, rusty: 2, wrong: 1 };
      const score = scoreMap[status];
      if (reviewSession && !togglingOff && score) {
        // 复习会话评级：延迟提交，不即时改 SM-2
        const item = reviewCurrentItem();
        const isReviewTarget = item && currentChapterId === item.chapterId && markedIdx === item.idx;
        if (isReviewTarget) {
          item.finalScore = score;
          item.status = 'graded';
          reviewAdvance(1); // 评级后自动进入下一复习题
        } else {
          // A/D/W/S 漂移到相邻题评级：只重定基线，不改复习位置
          rebaselineSm2(markedIdx, score);
        }
      } else if (!togglingOff && score) {
        // 非复习改标：重定基线（不累加），首打标自动跳到下一题
        rebaselineSm2(markedIdx, score);
        const relocated = relocateAfterFilterMutation(markedIdx);
        if (!had && !relocated) navNext();
      } else if (!reviewSession && togglingOff) {
        // 取消掌握度时同步删除排期；否则“未标记”题仍会留在 SM-2 队列。
        delete sm2[markedIdx];
        saveSm2();
        relocateAfterFilterMutation(markedIdx);
      }
      renderSm2InfoBar();
      return true;
    }

    function relocateAfterFilterMutation(markedIdx) {
      if (isAllFilterActive() || isFiltered(markedIdx)) return false;
      const filtered = getFilteredIndices();
      if (filtered.length === 0) {
        applyFilter('all');
        switchTo(markedIdx);
        return true;
      }
      const nextIdx = filtered.find(function (idx) { return idx > markedIdx; });
      switchTo(nextIdx === undefined ? filtered[0] : nextIdx);
      return true;
    }

    // ===== 撤销最近一次掌握度标记 =====
    var undoStack = [];
    function pushUndo(idx, prevStatus, chapterId) {
      var prevSm2 = sm2[idx] ? JSON.parse(JSON.stringify(sm2[idx])) : null;
      var reviewSnapshot = reviewSession ? JSON.parse(JSON.stringify(reviewSession)) : null;
      undoStack.push({
        subjectId: curSubjectId,
        idx: idx,
        prevStatus: prevStatus || '',
        prevSm2: prevSm2,
        reviewSnapshot: reviewSnapshot,
        chapterId: chapterId || currentChapterId
      });
      if (undoStack.length > 50) undoStack.shift();
    }
    function undoLastMark() {
      if (undoStack.length === 0) return;
      var act = undoStack.pop();
      if (!isPracticeSubjectId(act.subjectId)) return;

      // 先回到原科目，再加载原章节的全部内存态，避免把撤销写进当前科目。
      if (act.subjectId !== curSubjectId) {
        switchSubject(act.subjectId);
      }
      const targetChapter = chapterById(act.chapterId);
      if (!targetChapter || act.idx < 0 || act.idx >= Number(targetChapter.total)) {
        console.warn('[undo] skipped stale target:', act);
        return;
      }
      if (act.chapterId !== currentChapterId) {
        autoSaveNotes();
        currentChapterId = act.chapterId;
        current = act.idx;
        loadStatuses(); loadQBad(); loadSBad(); loadNotes(); loadSm2();
      }

      if (act.prevStatus) { statuses[act.idx] = act.prevStatus; }
      else { delete statuses[act.idx]; }

      if (act.prevSm2) sm2[act.idx] = JSON.parse(JSON.stringify(act.prevSm2));
      else delete sm2[act.idx];

      saveStatuses();
      saveSm2();

      if (act.reviewSnapshot) {
        reviewSession = JSON.parse(JSON.stringify(act.reviewSnapshot));
        saveReviewSession();
        document.getElementById('statsBlock').style.display = 'none';
        document.getElementById('reviewQueuePanel').style.display = '';
        document.getElementById('reviewControls').style.display = '';
      }

      setWorkbenchView('practice');
      renderTitle();
      switchTo(act.idx);
      updateStatusBtns(); renderStats(); renderNav(); updateFilterCounts();
      if (act.reviewSnapshot) {
        renderReviewQueue();
        renderReviewProgress();
      } else {
        relocateAfterFilterMutation(act.idx);
      }
      renderSm2InfoBar();
    }

    function toggleSolution() {
      showSolution = !showSolution;
      saveSolutionPref(); // 解析显示开关持久化（按科目记忆）
      updateSolutionUI();
    }

    function toggleDefaultSolution() {
      defaultShowSolution = !defaultShowSolution;
      showSolution = defaultShowSolution;
      saveSolutionPref(); // 解析默认偏好持久化（按科目记忆）
      renderSolDefaultBtn();
      updateSolutionUI();
    }

    function renderSolDefaultBtn() {
      const text = defaultShowSolution ? '解析默认：显示' : '解析默认：隐藏';
      setBtnNavText('btnSolDefault', text, 'icon-lightbulb', 'Shift+Space');
    }

    // ===== 筛选栏数字统计 =====
    // 标注题号集合缓存：切章/切科目时重建，saveAnnotation/clearAnnotation 时增量更新，
    // 避免 updateFilterCounts（热路径）每次对整章每题 ×20 张解析图做标注查询。
    var annotIdxCache = new Set();
    var annotIdxCacheChapter = null;
    function rebuildAnnotIdxCache() {
      annotIdxCache = new Set();
      annotIdxCacheChapter = getChapter();
      const total = annotIdxCacheChapter.total;
      for (let i = 0; i < total; i++) {
        if (hasQuestionImagesAnnotated(i)) annotIdxCache.add(i);
      }
    }
    function annotIdxHas(i) {
      const ch = getChapter();
      if (ch !== annotIdxCacheChapter) rebuildAnnotIdxCache();
      return annotIdxCache.has(i);
    }
    function updateFilterCounts() {
      const ch = getChapter();
      const total = ch.total;
      let prof = 0, vag = 0, wr = 0;
      // 按本章合并索引统计（与 renderStats 一致）：statuses[i] 只取 0..total-1，
      // 避免 Object.values 扫到合并章节 1000题 段的其它书索引造成重复/虚高计数。
      for (let i = 0; i < total; i++) {
        const s = statuses[i];
        if (s === 'proficient' || s === 'familiar') prof++;
        else if (s === 'vague' || s === 'rusty') vag++;
        else if (s === 'wrong') wr++;
      }
      // 带笔记/标注计数：标注集合走增量缓存（annotIdxHas），笔记查表 O(1)。
      let withNoteOrAnnot = 0;
      for (let i = 0; i < total; i++) {
        if (notesData[notesKeyFor(i)] || annotIdxHas(i)) withNoteOrAnnot++;
      }
      const setCount = function(filter, val) {
        const el = document.querySelector('.filter-btn[data-filter="' + filter + '"] .filter-count');
        if (el) el.textContent = val;
      };
      setCount('all', total);
      setCount('proficient', prof);
      setCount('vague', vag);
      setCount('wrong', wr);
      setCount('unmarked', withNoteOrAnnot);
    }

    // ===== 灯箱（图片点击全屏） =====
    let lbScale = 1, lbTranslateX = 0, lbTranslateY = 0, lbDragging = false, lbLastX = 0, lbLastY = 0;

    function lbApplyTransform() {
      const img = document.getElementById('lightboxImg');
      img.style.transform = 'translate(' + lbTranslateX + 'px,' + lbTranslateY + 'px) scale(' + lbScale + ')';
    }


    document.addEventListener('DOMContentLoaded', function () {
      const overlay = document.getElementById('lightbox');
      const lbImg = document.getElementById('lightboxImg');

      // 题目图片点击打开灯箱。
      // 用捕获阶段监听 .annot-wrapper（图片 + readonly 标注层的父容器）：
      // 有标注时 readonly 标注层（mjs-marker-view 及其 shadow 内部）会覆盖图片区域，
      // 点击的 target 是标注层本身而非 <img>，冒泡阶段到不了 questionImg（questionImg
      // 是兄弟节点，不在事件路径上）。捕获阶段在 wrapper 上先于 target 处理，且能拿到
      // 图片 src，保证无论是否命中标注层都能开灯箱。
      document.getElementById('qAnnotWrap').addEventListener('click', function (e) {
        const textCard = document.getElementById('questionTextCard');
        if (textCard && textCard.style.display !== 'none') return;
        const img = document.getElementById('questionImg');
        const src = img && img.src;
        if (src && !src.endsWith('/')) openLightbox(src);
      }, true);
      // 解析图片（含分片）也可点击打开灯箱。
      // 捕获阶段监听：有标注时点击 target 是标注层（mjs-marker-view）而非 <img>，
      // 需从事件路径里找对应的 .solution-img 取 src（与主题目图同理，见 qAnnotWrap）。
      document.getElementById('solutionImgs').addEventListener('click', function (e) {
        // 从事件路径找 .solution-img（覆盖 命中标注层 / 命中 <img> 两种情况）。
        // 有标注时点击命中标注层，.solution-img 是 .annot-overlay 的兄弟节点、不在路径上，
        // 但 .annot-wrapper 是标注层的祖先、一定在路径上——从它里面取回被覆盖的那张 <img>。
        const path = e.composedPath ? e.composedPath() : (e.path || []);
        let img = null;
        for (let i = 0; i < path.length; i++) {
          const el = path[i];
          if (el && el.classList) {
            if (el.classList.contains('solution-img')) { img = el; break; }
            if (el.classList.contains('annot-wrapper')) {
              const im = el.querySelector('.solution-img');
              if (im) { img = im; break; }
            }
          }
        }
        const src = img && img.src;
        if (src && !src.endsWith('/')) openLightbox(src);
      }, true);

      document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
      overlay.addEventListener('click', function (e) { if (e.target === overlay) closeLightbox(); });

      // 标注模式下点击非图片背景：与查看模式一致地退出（保存标注并回到灯箱查看）。
      // mjs-marker-area 铺满灯箱，需在 capture 阶段拦截：命中 marker-area 本身或其后代空白区即视为背景点击。
      overlay.addEventListener('click', function (e) {
        if (!lbAnnotMode) return;
        const ma = lbMarkerArea;
        if (!ma) return;
        // 工具栏 / 标注按钮 / 关闭按钮上的点击不拦截
        if (e.target.closest && e.target.closest('#annotToolbar, #lightboxAnnotate, #lightboxClose')) return;
        // 判断是否点在图内：标记编辑区（canvas-container）内的图片/控件算图内，其余算背景
        let insideImage = false;
        try {
          const cc = ma.shadowRoot && ma.shadowRoot.querySelector('.canvas-container');
          const imgEl = cc && cc.querySelector('img');
          if (imgEl && imgEl.getBoundingClientRect) {
            const r = imgEl.getBoundingClientRect();
            insideImage = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          }
        } catch (err) {}
        if (!insideImage) {
          e.stopPropagation();
          // 无标注内容 → 直接退出灯箱；有标注内容 → 先保存并退出标注模式（回到灯箱查看）
          if (annotHasContent()) saveAnnotationFromArea();
          else closeLightbox();
        }
      }, true);

      // 灯箱滚轮缩放
      overlay.addEventListener('wheel', function (e) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 1.15 : 0.87;
        const newScale = Math.min(Math.max(lbScale * delta, 0.5), 5);
        const rect = lbImg.getBoundingClientRect();
        const mx = e.clientX - rect.left - rect.width / 2;
        const my = e.clientY - rect.top - rect.height / 2;
        lbTranslateX -= mx * (newScale / lbScale - 1);
        lbTranslateY -= my * (newScale / lbScale - 1);
        lbScale = newScale;
        lbApplyTransform();
      }, { passive: false });

      // 灯箱拖拽
      lbImg.addEventListener('mousedown', function (e) {
        lbDragging = true; lbLastX = e.clientX; lbLastY = e.clientY;
        lbImg.classList.add('grabbing');
      });
      window.addEventListener('mousemove', function (e) {
        if (!lbDragging) return;
        lbTranslateX += e.clientX - lbLastX;
        lbTranslateY += e.clientY - lbLastY;
        lbLastX = e.clientX; lbLastY = e.clientY;
        lbApplyTransform();
      });
      window.addEventListener('mouseup', function () {
        lbDragging = false;
        lbImg.classList.remove('grabbing');
      });

      // 灯箱双击关闭
      lbImg.addEventListener('dblclick', closeLightbox);

      // 快捷键帮助：点击背景关闭
      const scOverlay = document.getElementById('shortcutOverlay');
      scOverlay.addEventListener('click', function(e) {
        if (e.target === scOverlay) toggleShortcutHelp();
      });
    });

    // ===== 图片标注（marker.js 3）：矢量数据持久化 =====
    var imgAnnotations = {}; // key: 图片 src，value: markerArea.getState() 的矢量 JSON
    // 统一 key：图片 src 可能来自 img.src（绝对 file:// URL）或 getImgPath 拼出的相对路径。
    // 灯箱用绝对路径存取、解析图加载用相对路径查询，必须归一化成同一个 key 才能对上。
    function normalizeAnnotSrc(imgSrc) {
      try { return new URL(imgSrc, window.location.href).href; } catch (e) { return imgSrc; }
    }
    function annotKey(imgSrc) { return userStoragePrefix() + 'annot_' + normalizeAnnotSrc(imgSrc); }
    function annotStoragePrefix() { return userStoragePrefix() + 'annot_'; }
    function loadAnnotations() {
      const prefix = annotStoragePrefix();
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(prefix) === 0) {
            try { imgAnnotations[normalizeAnnotSrc(k.substring(prefix.length))] = JSON.parse(localStorage.getItem(k)); } catch (e) {}
          }
        }
      } catch (e) {}
    }
    function saveAnnotation(imgSrc, state) {
      imgAnnotations[normalizeAnnotSrc(imgSrc)] = state;
      try { localStorage.setItem(annotKey(imgSrc), JSON.stringify(state)); } catch (e) {}
      annotIdxCacheChapter = null; // 标注增删后失效缓存（annotIdxHas 会按需重建）
    }
    function getAnnotation(imgSrc) { return imgAnnotations[normalizeAnnotSrc(imgSrc)] || null; }
    function clearAnnotation(imgSrc) {
      const key = normalizeAnnotSrc(imgSrc);
      delete imgAnnotations[key];
      try { localStorage.removeItem(annotStoragePrefix() + key); } catch (e) {}
      annotIdxCacheChapter = null; // 标注增删后失效缓存（annotIdxHas 会按需重建）
    }
    function hasAnnotation(imgSrc) { return !!getAnnotation(imgSrc); }
    loadAnnotations();

    // ===== 灯箱标注编辑（marker.js 3 + 自建 Snipaste 风格工具栏） =====
    var lbCurrentSrc = null;     // 灯箱当前打开的图片 src
    var lbMarkerArea = null;     // 当前 MarkerArea 实例
    var lbAnnotMode = false;     // 是否处于标注模式
    var lbAnnotColor = '#ff0000'; // 当前标注颜色
    var lbAnnotWidth = 4;        // 当前标注粗细
    var lbLastAnnotTool = 'FrameMarker';   // 最近一次绘图工具（Tab/右键/横向滚轮用）
    var lbCurrentAnnotTool = 'FrameMarker'; // 当前激活工具
    var lbCurrentAnnotEditor = null;       // 当前未注册的绘图编辑器（Shift 锁定时覆写坐标）
    var lbAnnotShiftWasOn = false;         // 拖动期间是否按住 Shift（释放时再吸一次）

    // 工具按钮 → marker typeName（按工具栏从左到右顺序，横向滚轮/Tab 循环用）
    var ANNOT_TOOLS = ['FrameMarker', 'LineMarker', 'HighlighterMarker', 'FreehandMarker'];

    // 每个标注工具各自的默认颜色/粗细（Snipaste：不同标注形状分别记忆颜色）。
    // 切到某工具时载入其记忆值；用户调整后按工具分别保存，不再互相串扰。
    var ANNOT_TOOL_STYLES = {
      LineMarker:        { color: '#ff0000', width: 4 },  // 直线：红 4
      FrameMarker:       { color: '#ff0000', width: 4 },  // 矩形：红 4
      HighlighterMarker: { color: '#ffff00', width: 20 }, // 高亮：亮黄 20
      FreehandMarker:    { color: '#ff0000', width: 3 }   // 画笔：红 3
    };

    // 预设色板（Microsoft Office 标准 20 色，Snipaste 等标注工具调色板底层即此套 RGB）
    var ANNOT_COLORS = [
      '#000000', '#7f7f7f', // 黑 / 灰
      '#880015', '#ed1c24', // 深红 / 红
      '#ff7f27', '#fff200', // 橙 / 黄
      '#22b14c', '#1e90ff', // 绿 / 亮蓝
      '#3f48cc', '#a349a4', // 蓝 / 紫
      '#ffffff', '#c3c3c3', // 白 / 浅灰
      '#b97a57', '#ffaec9', // 棕 / 粉
      '#ffc90e', '#efe4b0', // 明黄 / 米黄
      '#b5e61d', '#99d9ea', // 黄绿 / 浅青
      '#7092be', '#c8bfe7'  // 蓝灰 / 浅紫
    ];

    function openLightbox(src) {
      closeAnnotator();
      const overlay = document.getElementById('lightbox');
      const img = document.getElementById('lightboxImg');
      lbCurrentSrc = src;
      img.src = src;
      lbScale = 1; lbTranslateX = 0; lbTranslateY = 0;
      img.style.transform = '';
      overlay.classList.add('show');
      document.body.style.overflow = 'hidden';
      updateAnnotateBtn();
      openAnnotator(); // 点击图片默认即进入标注模式
    }

    function showLightboxAnnotationOverlay() {
      const lbOverlay = document.getElementById('lightboxAnnotOverlay');
      if (!lbOverlay || typeof markerjs3 === 'undefined') return;
      lbOverlay.innerHTML = '';
      const hasA = hasAnnotation(lbCurrentSrc);
      if (!lbCurrentSrc || !hasA) { lbOverlay.style.display = 'none'; return; }
      const img = document.getElementById('lightboxImg');
      lbOverlay.style.display = '';
      const apply = function () {
        const mview = new markerjs3.MarkerView();
        lbOverlay.appendChild(mview);
        mview.targetImage = img;
        mview.show(getAnnotation(lbCurrentSrc));
      };
      if (img.complete && img.naturalWidth > 0) apply();
      else { img.onload = function() { apply(); }; }
    }

    function updateAnnotateBtn() {
      const btn = document.getElementById('lightboxAnnotate');
      if (!btn) return;
      if (!lbCurrentSrc) { btn.style.display = 'none'; return; }
      btn.style.display = '';
      var hasAny = hasAnnotation(lbCurrentSrc);
      btn.textContent = hasAny ? '标注（已有）' : '标注';
      btn.classList.toggle('has-annot', hasAny);
    }

    // 应用当前颜色/粗细到编辑器（新建 marker 时生效）
    function applyAnnotStyle() {
      if (!lbMarkerArea) return;
      const editor = lbMarkerArea.currentMarkerEditor;
      if (!editor) return;
      try {
        if (lbAnnotColor) editor.strokeColor = lbAnnotColor;
        if (lbAnnotWidth) editor.strokeWidth = lbAnnotWidth;
      } catch (e) {}
    }

    // 高亮当前工具按钮
    function highlightAnnotTool(tool) {
      document.querySelectorAll('#annotToolbar .at-tool').forEach(function (b) {
        b.classList.toggle('active', b.dataset.tool === tool);
      });
    }

    // 载入某工具的已记忆/默认颜色粗细，并同步到 UI
    function loadAnnotToolStyle(tool) {
      const s = ANNOT_TOOL_STYLES[tool];
      if (!s) return;
      lbAnnotColor = s.color;
      lbAnnotWidth = s.width;
      const w = document.getElementById('annotWidth');
      if (w) w.value = lbAnnotWidth;
      updateAnnotWidthUI();
      updateAnnotColorUI();
    }

    // 切换标注工具（select → 选择模式；否则 createMarker）
    // 每次切工具载入该工具记忆的颜色/粗细（Snipaste：按形状记忆颜色），
    // 因此高亮不再被重置回默认，画笔也不会继承高亮的 20 粗细。
    function selectAnnotTool(toolName) {
      if (!lbMarkerArea) return;
      lbCurrentAnnotTool = toolName;
      lbLastAnnotTool = toolName;
      lbCurrentAnnotEditor = null;
      if (toolName !== 'select') loadAnnotToolStyle(toolName); // 载入该工具记忆值
      let editor = null;
      try {
        if (toolName === 'select') {
          lbMarkerArea.switchToSelectMode();
        } else {
          editor = lbMarkerArea.createMarker(toolName);
        }
      } catch (e) {}
      // 工具就绪后应用颜色/粗细（createMarker 返回当前编辑器）
      if (editor) {
        try {
          if (lbAnnotColor) editor.strokeColor = lbAnnotColor;
          if (lbAnnotWidth) editor.strokeWidth = lbAnnotWidth;
        } catch (e) {}
        lbCurrentAnnotEditor = editor; // 供 Shift 锁定使用
      }
      highlightAnnotTool(toolName);
    }

    function closeAnnotator(doSave) {
      // doSave=true（Esc / 工具栏「退出」/ 灯箱 X）：若有标注内容则先保存再退出，避免静默丢弃。
      // doSave 缺省/undefined（openAnnotator 清理残留、openLightbox 切换图片）：纯清理不保存。
      if (doSave && lbMarkerArea && annotHasContent()) {
        try { saveAnnotationFromArea(); } catch (e) {}
      }
      // 销毁 MarkerArea，退出标注模式，回到灯箱查看
      if (lbMarkerArea) {
        try { lbMarkerArea.remove(); } catch (e) {}
        lbMarkerArea = null;
      }
      lbAnnotMode = false;
      const img = document.getElementById('lightboxImg');
      const overlay = document.getElementById('lightbox');
      if (img) img.style.display = '';
      const hint = overlay && overlay.querySelector('.lightbox-hint');
      if (hint) { hint.style.display = ''; hint.textContent = '滚轮缩放 / 拖拽移动 / 双击或点击背景关闭'; }
      const tb = document.getElementById('annotToolbar');
      if (tb) tb.style.display = 'none';
      // 关闭预设色板
      const pal = document.getElementById('annotPalette');
      if (pal) pal.style.display = 'none';
      updateAnnotateBtn();
      // 回到查看：刷新灯箱标注叠加
      if (lbCurrentSrc) showLightboxAnnotationOverlay();
    }

    function openAnnotator() {
      if (typeof markerjs3 === 'undefined') { alert('标注组件未加载'); return; }
      if (!lbCurrentSrc) return;
      closeAnnotator(); // 清掉残留
      const img = document.getElementById('lightboxImg');
      const overlay = document.getElementById('lightbox');
      // 隐藏原图、标注叠加与提示，注入 MarkerArea
      img.style.display = 'none';
      const lbOverlay = document.getElementById('lightboxAnnotOverlay');
      if (lbOverlay) { lbOverlay.style.display = 'none'; lbOverlay.innerHTML = ''; }
      const hint = overlay.querySelector('.lightbox-hint');
      if (hint) hint.style.display = 'none';
      let ma;
      try {
        ma = new markerjs3.MarkerArea();
      } catch (e) {
        ma = null;
      }
      if (!ma) {
        img.style.display = '';
        if (hint) hint.style.display = '';
        return;
      }
      lbMarkerArea = ma;
      ma.targetImage = img; // 复用灯箱中原图引用
      // 已有标注则恢复
      const state = getAnnotation(lbCurrentSrc);
      if (state) {
        try { ma.restoreState(state); } catch (e) {}
      }
      overlay.appendChild(ma);
      // 滚轮缩放/右键粗细/横向切工具（capture 拦截，避免冒泡到 overlay 缩放监听）
      ma.addEventListener('wheel', onAnnotWheel, { passive: false, capture: true });
      // Shift 锁定：marker.js 的 window pointermove/up 在 appendChild 时已注册且永不移除，
      // remove+add 让本监听排在 marker.js 之后执行，从而能在其更新 x2/y2 后覆写为水平/竖直
      window.removeEventListener('pointermove', onAnnotPointerMove);
      window.addEventListener('pointermove', onAnnotPointerMove);
      window.removeEventListener('pointerup', onAnnotPointerUp);
      window.addEventListener('pointerup', onAnnotPointerUp);
      // 显示工具栏，默认选择矩形（进入即用 FrameMarker）
      const tb = document.getElementById('annotToolbar');
      if (tb) {
        tb.style.display = '';
        document.getElementById('annotWidth').value = lbAnnotWidth;
        updateAnnotWidthUI();
      }
      buildAnnotPalette(); // 重建预设色板（含高亮当前色）
      lbAnnotMode = true;
      selectAnnotTool('FrameMarker'); // 进入即用矩形（内部已初始化 lbCurrentAnnotTool/lbLastAnnotTool）
      const annotBtn = document.getElementById('lightboxAnnotate');
      if (annotBtn) {
        annotBtn.textContent = '退出标注';
        annotBtn.classList.remove('has-annot');
      }
    }

    // 工具栏事件绑定（DOMContentLoaded 后调用）
    function bindAnnotToolbar() {
      const tb = document.getElementById('annotToolbar');
      if (!tb) return;
      tb.addEventListener('click', function (e) {
        const btn = e.target.closest('.at-btn, .at-width-step');
        if (!btn) return;
        const action = btn.dataset.action;
        const tool = btn.dataset.tool;
        if (action === 'undo')        { doUndo(); return; }
        if (action === 'redo')        { doRedo(); return; }
        if (action === 'save')        { saveAnnotationFromArea(); return; }
        if (action === 'cancel')      { closeAnnotator(true); return; }
        if (action === 'width-minus') { adjustAnnotWidth(-1); return; }
        if (action === 'width-plus')  { adjustAnnotWidth(1); return; }
        if (tool && ANNOT_TOOLS.indexOf(tool) >= 0) { selectAnnotTool(tool); }
      });

      // 粗细滑块实时应用（同步到当前工具的记忆值）
      document.getElementById('annotWidth').addEventListener('input', function (e) {
        lbAnnotWidth = parseInt(e.target.value, 10) || 1;
        const s = ANNOT_TOOL_STYLES[lbCurrentAnnotTool];
        if (s) s.width = lbAnnotWidth;
        updateAnnotWidthUI();
        if (lbMarkerArea) applyAnnotStyle();
      });

      // 颜色按钮：开关预设色板
      const colorBtn = document.getElementById('annotColorSwatch');
      if (colorBtn) colorBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleAnnotPalette();
      });

      // 色板：预设色点击
      const pal = document.getElementById('annotPalette');
      if (pal) pal.addEventListener('click', function (e) {
        const s = e.target.closest('.at-swatch');
        if (s) { setAnnotColor(s.dataset.color); toggleAnnotPalette(false); return; }
      });

      // 色板：自定义色
      const custom = document.getElementById('annotColorCustom');
      if (custom) custom.addEventListener('input', function (e) { setAnnotColor(e.target.value); });

      // 点击工具栏外部关闭色板
      document.addEventListener('click', function (e) {
        if (!pal || pal.style.display === 'none') return;
        if (!e.target.closest('#annotPalette') && !e.target.closest('#annotColorSwatch')) {
          pal.style.display = 'none';
        }
      });

      // 右键结束当前标注编辑（画折线/多边形时）
      document.getElementById('lightbox').addEventListener('contextmenu', onAnnotContextMenu, true);
    }


    function refreshPageOverlays() {
      renderQuestionAnnotations();
      // 解析图标注由 setSolutionImages 在加载时处理；此处重新渲染当前解析图
      const container = document.getElementById('solutionImgs');
      if (container) {
        const base = getImgPath(current);
        setSolutionImages(base); // 重新探测，触发 hasAnnotation 叠加
      }
    }

    function closeLightbox() {
      // 关灯箱若有未保存标注内容则先保存（不静默丢弃用户画的内容）
      closeAnnotator(true);
      const overlay = document.getElementById('lightbox');
      overlay.classList.remove('show');
      document.body.style.overflow = '';
      lbCurrentSrc = null;
    }

    // 标注按钮事件（在 DOMContentLoaded 中绑定）
    document.addEventListener('DOMContentLoaded', function () {
      const annotBtn = document.getElementById('lightboxAnnotate');
      if (annotBtn) {
        annotBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (lbAnnotMode) { saveAnnotationFromArea(); }
          else openAnnotator();
        });
      }
      // 灯箱内标注叠加容器（注入 HTML 之后在下方补建）
      const overlay = document.getElementById('lightbox');
      if (overlay && !document.getElementById('lightboxAnnotOverlay')) {
        const lbOverlay = document.createElement('div');
        lbOverlay.className = 'lightbox-annot-overlay';
        lbOverlay.id = 'lightboxAnnotOverlay';
        lbOverlay.style.display = 'none';
        overlay.appendChild(lbOverlay);
      }
      bindAnnotToolbar(); // 自建工具栏事件
      // Shift 锁定监听在 openAnnotator 中「remove+add」以排在 marker.js 之后执行
    });

    // ===== 标注模式键盘交互（Snipaste 式） =====
    function handleAnnotKeydown(e) {
      const key = e.key.toLowerCase();

      // Alt：退出标注（进入/退出标注的快捷键），保存并回到灯箱查看
      if (e.key === 'Alt') {
        e.preventDefault();
        saveAnnotationFromArea();
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        switch (key) {
          case 'z': e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); break;
          case 'y': e.preventDefault(); doRedo(); break;
          case 's': e.preventDefault(); saveAnnotationFromArea(); break;
        }
        return; // 其它 Ctrl 组合放行（如 Ctrl+C 复制）
      }
      if (e.altKey) return;

      switch (key) {
        case ' ':        e.preventDefault(); toggleAnnotToolbar(); return; // 空格：显隐工具栏
        case 'tab':      e.preventDefault(); cycleAnnotTool(); return;     // Tab：在直线/矩形/高亮/画笔间切换
        case 'escape':   e.preventDefault(); closeAnnotator(true); return;     // Esc：保存并退出标注
        case 'delete':
        case 'backspace': e.preventDefault(); deleteAnnotSelection(); return;
      }

      // 工具快捷键：直线/矩形/高亮/画笔
      const map = { l: 'LineMarker', r: 'FrameMarker', h: 'HighlighterMarker', b: 'FreehandMarker' };
      if (map[key]) {
        e.preventDefault();
        selectAnnotTool(map[key]); // 切工具即载入该工具记忆的颜色/粗细
      }
    }

    // Tab 在工具栏工具顺序中循环（矩形 → 直线 → 高亮 → 画笔，与 ANNOT_TOOLS 一致）
    function cycleAnnotTool() {
      let i = ANNOT_TOOLS.indexOf(lbCurrentAnnotTool);
      if (i < 0) i = 0;
      selectAnnotTool(ANNOT_TOOLS[(i + 1) % ANNOT_TOOLS.length]);
    }

    // 空格显隐工具栏（Snipaste：空格显示/隐藏标注工具条）
    function toggleAnnotToolbar() {
      const tb = document.getElementById('annotToolbar');
      if (!tb) return;
      const hide = tb.style.display !== 'none';
      tb.style.display = hide ? 'none' : '';
      const hint = document.querySelector('#lightbox .lightbox-hint');
      if (hint) {
        if (hide) {
          hint.textContent = '工具栏已隐藏，按空格重新显示';
          hint.style.display = '';
        } else {
          hint.textContent = '滚轮缩放 / 拖拽移动 / 双击或点击背景关闭 · 空格隐藏工具栏';
          hint.style.display = '';
        }
      }
    }

    // 右键结束当前标注编辑（连续绘制同一工具）
    function onAnnotContextMenu(e) {
      if (!lbAnnotMode) return;
      if (e.target && e.target.closest && e.target.closest('#annotToolbar')) return; // 工具栏上右键不拦截
      e.preventDefault();
      finishCurrentAnnot();
    }

    function finishCurrentAnnot() {
      if (!lbMarkerArea) return;
      try {
        lbMarkerArea.switchToSelectMode(); // 内部 deselect → 收尾当前编辑
        const t = lbLastAnnotTool;
        if (t && t !== 'select') {
          // 重新进入同工具，便于连续绘制
          selectAnnotTool(t);
        }
      } catch (e) {}
    }

    // Shift 锁定直线为水平或竖直（Snipaste：按住 Shift 画直线）
    // marker.js 的 onPointerMove/onPointerUp 绑定在 window 上且先于本监听器注册，
    // 会先按局部坐标更新 marker.x2/y2；此处只做「吸到水平/竖直」的覆写。
    function snapAnnotToAxis() {
      if (!lbAnnotMode) return false;
      const tool = lbCurrentAnnotTool;
      if (tool !== 'LineMarker') return false;
      const ed = lbCurrentAnnotEditor;
      if (!ed || (ed.state !== 'creating' && ed.state !== 'select')) return false;
      const marker = ed.marker;
      if (!marker || typeof marker.x1 !== 'number' || typeof marker.y1 !== 'number') return false;
      const x1 = marker.x1, y1 = marker.y1;
      const dx = marker.x2 - x1, dy = marker.y2 - y1;
      try {
        if (Math.abs(dx) >= Math.abs(dy)) marker.y2 = y1; // 水平锁定
        else marker.x2 = x1;                              // 竖直锁定
        marker.adjustVisual();
        if (ed.adjustControlBox) ed.adjustControlBox();
      } catch (err) {}
      return true;
    }
    function onAnnotPointerMove(e) {
      if (e.shiftKey) {
        lbAnnotShiftWasOn = true;
        snapAnnotToAxis();
      } else {
        lbAnnotShiftWasOn = false;
      }
    }
    // 释放时 marker.js 的 resize 会用末帧坐标覆盖，需再吸一次（需记录 Shift 状态）
    function onAnnotPointerUp(e) {
      if (lbAnnotShiftWasOn) {
        snapAnnotToAxis();
        lbAnnotShiftWasOn = false;
      }
    }

    // 滚轮交互（capture 拦截，阻止冒泡到 overlay 缩放）：
    //   - 普通滚轮（deltaY）→ 缩放（光标处）
    //   - 右键按住 + 滚轮 → 调节画笔粗细
    //   - 横向滚轮（deltaX）→ 切换工具
    function onAnnotWheel(e) {
      if (!lbAnnotMode) return;
      e.preventDefault();
      e.stopPropagation();

      // 右键按住：调节粗细（Snipaste：右键+滚轮）
      if (e.buttons === 2 || e.button === 2) {
        const delta = (e.deltaY < 0) ? 1 : -1;
        adjustAnnotWidth(delta);
        return;
      }

      // 横向滚轮：切换工具（|deltaX| 明显大于 |deltaY| 时判定为横向）
      const dx = e.deltaX || 0, dy = e.deltaY || 0;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 1) {
        cycleAnnotToolByDelta(dx > 0 ? 1 : -1);
        return;
      }

      // 普通滚轮：缩放（光标处）
      zoomAnnotAt(e.clientX, e.clientY, dy < 0 ? 1.15 : 0.87);
    }

    // 在光标处缩放（保持光标下的图片坐标不漂移）
    function zoomAnnotAt(cx, cy, factor) {
      const ma = lbMarkerArea;
      if (!ma) return;
      const cc = ma.shadowRoot && ma.shadowRoot.querySelector('.canvas-container');
      if (!cc) return;
      const cr = cc.getBoundingClientRect();
      const Cx = cr.left + cr.width / 2, Cy = cr.top + cr.height / 2;
      const oldZoom = ma._zoomLevel || 1;
      const newZoom = Math.min(Math.max(oldZoom * factor, 0.5), 5);
      if (newZoom === oldZoom) return;
      const ddx = (cx - Cx - (ma._panX || 0)) / oldZoom;
      const ddy = (cy - Cy - (ma._panY || 0)) / oldZoom;
      ma._zoomLevel = newZoom;
      ma._panX = (ma._panX || 0) + (oldZoom - newZoom) * ddx;
      ma._panY = (ma._panY || 0) + (oldZoom - newZoom) * ddy;
      ma.applyTransform();
      try { ma.adjustEditorsZoom(); } catch (e) {}
    }

    // 横向滚轮切换工具（在工具栏工具顺序中循环）
    function cycleAnnotToolByDelta(dir) {
      let i = ANNOT_TOOLS.indexOf(lbCurrentAnnotTool);
      if (i < 0) i = ANNOT_TOOLS.indexOf(lbLastAnnotTool);
      if (i < 0) i = 0;
      selectAnnotTool(ANNOT_TOOLS[(i + dir + ANNOT_TOOLS.length) % ANNOT_TOOLS.length]);
    }

    function adjustAnnotWidth(d) {
      lbAnnotWidth = Math.max(1, Math.min(30, (lbAnnotWidth || 1) + d));
      const s = ANNOT_TOOL_STYLES[lbCurrentAnnotTool];
      if (s) s.width = lbAnnotWidth; // 同步到当前工具的记忆值
      const w = document.getElementById('annotWidth');
      if (w) w.value = lbAnnotWidth;
      updateAnnotWidthUI();
      if (lbMarkerArea) applyAnnotStyle();
    }

    // 撤销 / 重做 / 删除
    function doUndo() {
      if (lbMarkerArea) { try { lbMarkerArea.undo(); } catch (err) {} }
    }
    function doRedo() {
      if (lbMarkerArea) { try { lbMarkerArea.redo(); } catch (err) {} }
    }
    function deleteAnnotSelection() {
      if (lbMarkerArea) { try { lbMarkerArea.deleteSelectedMarkers(); } catch (err) {} }
    }

    // ===== 颜色 / 粗细 UI =====
    function buildAnnotPalette() {
      const wrap = document.getElementById('annotPaletteSwatches');
      if (!wrap) return;
      wrap.innerHTML = '';
      ANNOT_COLORS.forEach(function (c) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'at-swatch';
        b.dataset.color = c;
        b.style.background = c;
        b.title = c;
        wrap.appendChild(b);
      });
      updateAnnotColorUI();
    }
    function toggleAnnotPalette(show) {
      const p = document.getElementById('annotPalette');
      if (!p) return;
      const willShow = (typeof show === 'boolean') ? show : (p.style.display === 'none');
      p.style.display = willShow ? '' : 'none';
      if (willShow) updateAnnotColorUI();
    }
    function setAnnotColor(hex) {
      lbAnnotColor = hex;
      const s = ANNOT_TOOL_STYLES[lbCurrentAnnotTool];
      if (s) s.color = hex; // 同步到当前工具的记忆值
      updateAnnotColorUI();
      if (lbMarkerArea) applyAnnotStyle();
    }
    function updateAnnotColorUI() {
      const dot = document.getElementById('annotColorDot');
      if (dot) dot.style.background = lbAnnotColor;
      document.querySelectorAll('#annotPalette .at-swatch').forEach(function (s) {
        s.classList.toggle('active', String(s.dataset.color || '').toLowerCase() === String(lbAnnotColor).toLowerCase());
      });
    }
    function updateAnnotWidthUI() {
      const v = document.getElementById('annotWidthVal');
      if (v) v.textContent = lbAnnotWidth;
    }

    // 标注区当前是否有有效内容（用于背景点击时判断「直接关灯箱」还是「先保存再退出标注」）。
    // 需先 switchToSelectMode 收尾未完成图形，再按 saveAnnotationFromArea 相同的规则过滤 0 尺寸图形。
    function annotHasContent() {
      const ma = lbMarkerArea;
      if (!ma) return false;
      try { ma.switchToSelectMode(); } catch (e) {}
      try {
        const st = ma.getState();
        if (st && Array.isArray(st.markers)) {
          return st.markers.some(function (m) {
            if (!m) return false;
            const f = m.frame;
            if (f && f.width === 0 && f.height === 0) return false;
            return true;
          });
        }
      } catch (e) {}
      return false;
    }

    // 从当前 MarkerArea 读取并保存（点「保存」按钮时）
    function saveAnnotationFromArea() {
      if (!lbCurrentSrc) return;
      if (lbMarkerArea) {
        try { lbMarkerArea.switchToSelectMode(); } catch (e) {} // 收尾：finalize 未完成的图形
        let st;
        try { st = lbMarkerArea.getState(); } catch (e) {}
        if (st && Array.isArray(st.markers)) {
          // 过滤空图形（0 尺寸图形）
          st.markers = st.markers.filter(function (m) {
            if (!m) return false;
            var f = m.frame;
            if (f && f.width === 0 && f.height === 0) return false;
            return true;
          });
        }
        // 无有效标注则清理，避免残留空状态
        if (st && st.markers && st.markers.length === 0) {
          clearAnnotation(lbCurrentSrc);
        } else if (st) {
          saveAnnotation(lbCurrentSrc, st);
        }
      }
      closeAnnotator();
      updateAnnotateBtn();
      refreshPageOverlays();
      renderNav(); // 右侧导航角标同步（标注新增/清除）
    }

    // ===== 事件绑定 =====
    document.getElementById('btnToggle').onclick = toggleSolution;
    document.getElementById('btnSolDefault').onclick = toggleDefaultSolution;
    document.getElementById('btnDashboard').onclick = toggleDashboard;
    document.getElementById('btnWrongBook').onclick = toggleWrongBook;
    document.getElementById('btnShortcutHelp').onclick = toggleShortcutHelp;
    ['Proficient', 'Familiar', 'Vague', 'Rusty', 'Wrong'].forEach(s => {
      document.getElementById('btn' + s).onclick = function () { setStatus(s.toLowerCase()); };
    });
    document.getElementById('btnQBad').onclick = toggleQBad;
    document.getElementById('btnSBad').onclick = toggleSBad;

    // 笔记按钮事件
    document.getElementById('btnNoteEdit').onclick = enterEditMode;
    document.getElementById('btnNoteSave').onclick = saveNote;
    document.getElementById('btnNoteCancel').onclick = cancelNoteEdit;
    document.getElementById('btnNoteDelete').onclick = deleteNote;

    // 筛选按钮事件
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        applyFilter(this.dataset.filter);
      });
    });

    // 导出按钮事件
    document.getElementById('btnExportVague').onclick = function () { exportQuestions('vague'); };
    document.getElementById('btnExportWrong').onclick = function () { exportQuestions('wrong'); };

    // 侧边栏 SM-2 面板按钮事件
    const sm2SidebarBtn = document.getElementById('btnSm2PanelSidebar');
    if (sm2SidebarBtn) {
      sm2SidebarBtn.onclick = toggleSm2Panel;
    }

    // 移动端汉堡菜单与抽屉侧边栏
    const btnMobileMenu = document.getElementById('btnMobileMenu');
    const btnSidebarClose = document.getElementById('btnSidebarClose');
    const sidebarBackdrop = document.getElementById('sidebarBackdrop');
    function toggleMobileSidebar(open) {
      const isOpen = open !== undefined ? open : !document.body.classList.contains('sidebar-open');
      document.body.classList.toggle('sidebar-open', isOpen);
    }
    if (btnMobileMenu) btnMobileMenu.onclick = function () { toggleMobileSidebar(true); };
    if (btnSidebarClose) btnSidebarClose.onclick = function () { toggleMobileSidebar(false); };
    if (sidebarBackdrop) sidebarBackdrop.onclick = function () { toggleMobileSidebar(false); };

    // 移动端底部快捷操作栏
    const mBtnPrev = document.getElementById('mBtnPrev');
    const mBtnNext = document.getElementById('mBtnNext');
    const mBtnToggle = document.getElementById('mBtnToggle');
    const mBtnWrong = document.getElementById('mBtnWrong');
    const mBtnVague = document.getElementById('mBtnVague');
    const mBtnProficient = document.getElementById('mBtnProficient');
    if (mBtnPrev) mBtnPrev.onclick = navPrev;
    if (mBtnNext) mBtnNext.onclick = navNext;
    if (mBtnToggle) mBtnToggle.onclick = toggleSolution;
    if (mBtnWrong) mBtnWrong.onclick = function () { setStatus('wrong'); };
    if (mBtnVague) mBtnVague.onclick = function () { setStatus('vague'); };
    if (mBtnProficient) mBtnProficient.onclick = function () { setStatus('proficient'); };

    // Dashboard Hero 与侧边卡片快捷入口
    const btnHeroContinue = document.getElementById('btnHeroContinue');
    const btnHeroReview = document.getElementById('btnHeroReview');
    const btnWidgetReview = document.getElementById('btnWidgetReview');
    const btnWidgetWrong = document.getElementById('btnWidgetWrong');
    if (btnHeroContinue) btnHeroContinue.onclick = function () { if (dashboardOpen) toggleDashboard(); };
    if (btnHeroReview) btnHeroReview.onclick = function () { if (dashboardOpen) toggleDashboard(); toggleSm2Panel(); };
    if (btnWidgetReview) btnWidgetReview.onclick = function () { if (dashboardOpen) toggleDashboard(); toggleSm2Panel(); };
    if (btnWidgetWrong) btnWidgetWrong.onclick = function () { if (dashboardOpen) toggleDashboard(); toggleWrongBook(); };

    // ===== 错题导出 =====
    function exportQuestions(statusFilter) {
      const ch = getChapter();
      const items = [];
      for (let i = 0; i < ch.total; i++) {
        if (statuses[i] === statusFilter) {
          items.push({
            label: ch.labels[i],
            contentType: 'image',
            qImg: getQuestionImagePath(i, curSubject),
          });
        }
      }
      if (items.length === 0) {
        alert(statusFilter === 'vague' ? '当前章节没有标记为"模糊"的题目' : '当前章节没有标记为"不会"的题目');
        return;
      }
      const statusLabel = statusFilter === 'vague' ? '模糊' : '不会';
      const statusColor = statusFilter === 'vague' ? '#FBC02D' : '#B71C1C';
      const cardsHTML = items.map((item, idx) => {
        const title = `${idx + 1}. ${item.label}`;
        let abs = item.qImg;
        try { abs = new URL(item.qImg, window.location.href).href; } catch (e) {}
        return `<div class="card"><h3>${title}</h3><img src="${abs}" alt="题目" onerror="this.style.display='none'"></div>`;
      }).join('');

      let katexCss = '';
      try { katexCss = new URL('lib/katex/katex.min.css', window.location.href).href; } catch (e) {}
      const w = window.open('', '_blank', 'width=900,height=700');
      if (!w) {
        alert('浏览器拦截了弹窗，请允许本站弹出窗口以进行导出');
        return;
      }
      w.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${ch.name} — ${statusLabel}题</title>
<link rel="stylesheet" href="${katexCss}">
<style>
body{font-family:"Microsoft YaHei",sans-serif;background:#fff;padding:20px;color:#333;line-height:1.6}
h1{font-size:20px;text-align:center;margin-bottom:4px}
.subtitle{text-align:center;color:${statusColor};font-size:14px;margin-bottom:20px}
.card{border:1px solid #ddd;border-radius:8px;padding:16px;margin-bottom:20px;page-break-inside:avoid}
.card h3{font-size:14px;color:${statusColor};margin:0 0 8px}
.card img{max-width:100%;display:block;margin:8px 0}
.latex-stem{margin-bottom:12px}
.latex-options{display:flex;flex-direction:column;gap:6px;margin:8px 0 14px}
.latex-option{display:flex;gap:8px;padding:6px 10px;border:1px solid #eee;border-radius:6px;background:#fafafa}
.latex-option-key{font-weight:bold;color:#2878e8}
.latex-answer{display:inline-block;margin:10px 0;padding:4px 8px;background:#f6ffed;border:1px solid #b7eb8f;color:#389e0d;border-radius:4px;font-weight:600}
.latex-solution-section{margin-top:10px;padding:8px 12px;background:#f8faff;border:1px solid #e0ebf7;border-radius:6px}
.latex-solution-section h4{margin:0 0 6px;font-size:13px}
@media print{body{padding:0}.card{border:none;border-bottom:1px dashed #ccc;border-radius:0;margin-bottom:12px;padding:12px 0}}
</style></head><body>
<h1>${ch.name}</h1>
<div class="subtitle">${statusLabel}题 · 共 ${items.length} 题</div>
${cardsHTML}
<script>window.onload=function(){window.print()}<\/script>
</body></html>`);
      w.document.close();
    }

    // ===== SM-2 间隔重复复习系统 =====
    let sm2 = {};          // { idx: { ef, interval, reps, nextReview, lastReview, history } }
    let reviewSession = null;  // { queue: [{chapterId, idx}], currentIdx, mode }

    // SM-2 存储键：sm2_<subjectId>_<chapterId>（含科目 ID 避免数学与专业课的 ch1 冲突，并增加用户隔离）
    function sm2Key(ch) { return userStoragePrefix() + 'sm2_' + curSubjectId + '_' + ch.id; }

    function loadSm2() {
      const ch = getChapter(); if (!ch) return;
      sm2 = {};
      const srcs = statusSources();
      srcs.forEach(function(src) {
        let obj;
        try { obj = JSON.parse(localStorage.getItem(sm2Key(src.ch)) || '{}'); } catch(e) { obj = {}; }
        var len = src.len;
        for (var i = 0; i < len; i++) {
          if (obj[i]) sm2[src.offset + i] = obj[i];
        }
      });
    }

    // ===== 一次性全量迁移：为所有已有掌握度标记但缺 SM-2 记录的题目创建复习排期 =====
    // v2：修正迁移逻辑后升级版本号，确保已误迁移过的数据被清除后重新迁移
    function migrateAllSm2() {
      var flagKey = userStoragePrefix() + 'kaoyan_sm2_migrated_v2_' + curSubjectId;
      if (localStorage.getItem(flagKey) === '1') return;
      var scoreMap = { proficient: 5, familiar: 4, vague: 3, rusty: 2, wrong: 1 };
      var migrated = 0;
      CHAPTERS.forEach(function(ch) {
        if (ch.total === 0) return;
        var sm2Obj;
        try { sm2Obj = JSON.parse(localStorage.getItem(sm2Key(ch)) || '{}'); } catch(e) { sm2Obj = {}; }
        var statusObj;
        try { statusObj = JSON.parse(localStorage.getItem(chapterStatusKey(ch)) || '{}'); } catch(e) { statusObj = {}; }
        var changed = false;
        for (var i = 0; i < ch.total; i++) {
          var s = statusObj[i];
          if (s && !sm2Obj[i]) {
            changed = true;
            var score = scoreMap[s] || 3;
            sm2Obj[i] = calcSM2(getSm2Seed(score), score);
            migrated++;
          }
        }
        if (changed) {
          localStorage.setItem(sm2Key(ch), JSON.stringify(sm2Obj));
        }
      });
      localStorage.setItem(flagKey, '1');
      console.log('SM-2 migration: ' + migrated + ' records created for subject ' + curSubjectId);
    }

    function saveSm2() {
      const srcs = statusSources();
      srcs.forEach(function(src) {
        var out = {};
        var len = src.len;
        for (var i = 0; i < len; i++) {
          if (sm2[src.offset + i]) out[i] = sm2[src.offset + i];
        }
        if (Object.keys(out).length > 0) {
          localStorage.setItem(sm2Key(src.ch), JSON.stringify(out));
        } else {
          localStorage.removeItem(sm2Key(src.ch));
        }
      });
    }

    // 读取任意章节「合并后」的 SM-2（own 段 + 1000题伴章段），键为合并索引 0..total-1
    function readMergedSm2(ch) {
      var out = {};
      statusSources(ch).forEach(function(src) {
        var obj;
        try { obj = JSON.parse(localStorage.getItem(sm2Key(src.ch)) || '{}'); } catch (e) { obj = {}; }
        for (var i = 0; i < src.len; i++) {
          if (obj[i]) out[src.offset + i] = obj[i];
        }
      });
      return out;
    }
    // 将「合并后」的 SM-2 写回 own/伴章两块存储键（纯本地写入）
    function writeMergedSm2(ch, merged) {
      statusSources(ch).forEach(function(src) {
        var out = {};
        for (var i = 0; i < src.len; i++) {
          if (merged[src.offset + i]) out[i] = merged[src.offset + i];
        }
        if (Object.keys(out).length > 0) {
          localStorage.setItem(sm2Key(src.ch), JSON.stringify(out));
        } else {
          localStorage.removeItem(sm2Key(src.ch));
        }
      });
    }

    // ===== 重置所有 SM-2 复习进度（清除 bug 遗留数据后重新迁移） =====
    function resetAllSm2() {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && (k.indexOf('sm2_') === 0 || k.indexOf('_sm2_') !== -1 || k.indexOf('kaoyan_sm2_migrated_') !== -1)) {
          keys.push(k);
        }
      }
      keys.forEach(function(k) { localStorage.removeItem(k); });
      sm2 = {};
      if (sm2PanelOpen) renderSm2Panel();
      console.log('SM-2 进度已重置：' + keys.length + ' 条记录已清除。刷新页面将自动迁移已有掌握度标记。');
      alert('SM-2 复习进度已重置（' + keys.length + ' 条）。\n\n建议刷新页面以重新触发自动迁移。');
      return keys.length;
    }

    function calcSM2(record, score) {
      if (!record) record = { ef: 2.5, interval: 1, reps: 0, nextReview: 0, lastReview: 0, history: [] };
      var now = Date.now();
      var ef = record.ef, interval = record.interval, reps = record.reps;
      var deltaMap = { 5: 0.10, 4: 0.00, 3: -0.14, 2: -0.22, 1: -0.30 };
      var delta = deltaMap[score] || 0;
      if (score >= 3) {
        if (reps === 0) interval = 1;
        else if (reps === 1) interval = 6;
        else interval = Math.round(interval * ef);
        reps++;
      } else {
        interval = 1; reps = 0;
      }
      ef = Math.max(1.3, ef + delta);
      var nextReview = now + interval * 86400000;
      record.history = record.history || [];
      record.history.push({ date: now, score: score, ef: ef, interval: interval });
      return { ef: ef, interval: interval, reps: reps, nextReview: nextReview, lastReview: now, history: record.history };
    }

    function checkMastered(record) {
      if (!record || !record.history || record.history.length < 3) return false;
      var h = record.history;
      return h.slice(-3).every(function(e) { return e.score >= 4; }) && record.interval > 90;
    }

    // 根据掌握度等级返回恰当的初始 SM-2 状态（模拟已有几次复习）
    function getSm2Seed(score) {
      if (score === 5)      return { ef: 2.5, interval: 30, reps: 3, history: [] };
      else if (score === 4) return { ef: 2.5, interval: 7,  reps: 2, history: [] };
      else if (score === 3) return { ef: 2.5, interval: 1,  reps: 1, history: [] };
      else                  return { ef: 2.5, interval: 1,  reps: 0, history: [] };
    }

    function getSm2Label(rec) {
      if (!rec || !rec.nextReview) return '';
      var now = Date.now();
      if (checkMastered(rec) || rec.nextReview > now + 90 * 86400000) return 'mastered';
      if (rec.nextReview < new Date(new Date().setHours(0,0,0,0)).getTime()) return 'overdue';
      if (rec.nextReview <= now) return 'due';
      return 'queued';
    }

    // ---- SM-2 信息行 ----
    function renderSm2InfoBar() {
      var bar = document.getElementById('sm2InfoBar');
      if (!bar) return;
      var rec = sm2[current];
      if (!rec || !rec.nextReview) { bar.style.display = 'none'; return; }
      bar.style.display = '';
      var dueDate = new Date(rec.nextReview);
      var dd = dueDate.getFullYear() + '-' + String(dueDate.getMonth()+1).padStart(2,'0') + '-' + String(dueDate.getDate()).padStart(2,'0');
      var label = getSm2Label(rec);
      var tag = '';
      if (label === 'due') tag = '<span class="sm2-due-tag">今日到期</span>';
      else if (label === 'overdue') tag = '<span class="sm2-overdue-tag">已逾期</span>';
      else if (label === 'mastered') tag = '<span style="color:#F5A623;font-weight:600">⭐ 已掌握</span>';
      var efDisplay = (typeof rec.ef === 'number') ? rec.ef.toFixed(2) : String(rec.ef || '2.50');
      bar.innerHTML = '<span>EF: ' + efDisplay + '</span>' +
        '<span>间隔: ' + rec.interval + '天</span>' +
        '<span>复习次数: ' + rec.reps + '</span>' +
        (rec.lastReview ? '<span>上次: ' + new Date(rec.lastReview).toLocaleDateString('zh-CN') + '</span>' : '') +
        '<span>下次: ' + dd + '</span>' + tag;
    }

    // 模块归一：'基础篇-线代' → '线代'（1000题章节 subj 带篇前缀）
    function canonicalSubj(subj) { return String(subj || '').replace(/^(基础篇|强化篇)[-—]/, ''); }
    // 复习用「浏览章」：排除 1000题 数据源章（1000题内容已并入 30讲/36讲 合并章）
    function reviewChapters() {
      return CHAPTERS.filter(function(c) { return c.wb !== '1000题' && c.total > 0; });
    }
    // 统一收集到期题目队列（含 1000题伴章段，使用合并索引）
    function collectDueItems(chapters, mode) {
      var queue = [];
      chapters.forEach(function(ch) {
        var merged = readMergedSm2(ch);
        for (var i = 0; i < ch.total; i++) {
          var rec = merged[i];
          if (!rec || !rec.nextReview || rec.nextReview > Date.now()) continue;
          if (mode === 'overdue') {
            var todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
            if (rec.nextReview >= todayStart.getTime()) continue;
          }
          queue.push({ chapterId: ch.id, idx: i, record: rec, status: 'pending', finalScore: null });
        }
      });
      return queue;
    }
    function getSm2Mode() {
      var mode = document.querySelector('input[name="sm2mode"]:checked');
      return mode ? mode.value : 'sequential';
    }
    // 重定基线（非复习改标 / 复习中漂移到相邻题）：从对应等级种子重新计算，不累加
    function rebaselineSm2(idx, score) {
      sm2[idx] = calcSM2(getSm2Seed(score), score);
      saveSm2();
    }

    // ---- SM-2 复习面板 ----
    function sm2ChapterSummary(ch) {
      var due = 0, overdue = 0, queued = 0, mastered = 0;
      var merged = readMergedSm2(ch);
      for (var i = 0; i < ch.total; i++) {
        var rec = merged[i];
        if (!rec || !rec.nextReview) continue;
        var label = getSm2Label(rec);
        if (label === 'due') due++;
        else if (label === 'overdue') overdue++;
        else if (label === 'mastered') mastered++;
        else queued++;
      }
      return { due: due, overdue: overdue, queued: queued, mastered: mastered };
    }

    function toggleSm2Panel() {
      if (getWorkbenchView() === 'sm2') {
        closeSm2Panel();
        return;
      }

      setWorkbenchView('sm2');
      setPanelTitle('间隔重复复习');
      renderSm2Panel();
    }

    function closeSm2Panel() {
      setWorkbenchView('practice');
      setPanelTitle('');
      renderTitle();
    }

    // 章节行 HTML（模块分组 / 按书分组共用）
    function sm2ChapterRowHtml(ch, s) {
      var name = ch.short || ch.name;
      var statsStr = '';
      if (s.due) statsStr += '<span class="sm2-ch-due">到期 ' + s.due + '</span> ';
      if (s.overdue) statsStr += '<span class="sm2-ch-overdue">逾期 ' + s.overdue + '</span> ';
      if (s.queued) statsStr += '<span style="font-size:11px;color:#888">队列 ' + s.queued + '</span> ';
      if (s.mastered) statsStr += '<span style="font-size:11px;color:#F5A623">已掌握 ' + s.mastered + '</span> ';
      // 按钮状态：
      // - 今日无到期/逾期（due+overdue=0）且该章有 SM-2 记录（曾被复习过/有进度）→ 已完成（禁用）
      //   —— 用户今天已把到期题全部复习完，剩余题排到未来（queued）或已掌握（mastered）
      // - 有待复习项（due+overdue>0）→ 继续复习
      // - 无任何到期（如全 queued 但从未评级过）→ 复习
      var dueCount = s.due + s.overdue;
      var hasAnyRecord = (s.queued + s.mastered) > 0;
      var btnText, btnDisabled = '';
      if (dueCount === 0 && hasAnyRecord) {
        btnText = '已完成';
        btnDisabled = ' disabled style="opacity:0.6;cursor:default"';
      } else if (dueCount > 0) {
        btnText = '继续复习';
      } else {
        btnText = '复习';
      }
      return '<div class="sm2-ch-row">' +
        '<div class="sm2-ch-info"><span class="sm2-ch-name">' + name + '</span><span class="sm2-ch-stats">' + statsStr + '</span></div>' +
        '<button class="sm2-ch-btn"' + btnDisabled + ' data-action="review-chapter" data-cid="' + ch.id + '">' + btnText + '</button>' +
        '</div>';
    }

    // 复习面板按「模块」（canonicalSubj）分组：数学 高数/线代/概率论，单模块科目退化为按书布局。
    // 模块内按书（wbOrder 顺序，排除 1000题）分章；1000题内容已在合并章内统计（sm2ChapterSummary 用合并索引）。
    function renderSm2Panel() {
      var allDue = 0, allOverdue = 0, allQueued = 0, allMastered = 0;

      // 按模块分组
      var moduleMap = {};
      var subjOrder = curSubject ? curSubject.subjOrder : [];
      reviewChapters().forEach(function(ch) {
        var mod = canonicalSubj(ch.subj);
        (moduleMap[mod] = moduleMap[mod] || []).push(ch);
      });
      var moduleNames = [];
      subjOrder.forEach(function(s) { if (moduleMap[s]) moduleNames.push(s); });
      Object.keys(moduleMap).forEach(function(m) { if (moduleNames.indexOf(m) === -1) moduleNames.push(m); });

      var moduleHtmls = []; // 只保留有数据的模块 [{header, rows}]
      moduleNames.forEach(function(mod) {
        var modChs = moduleMap[mod];
        // 模块内按书分组（wbOrder 顺序，排除 1000题 数据源书）
        var bookMap = {};
        modChs.forEach(function(ch) { var wb = ch.wb || ''; (bookMap[wb] = bookMap[wb] || []).push(ch); });
        var bookNames = [];
        var wbOrder = curSubject ? curSubject.wbOrder : [];
        wbOrder.forEach(function(e) { if (e.wb !== '1000题' && bookMap[e.wb]) bookNames.push(e.wb); });
        Object.keys(bookMap).forEach(function(wb) { if (bookNames.indexOf(wb) === -1) bookNames.push(wb); });

        var rowsHtml = '';
        var modDue = 0, modOverdue = 0, modQueued = 0, modMastered = 0;
        bookNames.forEach(function(wb) {
          var bRows = [];
          bookMap[wb].forEach(function(ch) {
            var s = sm2ChapterSummary(ch);
            if (s.due + s.overdue + s.queued + s.mastered === 0) return;
            allDue += s.due; allOverdue += s.overdue; allQueued += s.queued; allMastered += s.mastered;
            modDue += s.due; modOverdue += s.overdue; modQueued += s.queued; modMastered += s.mastered;
            bRows.push({ ch: ch, summary: s });
          });
          if (bRows.length === 0) return;
          rowsHtml += '<div class="sm2-book-header" style="font-weight:700;color:var(--primary);margin:8px 0 4px;font-size:14px">' + getWbLabel(wb) + '</div>';
          bRows.forEach(function(row) { rowsHtml += sm2ChapterRowHtml(row.ch, row.summary); });
        });
        if (!rowsHtml) return; // 该模块无任何 SM-2 数据

        // 模块按钮状态：今日无到期/逾期且模块有记录 → 已完成（禁用）；否则复习此模块
        var modDueCount = modDue + modOverdue;
        var modHasRecord = (modQueued + modMastered) > 0;
        var modBtnDisabled = '', modBtnText = '复习此模块';
        if (modDueCount === 0 && modHasRecord) {
          modBtnText = '已完成';
          modBtnDisabled = ' disabled style="opacity:0.6;cursor:default"';
        }
        var header = '<div class="sm2-module-header">' +
          '<span class="sm2-module-name">' + mod + '</span>' +
          '<span class="sm2-mod-stats">' +
            (modDue ? '<span class="sm2-ch-due">到期 ' + modDue + '</span> ' : '') +
            (modOverdue ? '<span class="sm2-ch-overdue">逾期 ' + modOverdue + '</span> ' : '') +
          '</span>' +
          '<button class="sm2-mod-btn"' + modBtnDisabled + ' data-action="review-module" data-mod="' + mod + '">' + modBtnText + '</button>' +
          '</div>';
        moduleHtmls.push({ header: header, rows: rowsHtml });
      });

      // 更新统计卡片
      document.querySelector('#sm2CardDue .sm2-stat-num').textContent = allDue;
      document.querySelector('#sm2CardOverdue .sm2-stat-num').textContent = allOverdue;
      document.querySelector('#sm2CardQueue .sm2-stat-num').textContent = allQueued;
      document.querySelector('#sm2CardMastered .sm2-stat-num').textContent = allMastered;

      // 渲染章节列表：科目仅有 1 个模块时不渲染模块头，退化为按书布局
      var chHtml = '';
      var totalModuleCount = moduleNames.length;
      moduleHtmls.forEach(function(m) {
        if (totalModuleCount > 1) chHtml += m.header;
        chHtml += m.rows;
      });
      if (!chHtml) chHtml = '<div style="text-align:center;color:var(--text-muted);padding:20px">暂无 SM-2 复习数据。打标后自动生成。</div>';
      // 顶部续接按钮：存在未完成复习会话时显示
      var pending = loadReviewSession();
      if (pending) {
        var ungraded = pending.queue.filter(function(it) { return it.status !== 'graded'; }).length;
        chHtml = '<button class="sm2-resume-btn" data-action="resume-review">继续上次复习（剩余 ' + ungraded + ' 题）</button>' + chHtml;
      }
      var sm2Box = document.getElementById('sm2Chapters');
      sm2Box.innerHTML = chHtml;
      if (!sm2Box.dataset.bound) {
        sm2Box.dataset.bound = '1';
        sm2Box.addEventListener('click', function (e) {
          var btn = e.target.closest('button[data-action]');
          if (!btn || btn.disabled) return;
          var act = btn.dataset.action;
          if (act === 'review-chapter') {
            startReviewChapter(btn.dataset.cid);
          } else if (act === 'review-module') {
            startReviewModule(btn.dataset.mod);
          } else if (act === 'resume-review') {
            resumeReviewSession();
          }
        });
      }
      // 「开始全部复习」按钮状态：今日无到期/逾期且有记录 → 已完成（禁用）
      var startAllBtn = document.getElementById('btnSm2StartAll');
      if (startAllBtn) {
        var allDueCount = allDue + allOverdue;
        if (allDueCount === 0 && (allQueued + allMastered) > 0) {
          startAllBtn.textContent = '今日已完成';
          startAllBtn.disabled = true;
          startAllBtn.style.opacity = '0.6';
          startAllBtn.style.cursor = 'default';
        } else {
          startAllBtn.textContent = '开始全部复习';
          startAllBtn.disabled = false;
          startAllBtn.style.opacity = '';
          startAllBtn.style.cursor = '';
        }
      }
    }

    // 面板内联提示（替代 alert）：在 sm2Chapters 顶部显示一条短暂提示
    var sm2ToastTimer = null;
    function showSm2Toast(msg) {
      var box = document.getElementById('sm2Chapters');
      if (!box) return;
      // 插入提示条到列表顶部（保留现有章节行）
      var toast = document.createElement('div');
      toast.className = 'sm2-toast';
      toast.textContent = msg;
      box.insertBefore(toast, box.firstChild);
      if (sm2ToastTimer) clearTimeout(sm2ToastTimer);
      sm2ToastTimer = setTimeout(function() {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 2200);
    }

    // 复习某个模块（canonicalSubj）：跨 30讲/36讲/1000题段/李范全书 收集到期题
    function startReviewModule(module) {
      var mode = getSm2Mode();
      var chs = reviewChapters().filter(function(c) { return canonicalSubj(c.subj) === module; });
      var queue = collectDueItems(chs, mode);
      if (queue.length === 0) { showSm2Toast('该模块没有到期题目'); return; }
      startReview(queue, mode);
    }

    function startReviewChapter(chapterId) {
      var ch = chapterById(chapterId);
      if (!ch) return;
      var mode = getSm2Mode();
      var queue = collectDueItems([ch], mode);
      if (queue.length === 0) { showSm2Toast(mode === 'overdue' ? '该章节没有逾期题目' : '该章节没有到期题目'); return; }
      startReview(queue, mode);
    }

    var _startAllReview = function() {
      var mode = getSm2Mode();
      var queue = collectDueItems(reviewChapters(), mode);
      if (queue.length === 0) { showSm2Toast('没有到期题目'); return; }
      startReview(queue, mode);
    };

    // ===== 复习会话续接（kaoyan_review_session）=====
    // 持久化未完成复习会话，刷新/切科目后可继续。queue 项只存轻量字段（record 由 merged 实时读）。
    function saveReviewSession() {
      if (!reviewSession) return;
      var persist = {
        subjectId: curSubjectId, // 记录所属科目（切科目后据此判会话失效）
        queue: reviewSession.queue.map(function(it) {
          return { chapterId: it.chapterId, idx: it.idx, status: it.status || 'pending', finalScore: it.finalScore };
        }),
        currentIdx: reviewSession.currentIdx,
        mode: reviewSession.mode,
        originChapter: reviewSession.originChapter,
        originIdx: reviewSession.originIdx,
        done: !!reviewSession.done,
        savedAt: Date.now()
      };
      try { localStorage.setItem(reviewSessionStorageKey(), JSON.stringify(persist)); } catch (e) {}
    }
    function loadReviewSession() {
      var raw = null;
      try { raw = JSON.parse(localStorage.getItem(reviewSessionStorageKey())) || null; } catch (e) { raw = null; }
      if (!raw || !Array.isArray(raw.queue) || raw.queue.length === 0) return null;
      // 校验科目：会话记录的是上次的科目，切科目后视为失效
      if (raw.subjectId && raw.subjectId !== curSubjectId) return null;
      return raw;
    }
    function clearReviewSession() {
      try { localStorage.removeItem(reviewSessionStorageKey()); } catch (e) {}
    }

    function startReview(queue, mode) {
      if (mode === 'random') {
        for (var i = queue.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = queue[i]; queue[i] = queue[j]; queue[j] = tmp;
        }
      }
      reviewSession = { queue: queue, currentIdx: 0, mode: mode, originChapter: currentChapterId, originIdx: current };
      saveReviewSession();
      closeSm2Panel();
      setPracticeSidebarVisible(true);
      // 进入复习 UI：隐藏进度块，显示复习队列面板与复习控件
      document.getElementById('statsBlock').style.display = 'none';
      document.getElementById('reviewQueuePanel').style.display = '';
      document.getElementById('reviewControls').style.display = '';
      // 跳转到第一题
      var first = queue[0];
      switchChapter(first.chapterId);
      switchTo(first.idx);
      // 渲染侧栏复习列表 + 标题进度
      renderReviewQueue();
      renderReviewProgress();
    }

    // 续接上次未完成复习：从存储重建会话并进入复习 UI
    function resumeReviewSession() {
      var persist = loadReviewSession();
      if (!persist) { showSm2Toast('没有待续接的复习'); return; }
      // 校验会话是否属于当前科目（切科目后若会话章节不在当前 CHAPTERS 中则清除，避免续接到错误科目）
      var validQueue = persist.queue.filter(function(it) { return !!chapterById(it.chapterId); });
      if (validQueue.length === 0) { clearReviewSession(); showSm2Toast('上次复习的科目已切换，无法续接'); return; }
      // 重建 queue（record 从 merged 实时读，finalScore/status 从存储恢复；过滤失效章节项）
      var queue = validQueue.map(function(it) {
        var ch = chapterById(it.chapterId);
        var rec = null;
        if (ch) {
          var merged = readMergedSm2(ch);
          rec = merged[it.idx] || null;
        }
        return { chapterId: it.chapterId, idx: it.idx, record: rec, status: it.status || 'pending', finalScore: it.finalScore };
      });
      reviewSession = {
        queue: queue,
        currentIdx: Math.min(Math.max(0, persist.currentIdx || 0), queue.length - 1),
        mode: persist.mode || 'sequential',
        originChapter: persist.originChapter,
        originIdx: persist.originIdx,
        done: !!persist.done
      };
      closeSm2Panel();
      setPracticeSidebarVisible(true);
      document.getElementById('statsBlock').style.display = 'none';
      document.getElementById('reviewQueuePanel').style.display = '';
      document.getElementById('reviewControls').style.display = '';
      // 跳到当前复习项（done 态时越界则跳到队尾提示）
      var item = reviewCurrentItem();
      if (item) {
        switchChapter(item.chapterId);
        switchTo(item.idx);
      } else {
        // done 态：队尾
        switchChapter(persist.queue[persist.queue.length - 1].chapterId);
        switchTo(persist.queue[persist.queue.length - 1].idx);
      }
      renderReviewQueue();
      renderReviewProgress();
      saveReviewSession();
    }

    // 当前复习项（越界返回 null）
    function reviewCurrentItem() {
      if (!reviewSession) return null;
      var q = reviewSession.queue;
      if (reviewSession.currentIdx < 0 || reviewSession.currentIdx >= q.length) return null;
      return q[reviewSession.currentIdx];
    }

    // 复习进度标题：正常「📋 复习中 cur/total mode」；done 时「还有 K 题未复习」。
    // 复习时保留章节标题下拉的文本标签（书·模块·章节只读），仅隐藏下拉箭头，避免误切。
    function renderReviewProgress() {
      if (!reviewSession) return;
      renderExamEntry();
      var total = reviewSession.queue.length;
      var cur = reviewSession.currentIdx + 1;
      var panelTitle = document.getElementById('panelTitle');
      if (panelTitle) {
        var modeLabel = { sequential: '顺序', random: '随机', overdue: '仅逾期' }[reviewSession.mode] || '';
        if (reviewSession.done) {
          var ungraded = reviewSession.queue.filter(function(it) { return it.status !== 'graded'; }).length;
          panelTitle.textContent = '📋 还有 ' + ungraded + ' 题未复习';
        } else {
          panelTitle.textContent = '📋 复习中 ' + cur + '/' + total + ' ' + modeLabel;
        }
        panelTitle.style.display = '';
        document.querySelectorAll('#chapterTitleBar .title-dropdown .title-arrow').forEach(function(a) { a.style.display = 'none'; });
      }
    }

    // 侧栏复习队列：1..N 编号按钮，状态 current/graded/skipped/pending
    function renderReviewQueue() {
      var panel = document.getElementById('reviewQueue');
      if (!panel) return;
      if (!reviewSession) { panel.innerHTML = ''; return; }
      var queue = reviewSession.queue;
      panel.innerHTML = '';
      queue.forEach(function(item, i) {
        var btn = document.createElement('button');
        btn.className = 'review-q';
        btn.textContent = i + 1;
        btn.title = '第 ' + (i + 1) + ' 个复习题';
        if (reviewSession.done) {
          if (i === reviewSession.currentIdx) btn.classList.add('current');
        } else if (i === reviewSession.currentIdx) {
          btn.classList.add('current');
        }
        if (item.status === 'graded') btn.classList.add('graded');
        else if (item.status === 'skipped') btn.classList.add('skipped');
        btn.addEventListener('click', function() { reviewJump(i); });
        panel.appendChild(btn);
      });
      var header = document.getElementById('reviewQueueHeader');
      if (header) {
        if (reviewSession.done) {
          var ungraded = queue.filter(function(it) { return it.status !== 'graded'; }).length;
          header.textContent = '还有 ' + ungraded + ' 题未复习';
        } else {
          header.textContent = '本次复习 ' + queue.length + ' 题';
        }
      }
    }

    // 复习导航：delta=-1 后退（清 done），+1 前进（跳过已评级题，落到下一个未评级题）
    function reviewAdvance(delta) {
      if (!reviewSession) return;
      if (delta < 0) {
        reviewSession.currentIdx = Math.max(0, reviewSession.currentIdx - 1);
        reviewSession.done = false;
      } else {
        var q = reviewSession.queue;
        // 从当前位置向后找下一个未评级题（跳过已 graded 的题，如点回补评后顺路走到队尾）
        var idx = reviewSession.currentIdx + 1;
        while (idx < q.length && q[idx].status === 'graded') idx++;
        if (idx >= q.length) {
          var ungraded = q.filter(function(it) { return it.status !== 'graded'; }).length;
          if (ungraded === 0) { exitReviewSession(); return; }
          // 仍有未评级题：进入「done」态，停留并提示
          reviewSession.done = true;
          reviewSession.currentIdx = q.length;
          renderReviewQueue();
          renderReviewProgress();
          saveReviewSession();
          return;
        }
        reviewSession.currentIdx = idx;
      }
      var item = reviewSession.queue[reviewSession.currentIdx];
      switchChapter(item.chapterId);
      switchTo(item.idx);
      renderReviewQueue();
      renderReviewProgress();
      saveReviewSession();
    }

    function reviewPrev() { reviewAdvance(-1); }
    function reviewNext() { reviewAdvance(1); }
    // 点击侧栏编号跳到指定复习项（清除 done 态）
    function reviewJump(i) {
      if (!reviewSession) return;
      if (i < 0 || i >= reviewSession.queue.length) return;
      reviewSession.currentIdx = i;
      reviewSession.done = false;
      var item = reviewSession.queue[i];
      switchChapter(item.chapterId);
      switchTo(item.idx);
      renderReviewQueue();
      renderReviewProgress();
      saveReviewSession();
    }

    // 跳过当前项：仅标记不评级，不改 SM-2，进入下一题
    function reviewSkip() {
      if (!reviewSession) return;
      var item = reviewCurrentItem();
      if (!item) return;
      item.status = 'skipped';
      renderReviewQueue();
      reviewAdvance(1);
    }

    // 统一提交复习结果：按 chapterId 分组，对每个 finalScore!=null 的项用「复习前记录」渐进一次
    function commitReviewResults() {
      if (!reviewSession) return;
      var groups = {};
      reviewSession.queue.forEach(function(item) {
        if (item.finalScore == null) return;
        (groups[item.chapterId] = groups[item.chapterId] || []).push(item);
      });
      Object.keys(groups).forEach(function(cid) {
        var ch = chapterById(cid);
        if (!ch) return;
        var merged = readMergedSm2(ch);
        groups[cid].forEach(function(item) {
          merged[item.idx] = calcSM2(merged[item.idx], item.finalScore);
        });
        writeMergedSm2(ch, merged);
      });
      loadSm2(); // 刷新内存态，反映最新排期
    }

    function exitReviewSession() {
      if (!reviewSession) {
        // 兜底：恢复 UI（如意外状态下被调）
        document.getElementById('statsBlock').style.display = '';
        document.getElementById('reviewQueuePanel').style.display = 'none';
        document.getElementById('reviewControls').style.display = 'none';
        return;
      }
      // 提交结果即便 localStorage 写入失败也不阻断会话清理与 UI 恢复
      try {
        commitReviewResults();
      } catch (e) {
        console.warn('复习结果提交失败（已跳过写入，会话仍将结束）：', e);
      }
      clearReviewSession(); // 会话已结束，清除续接存储
      var originCh = reviewSession.originChapter;
      var originIdx = reviewSession.originIdx;
      reviewSession = null;
      // 恢复复习 UI
      document.getElementById('statsBlock').style.display = '';
      document.getElementById('reviewQueuePanel').style.display = 'none';
      document.getElementById('reviewControls').style.display = 'none';
      document.getElementById('sm2InfoBar').style.display = 'none';
      setPanelTitle('');
      document.querySelectorAll('#chapterTitleBar .title-dropdown .title-arrow').forEach(function(a) { a.style.display = ''; });
      if (originCh && originCh !== currentChapterId) {
        switchChapter(originCh);
        current = originIdx;
        switchTo(current);
      } else {
        // 同章复习：恢复进入复习前的题目（而不是停在最后一道复习题）
        if (originIdx !== undefined && originIdx !== null && originCh) {
          current = originIdx;
          switchTo(current);
        } else {
          renderTitle();
        }
      }
    }

    // 安装全局开始按钮 + 复习控件
    document.addEventListener('DOMContentLoaded', function() {
      var btn = document.getElementById('btnSm2StartAll');
      if (btn) btn.addEventListener('click', function() { _startAllReview(); });
      var bPrev = document.getElementById('btnReviewPrev');
      if (bPrev) bPrev.addEventListener('click', function() { reviewPrev(); });
      var bSkip = document.getElementById('btnReviewSkip');
      if (bSkip) bSkip.addEventListener('click', function() { reviewSkip(); });
      var bNext = document.getElementById('btnReviewNext');
      if (bNext) bNext.addEventListener('click', function() { reviewNext(); });
    });
    document.addEventListener('keydown', function (e) {
      // 标注模式下吃掉全部按键（Snipaste 式：避免切题/改状态等全局快捷键误触发）。
      // 需在 INPUT 判断之前：标注工具栏含 range 输入（粗细滑块），焦点在其上时 Alt 退出仍须生效。
      if (lbAnnotMode) { handleAnnotKeydown(e); return; }
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      const isShift = e.shiftKey;

      // 面板（全局进度/错题本/快捷键帮助/科目选择）打开时，仅允许面板相关按键，避免误操作隐藏的章节
      if (subjectPickerOpen) {
        // 科目选择弹窗独占：只放行 G（重新打开/切换）与 Esc（关闭），H 等不再叠加其它弹窗
        if (key !== 'g' && key !== 'escape') return;
      } else if (
        getWorkbenchView() !== 'practice' ||
        shortcutHelpOpen
      ) {
        var workbenchView =
          getWorkbenchView();

        var panelKeys = [
          'h',
          'escape',
          'g'
        ];

        if (
          workbenchView === 'dashboard' ||
          workbenchView === 'wrongBook'
        ) {
          panelKeys.push('v', 'b');
        }

        if (workbenchView === 'sm2') {
          panelKeys.push('m');
        }

        if (!panelKeys.includes(key)) {
          return;
        }
      }

      // Alt：进入标注（进入/退出标注的快捷键；仅灯箱打开时生效）
      if (e.key === 'Alt' && !e.ctrlKey && !e.metaKey) {
        const lbEl = document.getElementById('lightbox');
        if (lbEl && lbEl.classList.contains('show')) {
          e.preventDefault();
          openAnnotator();
        }
        return;
      }

      // Ctrl+Z：撤销最近一次掌握度标记（同时清掉待触发的组合键定时器，避免残留误打标）
      if ((e.ctrlKey || e.metaKey) && key === 'z' && !isShift) {
        resetCombo();
        e.preventDefault();
        undoLastMark();
        return;
      }

      // Shift 筛选快捷键（先清组合键定时器：Shift+Z/X/C 会切筛选并跳题，
      // 若此前按过 Z 的 200ms 定时器未清，会误对新题目打标）
      if (isShift) {
        resetCombo();
        switch (key) {
          case 'a': e.preventDefault(); applyFilter('all'); return;
          case 'z': e.preventDefault(); applyFilter('proficient'); return;
          case 'x': e.preventDefault(); applyFilter('vague'); return;
          case 'c': e.preventDefault(); applyFilter('wrong'); return;
          case 'n': e.preventDefault(); applyFilter('unmarked'); return;
          case ' ': e.preventDefault(); toggleDefaultSolution(); return;
        }
      }

      // 灯箱打开（未处于标注模式）时：只放行灯箱自己的快捷键（Esc 关闭、+/=/0 缩放），
      // 屏蔽切题/改状态等全局快捷键，避免在放大查看图片时背后静默切换题目。
      if (document.getElementById('lightbox').classList.contains('show')) {
        if (key === 'escape') { closeLightbox(); return; }
        // +、=、-、0 在下方 switch 中按灯箱缩放处理
        if (key !== '+' && key !== '=' && key !== '-' && key !== '0') return;
      }

      // 带修饰键（Ctrl / Alt / Cmd）的普通键不放行：避免 Ctrl+A、Ctrl+W、Alt+A 等误触发放大/切题/改状态
      // （Shift 组合已在上方处理；Alt 进入标注已在前面单独处理）
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // 非 Z/X/C 键按下时打断待处理的组合超时，但要小心：快速「打标后紧跟导航键」
      // 不应取消尚未触发的单键标记。仅当这些键会「切换上下文/跳题」时才打断，
      // 避免 Z 后立刻按 R（标图质）导致标记静默丢失。
      if (key !== 'z' && key !== 'x' && key !== 'c') {
        if (['a','d','w','s','q','e','arrowleft','arrowright','arrowup','arrowdown',' ','v','b','m','g','f','h'].indexOf(key) !== -1) {
          resetCombo();
        }
      }

      switch (key) {
        // 上一题 / 下一题（题组级 / 子题级，见 navPrev / navNext）
        case 'a': case 'arrowleft': navPrev(); break;
        case 'd': case 'arrowright': navNext(); break;
        // 小题选择模式
        case 'f': toggleSubMode(); break;
        // 上一行 / 下一行（视觉网格行导航）
        case 'w': case 'arrowup': navUp(); break;
        case 's': case 'arrowdown': navDown(); break;
        // 掌握度（组合键）
        case 'z': case 'x': case 'c': e.preventDefault(); handleStatusKey(key); break;
        // 解析
        case ' ': e.preventDefault(); toggleSolution(); break;
        // 章节切换（复习中 Q/E = 上一/下一复习题）
        case 'q': if (reviewSession) reviewPrev(); else gotoPrevChapter(); break;
        case 'e': if (reviewSession) reviewNext(); else gotoNextChapter(); break;
        // 图片质量标记
        case 'r': toggleQBad(); break;
        case 't': toggleSBad(); break;
        // 笔记与帮助
        case 'n': e.preventDefault(); focusNotes(); break;
        case 'h': toggleShortcutHelp(); break;
        // 全局进度 / 错题本 / 间隔重复
        case 'v': toggleDashboard(); break;
        case 'b': toggleWrongBook(); break;
        case 'm': toggleSm2Panel(); break;
        // 切换科目
        case 'g': openSubjectPicker(); break;
        // 灯箱快捷键
        // Esc 关闭顺序：先关面板/灯箱/弹窗，再退复习——避免「复习中打开面板后按 Esc 直接退复习但面板残留」
        case 'escape':
          if (
            getWorkbenchView() === 'sm2'
          ) {
            closeSm2Panel();
            return;
          }

          if (
            document
              .getElementById('lightbox')
              .classList
              .contains('show')
          ) {
            closeLightbox();
            return;
          }

          if (subjectPickerOpen) {
            closeSubjectPicker();
            return;
          }

          if (shortcutHelpOpen) {
            toggleShortcutHelp();
            return;
          }

          if (
            getWorkbenchView() === 'english' &&
            typeof window.closeEnglishVocabulary === 'function'
          ) {
            window.closeEnglishVocabulary();
            return;
          }

          if (
            getWorkbenchView() === 'dashboard'
          ) {
            toggleDashboard();
            return;
          }

          if (
            getWorkbenchView() === 'wrongBook'
          ) {
            toggleWrongBook();
            return;
          }

          if (reviewSession) {
            exitReviewSession();
            return;
          }

          break;
        case '=':
        case '+': if (document.getElementById('lightbox').classList.contains('show')) { lbScale = Math.min(lbScale * 1.2, 5); lbApplyTransform(); return; } break;
        case '-': if (document.getElementById('lightbox').classList.contains('show')) { lbScale = Math.max(lbScale / 1.2, 0.5); lbApplyTransform(); return; } break;
        case '0': if (document.getElementById('lightbox').classList.contains('show')) { lbScale = 1; lbTranslateX = 0; lbTranslateY = 0; lbApplyTransform(); return; } break;
      }
    });

    // ===== 横向滚轮切题（常规状态，效果同 A/D 键） =====
    // 方向锁定策略：手势前几个事件确定主导方向（横/纵），之后互斥屏蔽。
    // — 锁定为横向：累积 dx，超 30 立即切题并用 lock 防连切，小幅度即可触发
    // — 锁定为纵向：整段手势忽略（触控板上下滑绝不切题）
    // — 300ms 无新事件 → 手势结束，全部重置
    // 触控板 vs 鼠标滚轮方向解耦：单次 |dx|≥50 判为鼠标滚轮（右滚→下一题），
    // 否则判为触控板（右滑→上一题）。两者语义天然相反。
    let _wDir = null, _wAccum = 0, _wLocked = false, _wTimer = null, _wIsMouse = false;
    document.addEventListener('wheel', function (e) {
      if (lbAnnotMode) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (
        subjectPickerOpen ||
        getWorkbenchView() !== 'practice' ||
        shortcutHelpOpen
      ) {
        return;
      }
      if (document.getElementById('lightbox').classList.contains('show')) return;

      const dx = e.deltaX || 0, dy = e.deltaY || 0;
      const absDX = Math.abs(dx), absDY = Math.abs(dy);

      // 重置计时器：每次新事件都推迟 reset
      if (_wTimer) clearTimeout(_wTimer);
      _wTimer = setTimeout(function () {
        _wDir = null; _wAccum = 0; _wLocked = false; _wTimer = null; _wIsMouse = false;
      }, 300);

      if (_wLocked) return;

      // 方向未确定：哪个方向明显主导即锁定；同时标记设备类型
      if (_wDir === null) {
        if (absDX > absDY * 1.5 && absDX > 4) {
          _wDir = 'h';
          _wIsMouse = absDX >= 50; // 单次大增量 = 鼠标滚轮
        }
        else if (absDY > absDX * 1.5 && absDY > 4) { _wDir = 'v'; }
        else return; // 方向不明确，继续观察
      }

      if (_wDir === 'v') return; // 纵向手势，整段忽略

      // 横向手势：累积 dx，达标即切
      _wAccum += dx;
      if (Math.abs(_wAccum) > 15) {
        if (_wIsMouse) {
          // 鼠标滚轮：右滚→下一题
          if (_wAccum > 0) navNext();
          else navPrev();
        } else {
          // 触控板：右滑→上一题
          if (_wAccum > 0) navPrev();
          else navNext();
        }
        _wLocked = true;
        _wAccum = 0;
      }
    }, { passive: false });

    function bindBackupUi() {
      var btnExport = document.getElementById('btnBackupExport');
      var btnImport = document.getElementById('btnBackupImport');
      var fileInput = document.getElementById('inputBackupFile');
      var btnCancel = document.getElementById('btnCancelImport');
      var btnMerge = document.getElementById('btnMergeImport');
      var btnOverwrite = document.getElementById('btnOverwriteImport');

      if (btnExport && !btnExport.dataset.bound) {
        btnExport.dataset.bound = '1';
        btnExport.onclick = function () {
          void exportFullStudyBackup(false);
        };
      }
      if (btnImport && fileInput && !btnImport.dataset.bound) {
        btnImport.dataset.bound = '1';
        btnImport.onclick = function () {
          fileInput.value = '';
          fileInput.click();
        };
        fileInput.onchange = function (e) {
          if (e.target.files && e.target.files[0]) {
            void handleBackupFileSelected(e.target.files[0]);
          }
        };
      }
      if (btnCancel && !btnCancel.dataset.bound) {
        btnCancel.dataset.bound = '1';
        btnCancel.onclick = function () {
          var modal = document.getElementById('backupImportModal');
          if (modal) {
            modal.style.display = 'none';
            modal.hidden = true;
          }
        };
      }
      if (btnMerge && !btnMerge.dataset.bound) {
        btnMerge.dataset.bound = '1';
        btnMerge.onclick = function () {
          void applyImportPayload('merge');
        };
      }
      if (btnOverwrite && !btnOverwrite.dataset.bound) {
        btnOverwrite.dataset.bound = '1';
        btnOverwrite.onclick = function () {
          void applyImportPayload('overwrite');
        };
      }
    }

    // ===== 初始化流程 =====
    async function initAppSession() {
      const myToken = ++appBootToken;
      var savedSubject = localStorage.getItem(subjectStorageKey());
      var urlParams = (typeof window !== 'undefined' && window.location) ? new URLSearchParams(window.location.search) : null;
      var querySubject = urlParams ? urlParams.get('subject') : null;
      if (querySubject && SUBJECTS.some(function (s) { return s.id === querySubject; })) {
        savedSubject = querySubject;
      }
      var savedPracticeSubject = safeStorageGet(lastPracticeSubjectStorageKey());
      if (isPracticeSubjectId(savedPracticeSubject)) {
        lastPracticeSubjectId = savedPracticeSubject;
      }
      curSubjectId = (savedSubject && SUBJECTS.some(function (s) { return s.id === savedSubject; })) ? savedSubject : 'shu1';
      curSubject = SUBJECTS.find(function (s) { return s.id === curSubjectId; });
      CHAPTERS = curSubject.chapters;

      if (isPracticeSubjectId(curSubjectId)) {
        rememberLastPracticeSubject(curSubjectId);
      }

      if (curSubjectId === 'english') {
        var crumbEl = document.getElementById('headerCurrentSection');
        if (crumbEl) crumbEl.textContent = '考研英语';
        setWorkbenchView('english');
        if (typeof window.openEnglishVocabulary === 'function') {
          window.openEnglishVocabulary();
        }
        return;
      }

      migrateAllSm2();

      var resume = loadResume(curSubjectId);
      if (resume) {
        currentChapterId = resume.ch;
        current = resume.idx;
        subMode = resume.sub;
      } else {
        currentChapterId = curSubject.initChapterId;
        current = 0; subMode = false;
      }

      loadGlobalFilters(); loadSolutionPref();
      loadStatuses(); loadQBad(); loadSBad(); loadNotes(); loadSm2();

      if (!isAllFilterActive()) {
        const filtered = getFilteredIndices();
        if (filtered.length > 0 && filtered.indexOf(current) === -1) current = filtered[0];
      }
      renderTitle();
      renderStats();
      renderNav(); switchTo(current); updateFilterCounts();
      updateFilterButtons();
      renderSolDefaultBtn(); updateSolutionUI();
    }

    // 每次重新加载都从“全局进度”主页开始，但不改写用户的科目、题号和作答进度。
    function openStartupDashboard() {
      setWorkbenchView('dashboard');
      renderDashboardOverview();
      setPanelTitle('全局学习进度');
    }

    // ===== 每日推进转盘 Bridge (数学 + 专业课) =====
    const DAILY_STUDY_WHEEL_BOOKS = {
      shu1: [
        '李林880',
        '基础30讲',
        '强化36讲',
        '1000题',
        '邂逅遗憾'
      ],
      zhuanye: [
        '波哥讲义例题',
        '波哥习题集'
      ]
    };
    const DAILY_MATH_WHEEL_BOOKS = DAILY_STUDY_WHEEL_BOOKS.shu1;


    function getDailyStudyWheelCandidates(subjectId) {
      const targetId = (subjectId === 'zhuanye') ? 'zhuanye' : 'shu1';
      const allowedBooks = DAILY_STUDY_WHEEL_BOOKS[targetId] || [];

      const subj = SUBJECTS.find(function (s) {
        return s && s.id === targetId;
      });

      if (!subj || !Array.isArray(subj.chapters)) {
        return [];
      }

      const grouped = {};
      const seen = new Set();

      allowedBooks.forEach(function (book) {
        grouped[book] = [];
      });

      subj.chapters.forEach(function (chapter) {
        if (!chapter || !chapter.id) return;

        const book = String(chapter.wb || '');

        if (allowedBooks.indexOf(book) === -1) {
          return;
        }

        const total = Number(
          chapter.total ||
          (Array.isArray(chapter.labels) ? chapter.labels.length : 0)
        );

        if (!(total > 0)) return;

        if (chapter.hidden === true || chapter.disabled === true) {
          return;
        }

        if (seen.has(chapter.id)) return;
        seen.add(chapter.id);

        grouped[book].push({
          subjectId: targetId,
          chapterId: chapter.id,
          book: book,
          subject: chapter.subj || subj.name || '',
          name: chapter.name || chapter.short || chapter.id,
          short: chapter.short || chapter.name || chapter.id,
          total: total
        });
      });

      const mixed = [];
      let row = 0;

      while (true) {
        let pushed = false;

        allowedBooks.forEach(function (book) {
          const item = grouped[book][row];

          if (item) {
            mixed.push(item);
            pushed = true;
          }
        });

        if (!pushed) break;

        row += 1;
      }

      return mixed;
    }

    function getChapterMarkedProgress(subjectId, chapterId) {
      const targetId = (subjectId === 'zhuanye') ? 'zhuanye' : 'shu1';
      const subj = SUBJECTS.find(function (s) {
        return s && s.id === targetId;
      });
      if (!subj || !Array.isArray(subj.chapters)) {
        return { marked: 0, total: 0, rate: 0 };
      }
      const ch = subj.chapters.find(function (c) {
        return c && c.id === chapterId;
      });
      if (!ch) {
        return { marked: 0, total: 0, rate: 0 };
      }

      const total = Number(ch.total || (Array.isArray(ch.labels) ? ch.labels.length : 0));
      if (!(total > 0)) {
        return { marked: 0, total: 0, rate: 0 };
      }

      const key = userStoragePrefix() + ch.id + '_' + (subj.storageSuffix || (targetId === 'shu1' ? 's1' : 'zhuanye')) + '_status';
      let markedCount = 0;
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const map = JSON.parse(raw);
          if (map && typeof map === 'object') {
            markedCount = Object.keys(map).length;
          }
        }
      } catch (e) {}

      return {
        marked: markedCount,
        total: total,
        rate: total > 0 ? (markedCount / total) : 0
      };
    }

    function openStudyWheelChapter(targetSubjectId, chapterId) {
      let subjId = targetSubjectId;
      let chId = chapterId;
      if (!chId && subjId) {
        // 单参向后兼容 openChapter(chapterId)
        chId = subjId;
        subjId = 'shu1';
      }

      const subj = SUBJECTS.find(function (s) {
        return s && s.id === subjId;
      });
      if (!subj) return false;

      const exists = subj.chapters.some(function (c) {
        return c && c.id === chId;
      });
      if (!exists) {
        console.warn('[daily-wheel] chapter not found:', subjId, chId);
        return false;
      }

      if (curSubjectId !== subjId) {
        switchSubject(subjId);
      }

      if (typeof setWorkbenchView === 'function') {
        setWorkbenchView('practice');
      } else {
        setPracticeSidebarVisible(true);
      }

      switchChapter(chId);
      setPracticeSidebarVisible(true);
      return true;
    }

    function getChapterMistakeCounts(subjectId, chapterId) {
      const targetId = (subjectId === 'zhuanye') ? 'zhuanye' : 'shu1';
      const subj = SUBJECTS.find(function (s) {
        return s && s.id === targetId;
      });
      if (!subj || !Array.isArray(subj.chapters)) {
        return { wrong: 0, vague: 0, totalMistakes: 0, done: 0, unmarked: 0, total: 0, pct: 0 };
      }
      const ch = subj.chapters.find(function (c) {
        return c && c.id === chapterId;
      });
      if (!ch) {
        return { wrong: 0, vague: 0, totalMistakes: 0, done: 0, unmarked: 0, total: 0, pct: 0 };
      }
      const stats = getChStats(ch, subj);
      const wrong = Number(stats.wrong || 0);
      const vague = Number(stats.vague || 0);
      const done = Number(stats.done || 0);
      const total = Number(ch.ownTotal || ch.total || (stats.done + stats.unmarked) || 0);
      const unmarked = Number(stats.unmarked != null ? stats.unmarked : Math.max(0, total - done));
      const pct = Number(stats.pct || (total > 0 ? Math.round((done / total) * 100) : 0));
      return {
        wrong: wrong,
        vague: vague,
        totalMistakes: wrong + vague,
        done: done,
        unmarked: unmarked,
        total: total,
        pct: pct
      };
    }

    function openWrongWheelChapter(targetSubjectId, chapterId, mode) {
      let subjId = targetSubjectId;
      let chId = chapterId;
      if (!chId && subjId) {
        chId = subjId;
        subjId = 'shu1';
      }

      const subj = SUBJECTS.find(function (s) {
        return s && s.id === subjId;
      });
      if (!subj) return false;

      const exists = subj.chapters.some(function (c) {
        return c && c.id === chId;
      });
      if (!exists) {
        console.warn('[wrong-wheel] chapter not found:', subjId, chId);
        return false;
      }

      if (curSubjectId !== subjId) {
        switchSubject(subjId);
      }

      if (typeof setWorkbenchView === 'function') {
        setWorkbenchView('practice');
      } else {
        setPracticeSidebarVisible(true);
      }

      switchChapter(chId);
      setPracticeSidebarVisible(true);

      if (mode === 'practice' || mode === 'normal') {
        // 刷题完成章节模式：展示全量题目，自动定位到首个未做题
        applyFilter('all');
        const ch = subj.chapters.find(function (c) { return c && c.id === chId; });
        const key = userStoragePrefix() + chId + '_' + (subj.storageSuffix || (subjId === 'shu1' ? 's1' : 'zhuanye')) + '_status';
        let statusObj = {};
        try { statusObj = JSON.parse(safeStorageGet(key) || '{}'); } catch (e) { statusObj = {}; }
        const len = ch ? (ch.ownTotal || ch.total || 0) : 0;
        let targetIdx = -1;
        for (let i = 0; i < len; i++) {
          if (!statusObj[i]) {
            targetIdx = i;
            break;
          }
        }
        if (targetIdx >= 0) {
          switchTo(targetIdx);
        } else {
          switchTo(0);
        }
        showWrongBookReturnBtn(true);
        return true;
      }

      // 错题消灭模式：联合展示“不会 + 模糊/困难”，避免两组题互相遮蔽。
      applyFilters(['wrong', 'vague']);
      const filtered = getFilteredIndices();
      if (filtered.length > 0) {
        switchTo(filtered[0]);
      } else {
        applyFilter('all');
      }

      showWrongBookReturnBtn(true);
      return true;
    }

    const StudyWheelBridge = {
      getStoragePrefix: function () {
        return userStoragePrefix();
      },

      getCandidates: function (subjectId) {
        return getDailyStudyWheelCandidates(subjectId);
      },

      getChapterProgress: function (subjectId, chapterId) {
        return getChapterMarkedProgress(subjectId, chapterId);
      },

      openChapter: function (subjectId, chapterId) {
        return openStudyWheelChapter(subjectId, chapterId);
      },

      getChapterMistakes: function (subjectId, chapterId) {
        return getChapterMistakeCounts(subjectId, chapterId);
      },

      openWrongChapter: function (subjectId, chapterId, mode) {
        return openWrongWheelChapter(subjectId, chapterId, mode);
      }
    };

    window.DailyStudyWheelBridge = StudyWheelBridge;
    window.DailyMathWheelBridge = StudyWheelBridge;
    window.DailyWrongWheelBridge = StudyWheelBridge;

    // 唯一的本地初始化入口
    let localAppBooted = false;

    async function bootLocalApp() {
      if (localAppBooted) return;
      localAppBooted = true;

      try {
        bindBackupUi();
        await migrateHistoricalUserData(); // 兼容旧版本本地键与历史命名空间安全迁移
        loadAnnotations();
        await initAppSession();
        openStartupDashboard();

        // 首次使用时，题库初始化完成后再引导选择科目
        if (!localStorage.getItem(subjectStorageKey())) {
          openSubjectPicker();
        }

        window.dispatchEvent(new Event('kaoyan:ready'));
      } catch (error) {
        localAppBooted = false;
        console.error('[local] initAppSession failed:', error);

        var statusNode = document.getElementById('syncStatus');
        if (statusNode) {
          statusNode.textContent = '题库初始化失败，请刷新重试';
          statusNode.classList.add('is-error');
        }
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener(
        'DOMContentLoaded',
        function () {
          void bootLocalApp();
        },
        { once: true }
      );
    } else {
      void bootLocalApp();
    }

  

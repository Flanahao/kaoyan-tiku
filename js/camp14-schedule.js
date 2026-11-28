/* ==========================================================================
   ⏰ 14天考研冲刺 · 锁定版作息排班引擎 (camp14-schedule.js)
   周期：Day 1 (2026-11-27) ~ Day 14 (2026-12-10)
   每日净学习+复盘：815 分钟 (13h 35m)
   ========================================================================== */
(function (root) {
  'use strict';

  var BEGIN_DATE = '2026-11-27';
  var END_DATE = '2026-12-10';
  var TOTAL_DAYS = 14;
  var SCHEDULED_STUDY_MINUTES = 815;

  function toMinutes(hhmm) {
    var parts = String(hhmm).split(':');
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  function calcDuration(from, to) {
    var a = toMinutes(from);
    var b = toMinutes(to);
    return (b - a + 1440) % 1440;
  }

  function makeSlot(from, to, label, study, tag, subject) {
    return {
      start: from,
      end: to,
      label: label,
      study: Boolean(study),
      minutes: calcDuration(from, to),
      tag: tag || 'general',
      subject: subject || '生活'
    };
  }

  function scheduleForDay(day) {
    var d = Math.max(1, Math.min(TOTAL_DAYS, Number(day) || 1));
    var isOdd = (d % 2 === 1);
    var isProMockPhase = (d >= 11);
    var isPoliticsXiao8 = (d <= 8);

    var slots = [
      makeSlot('05:40', '05:50', '起床 + 泡茶/咖啡唤醒大脑', false, 'life', '生活'),
      makeSlot('05:50', '06:15', '【英语·早背】大小作文模板与功能句背诵', true, 'english-writing', '英语'),
      makeSlot('06:15', '06:35', isPoliticsXiao8 ? '【政治·早背】核心考点 / 肖八分析题背诵' : '【政治·早背】肖八大题核心语料与时政背诵', true, 'politics-am', '政治'),
      makeSlot('06:35', '07:30', d <= 12 ? '【数学·早间段】历年真题非绿错题重算清零' : '【数学·早间段】模考错题重算与选填热身', true, 'math-am', '数学'),
      makeSlot('07:30', '08:15', '八部金刚功 + 洗漱早饭 + 赶赴图书馆', false, 'exercise', '生活'),
      makeSlot('08:15', '08:30', '【英语·早间单词】入座图书馆背核心高频/熟词生义', true, 'english-vocab', '英语'),
      makeSlot('08:30', '11:30', d >= 13
        ? '🔥【数学·考场3h整块】数学冲刺模拟卷(张四/李四/超越卷)全真模考'
        : ([4, 8, 11].indexOf(d) !== -1
            ? '🔥【数学·考场3h整块】24–26真题全真模考（可弹性切换张四/李四/超越卷）'
            : '🔥【数学·考场3h整块】沉浸式主攻《邂逅遗憾》& 真题非绿清零'),
        true, 'math-exam', '数学'),
      makeSlot('11:30', '12:30', isOdd
        ? '【英语·小三门(单日)】1篇完形填空精做 + 查单词吃透'
        : '【英语·小三门(双日)】七选五/新题型精做 + 逻辑复盘',
        true, 'english-mid', '英语'),
      makeSlot('12:30', '13:30', '🏃 跑步买饭回家 + 吃午饭', false, 'meal', '生活'),
      makeSlot('13:30', '14:20', '💤 黄金午睡（严格闹钟50m，不睡沉）', false, 'sleep', '睡眠'),
      makeSlot('14:20', '15:00', '起床泡茶/咖啡 + 回图书馆入座', false, 'transit', '生活'),
      makeSlot('15:00', '18:00', isProMockPhase
        ? '🔥【专业课851·考场3h整块】手头851模拟卷全真模考+订正 & 残余清零'
        : '🔥【专业课851·考场3h整块】南大851真题 + 波哥强化 + 波哥习题集10天清零',
        true, 'major-exam', '专业课'),
      makeSlot('18:00', '19:00', '🍜 晚饭 + 散步回图书馆', false, 'meal', '生活'),
      makeSlot('19:00', '20:00', isPoliticsXiao8
        ? '【政治·晚间刷题】《27肖秀荣八套卷》第' + d + '套选择(33题) + 听讲解'
        : '【政治·晚间刷题】政治50题（名师模拟卷/肖1000）+ 错题复盘',
        true, 'politics-pm', '政治'),
      makeSlot('20:00', '20:50', d >= 13
        ? '【数学·晚间段】模拟卷错题深度重算 + 《邂逅遗憾》收官'
        : '【数学·晚间段】《邂逅遗憾》晚间专项推进',
        true, 'math-ev', '数学'),
      makeSlot('20:50', '22:00', isOdd
        ? '🔥【英语·阅读闭环(单日)】严格卡70m连做4篇阅读练考场耐力'
        : '🔥【英语·阅读闭环(双日)】前日4篇阅读错题深度复盘 + 长难句精读',
        true, 'english-read', '英语'),
      makeSlot('22:00', '23:00', '🚲 闭馆回家 + 垫餐 + 洗漱换衣坐上书桌', false, 'transit', '生活'),
      makeSlot('23:00', '00:00', d === 14
        ? '【数学·深夜段】邂逅&真题全书残余黄红题终极清零'
        : '【数学·深夜段】居家《邂逅遗憾》高效率刷题标绿',
        true, 'math-night', '数学'),
      makeSlot('00:00', '00:40', '【公式+冥想复盘】看一眼851核心公式(15m) + 闭目冥想回忆今日知识点(25m)，00:40准时入睡', true, 'night-review', '复盘')
    ];

    var totalStudy = 0;
    var bySubject = { '数学': 0, '专业课': 0, '英语': 0, '政治': 0, '复盘': 0 };
    for (var i = 0; i < slots.length; i++) {
      if (slots[i].study) {
        totalStudy += slots[i].minutes;
        if (bySubject[slots[i].subject] != null) {
          bySubject[slots[i].subject] += slots[i].minutes;
        }
      }
    }

    return {
      day: d,
      isOdd: isOdd,
      scheduledStudyMinutes: totalStudy,
      subjectMinutes: bySubject,
      slots: slots
    };
  }

  root.KaoyanCamp14Schedule = {
    BEGIN_DATE: BEGIN_DATE,
    END_DATE: END_DATE,
    TOTAL_DAYS: TOTAL_DAYS,
    SCHEDULED_STUDY_MINUTES: SCHEDULED_STUDY_MINUTES,
    scheduleForDay: scheduleForDay
  };
})(window);

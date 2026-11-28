/* ==========================================================================
   🔥 Kyson 14天考研冲刺指挥舱 (camp14-plan.js)
   周期：Day 1 (2026-11-27) ~ Day 14 (2026-12-10)
   功能：实时直连题库绿标(proficient/familiar)、五大核心绿标总盘、弹性模拟卷打卡器、
         05:40–00:40作息定位、14天全景作战表、每日战报一键复制
   ========================================================================== */
(function () {
  'use strict';

  var STATE_KEY_SUFFIX = 'kaoyan_camp14_state_v1';
  var SETTINGS_KEY_SUFFIX = 'study_dashboard_settings_v1';

  var CAMP14_CHAPTER_META = {"xhy_gs_01": {"t": 129, "n": "第1章 极限与函数性质", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_02": {"t": 101, "n": "第2章 导数", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_03": {"t": 132, "n": "第3章 积分", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_04": {"t": 59, "n": "第4章 微分方程", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_05": {"t": 68, "n": "第5章 多元微分", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_06": {"t": 46, "n": "第6章 二重积分", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_07": {"t": 88, "n": "第7章 无穷级数", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_08": {"t": 30, "n": "第8章 空间几何", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_09": {"t": 71, "n": "第9章 三重积分和线面积分", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gs_10": {"t": 20, "n": "第10章 空间几何线面积分补充", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_xd_11": {"t": 36, "n": "第1章 行列式", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_xd_12": {"t": 56, "n": "第2章 矩阵", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_xd_13": {"t": 44, "n": "第3章 向量", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_xd_14": {"t": 21, "n": "第4章 方程组", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_xd_15": {"t": 29, "n": "第5章 相似", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_xd_16": {"t": 42, "n": "第6章 二次型", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_xd_17": {"t": 19, "n": "第7章 数一专项", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_18": {"t": 18, "n": "第1章 随机事件及其概率", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_19": {"t": 40, "n": "第2章 一维随机变量", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_20": {"t": 45, "n": "第3章 二维随机变量", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_21": {"t": 49, "n": "第4章 随机变量的数字特征", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_22": {"t": 13, "n": "第5章 大数定律与中心极限定理", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_23": {"t": 20, "n": "第6章 抽样分布", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_24": {"t": 21, "n": "第7章 参数估计", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "xhy_gl_25": {"t": 22, "n": "第8章 区间估计与假设检验", "s": "s1", "w": "邂逅遗憾", "sub": "shu1"}, "s1_zt_1987": {"t": 21, "n": "1987年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1988": {"t": 22, "n": "1988年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1989": {"t": 23, "n": "1989年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1990": {"t": 23, "n": "1990年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1991": {"t": 22, "n": "1991年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1992": {"t": 22, "n": "1992年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1993": {"t": 23, "n": "1993年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1994": {"t": 22, "n": "1994年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1995": {"t": 22, "n": "1995年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1996": {"t": 22, "n": "1996年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1997": {"t": 22, "n": "1997年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1998": {"t": 23, "n": "1998年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_1999": {"t": 21, "n": "1999年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2000": {"t": 21, "n": "2000年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2001": {"t": 20, "n": "2001年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2002": {"t": 20, "n": "2002年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2003": {"t": 22, "n": "2003年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2004": {"t": 23, "n": "2004年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2005": {"t": 23, "n": "2005年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2006": {"t": 23, "n": "2006年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2007": {"t": 24, "n": "2007年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2008": {"t": 23, "n": "2008年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2009": {"t": 23, "n": "2009年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2010": {"t": 23, "n": "2010年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2011": {"t": 23, "n": "2011年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2012": {"t": 23, "n": "2012年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2013": {"t": 23, "n": "2013年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2014": {"t": 23, "n": "2014年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2015": {"t": 23, "n": "2015年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2016": {"t": 23, "n": "2016年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2017": {"t": 23, "n": "2017年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2018": {"t": 23, "n": "2018年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2019": {"t": 23, "n": "2019年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2020": {"t": 23, "n": "2020年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2021": {"t": 22, "n": "2021年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2022": {"t": 22, "n": "2022年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2023": {"t": 22, "n": "2023年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2024": {"t": 22, "n": "2024年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2025": {"t": 22, "n": "2025年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "s1_zt_2026": {"t": 22, "n": "2026年真题", "s": "s1", "w": "历年真题", "sub": "shu1"}, "moni_ll_01": {"t": 22, "n": "李林六套卷 - 第1套", "s": "moni", "w": "李林六套卷", "sub": "math_moni"}, "moni_ll_02": {"t": 22, "n": "李林六套卷 - 第2套", "s": "moni", "w": "李林六套卷", "sub": "math_moni"}, "moni_ll_03": {"t": 22, "n": "李林六套卷 - 第3套", "s": "moni", "w": "李林六套卷", "sub": "math_moni"}, "moni_ll_04": {"t": 22, "n": "李林六套卷 - 第4套", "s": "moni", "w": "李林六套卷", "sub": "math_moni"}, "moni_ll_05": {"t": 22, "n": "李林六套卷 - 第5套", "s": "moni", "w": "李林六套卷", "sub": "math_moni"}, "moni_ll_06": {"t": 22, "n": "李林六套卷 - 第6套", "s": "moni", "w": "李林六套卷", "sub": "math_moni"}, "moni_zy_01": {"t": 22, "n": "张宇八套卷 - 第1套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "moni_zy_02": {"t": 22, "n": "张宇八套卷 - 第2套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "moni_zy_03": {"t": 22, "n": "张宇八套卷 - 第3套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "moni_zy_04": {"t": 22, "n": "张宇八套卷 - 第4套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "moni_zy_05": {"t": 22, "n": "张宇八套卷 - 第5套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "moni_zy_06": {"t": 22, "n": "张宇八套卷 - 第6套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "moni_zy_07": {"t": 22, "n": "张宇八套卷 - 第7套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "moni_zy_08": {"t": 22, "n": "张宇八套卷 - 第8套", "s": "moni", "w": "张宇八套卷", "sub": "math_moni"}, "bg_jy_01": {"t": 26, "n": "第1章 信号与系统绪论", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_02": {"t": 26, "n": "第2章 连续系统时域分析", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_03": {"t": 23, "n": "第3章 离散系统时域分析", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_04": {"t": 35, "n": "第4章 傅里叶变换理论及频域分析", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_05": {"t": 51, "n": "第5章 连续时间系统的复频域分析", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_06": {"t": 27, "n": "第6章 离散时间系统的z域分析", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_07": {"t": 8, "n": "第7章 离散时间傅氏分析", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_08": {"t": 3, "n": "第8章 傅氏变换运用", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_09": {"t": 10, "n": "第9章 电路专题", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_jy_10": {"t": 9, "n": "第10章 状态变量分析", "s": "zhuanye", "w": "波哥讲义例题", "sub": "zhuanye"}, "bg_xt_01": {"t": 88, "n": "第1章 信号及其基本运算", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_02": {"t": 66, "n": "第2章 连续信号的时域分析", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_03": {"t": 44, "n": "第3章 离散系统时域分析", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_04": {"t": 74, "n": "第4章 傅里叶变换及频域分析", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_05": {"t": 87, "n": "第5章 拉普拉斯变换", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_06": {"t": 74, "n": "第6章 z 变换", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_07": {"t": 35, "n": "第7章 离散时间傅氏变换", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_08": {"t": 45, "n": "第8章 傅氏变换的应用", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_09": {"t": 39, "n": "第9章 电路专题", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "bg_xt_10": {"t": 39, "n": "第10章 状态变量分析", "s": "zhuanye", "w": "波哥习题集", "sub": "zhuanye"}, "dlut_852_11": {"t": 10, "n": "2011年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_13": {"t": 11, "n": "2013年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_14": {"t": 9, "n": "2014年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_15": {"t": 12, "n": "2015年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_16": {"t": 9, "n": "2016年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_17": {"t": 8, "n": "2017年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_18": {"t": 8, "n": "2018年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_19": {"t": 8, "n": "2019年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_20": {"t": 8, "n": "2020年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_22": {"t": 26, "n": "2022年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "dlut_852_24": {"t": 19, "n": "2024年真题", "s": "zhuanye", "w": "大连理工大学852", "sub": "zhuanye"}, "nju_851_07": {"t": 11, "n": "2007年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_08": {"t": 11, "n": "2008年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_09": {"t": 11, "n": "2009年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_10": {"t": 11, "n": "2010年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_11": {"t": 11, "n": "2011年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_12": {"t": 7, "n": "2012年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_13": {"t": 7, "n": "2013年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_14": {"t": 7, "n": "2014年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_15": {"t": 7, "n": "2015年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_16": {"t": 7, "n": "2016年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_17": {"t": 7, "n": "2017年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_18": {"t": 9, "n": "2018年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_19": {"t": 11, "n": "2019年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_20": {"t": 19, "n": "2020年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_21": {"t": 20, "n": "2021年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_22": {"t": 22, "n": "2022年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_23": {"t": 22, "n": "2023年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_24": {"t": 10, "n": "2024年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_25": {"t": 9, "n": "2025年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "nju_851_26": {"t": 10, "n": "2026年真题", "s": "zhuanye", "w": "南京大学851", "sub": "zhuanye"}, "whu_807_10": {"t": 8, "n": "2010年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_11": {"t": 8, "n": "2011年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_12": {"t": 8, "n": "2012年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_13": {"t": 10, "n": "2013年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_14": {"t": 10, "n": "2014年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_15": {"t": 10, "n": "2015年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_16": {"t": 10, "n": "2016年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_17": {"t": 10, "n": "2017年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_18": {"t": 10, "n": "2018年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_20": {"t": 10, "n": "2020年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_21": {"t": 14, "n": "2021年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_22": {"t": 10, "n": "2022年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_23": {"t": 20, "n": "2023年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "whu_807_24": {"t": 11, "n": "2024年真题", "s": "zhuanye", "w": "武汉大学807", "sub": "zhuanye"}, "xmu_847_10": {"t": 5, "n": "2010年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_11": {"t": 9, "n": "2011年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_12": {"t": 9, "n": "2012年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_13": {"t": 10, "n": "2013年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_14": {"t": 9, "n": "2014年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_15": {"t": 10, "n": "2015年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_16": {"t": 8, "n": "2016年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_17": {"t": 9, "n": "2017年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_18": {"t": 9, "n": "2018年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_19": {"t": 9, "n": "2019年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_20": {"t": 8, "n": "2020年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_21": {"t": 8, "n": "2021年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_22": {"t": 8, "n": "2022年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_23": {"t": 8, "n": "2023年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_24": {"t": 8, "n": "2024年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "xmu_847_25": {"t": 8, "n": "2025年真题", "s": "zhuanye", "w": "厦门大学847", "sub": "zhuanye"}, "hust_824_06": {"t": 14, "n": "2006年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_07": {"t": 20, "n": "2007年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_08": {"t": 20, "n": "2008年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_09": {"t": 34, "n": "2009年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_10": {"t": 33, "n": "2010年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_11": {"t": 31, "n": "2011年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_12": {"t": 27, "n": "2012年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_13": {"t": 24, "n": "2013年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_14": {"t": 16, "n": "2014年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_15": {"t": 18, "n": "2015年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_16": {"t": 24, "n": "2016年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_17": {"t": 12, "n": "2017年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_18": {"t": 20, "n": "2018年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_19": {"t": 23, "n": "2019年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_20": {"t": 26, "n": "2020年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_21": {"t": 28, "n": "2021年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_22": {"t": 28, "n": "2022年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_23": {"t": 28, "n": "2023年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "hust_824_24": {"t": 28, "n": "2024年真题", "s": "zhuanye", "w": "华中科技大学824", "sub": "zhuanye"}, "bg_qh_01": {"t": 50, "n": "第1章 信号及其基本运算", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "bg_qh_02": {"t": 49, "n": "第2章 连续系统的时域分析", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "bg_qh_03": {"t": 33, "n": "第3章 离散系统的时域分析", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "bg_qh_04": {"t": 68, "n": "第4章 连续时间信号的傅里叶分析", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "bg_qh_05": {"t": 37, "n": "第5章 拉普拉斯变换", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "bg_qh_06": {"t": 55, "n": "第6章 离散时域复频域分析", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "bg_qh_07": {"t": 18, "n": "第7章 电路专题", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "bg_qh_08": {"t": 22, "n": "第8章 状态变量分析", "s": "zhuanye", "w": "波哥强化习题集", "sub": "zhuanye"}, "nju_851_mn_26_01": {"t": 9, "n": "26刺猬哥终极预测卷（一）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_mn_26_02": {"t": 9, "n": "26刺猬哥终极预测卷（二）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_mn_26_03": {"t": 9, "n": "26刺猬哥终极预测卷（三）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_mn_26_04": {"t": 9, "n": "26刺猬哥终极预测卷（四）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_mn_26_05": {"t": 9, "n": "26刺猬哥终极预测卷（五）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_mn_26_06": {"t": 9, "n": "26刺猬哥终极预测卷（六）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_26_01": {"t": 11, "n": "26芝麻南大851模拟卷（一）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_26_02": {"t": 9, "n": "26芝麻南大851模拟卷（二）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_26_03": {"t": 10, "n": "26芝麻南大851模拟卷（三）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_26_04": {"t": 9, "n": "26芝麻南大851模拟卷（四）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_26_05": {"t": 11, "n": "26芝麻南大851模拟卷（五）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_26_06": {"t": 9, "n": "26芝麻南大851模拟卷（六）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_25_01": {"t": 6, "n": "25芝麻南大851模拟卷（一）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_25_02": {"t": 7, "n": "25芝麻南大851模拟卷（二）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_25_03": {"t": 10, "n": "25芝麻南大851模拟卷（三）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_25_04": {"t": 9, "n": "25芝麻南大851模拟卷（四）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_25_05": {"t": 9, "n": "25芝麻南大851模拟卷（五）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nju_851_zm_25_06": {"t": 8, "n": "25芝麻南大851模拟卷（六）", "s": "zhuanye", "w": "南京大学851模拟卷", "sub": "zhuanye"}, "nbu_829_04": {"t": 13, "n": "2004年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_05": {"t": 14, "n": "2005年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_06": {"t": 12, "n": "2006年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_07": {"t": 24, "n": "2007年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_08": {"t": 23, "n": "2008年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_09": {"t": 23, "n": "2009年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_10": {"t": 24, "n": "2010年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_11": {"t": 25, "n": "2011年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_12": {"t": 23, "n": "2012年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_13": {"t": 24, "n": "2013年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_14": {"t": 25, "n": "2014年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_15": {"t": 24, "n": "2015年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_16": {"t": 10, "n": "2016年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_17": {"t": 10, "n": "2017年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_18": {"t": 10, "n": "2018年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_19": {"t": 10, "n": "2019年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_20": {"t": 10, "n": "2020年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_21": {"t": 10, "n": "2021年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_22": {"t": 10, "n": "2022年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_23": {"t": 10, "n": "2023年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_24": {"t": 10, "n": "2024年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "nbu_829_25": {"t": 9, "n": "2025年真题", "s": "zhuanye", "w": "宁波大学829", "sub": "zhuanye"}, "zm_400_01": {"t": 26, "n": "第1章 信号与系统绪论", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "zm_400_02": {"t": 21, "n": "第2章 LTI系统的时域分析", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "zm_400_03": {"t": 130, "n": "第3章 傅里叶分析", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "zm_400_04": {"t": 89, "n": "第4章 拉普拉斯分析", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "zm_400_05": {"t": 103, "n": "第5章 z变换", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "zm_400_06": {"t": 17, "n": "第6章 状态空间分析", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "zm_400_07": {"t": 21, "n": "专题一 电路分析", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "zm_400_08": {"t": 13, "n": "专题二 相关与匹配滤波器", "s": "zhuanye", "w": "芝麻大题400", "sub": "zhuanye"}, "pol_mock_mock27_xxr_1": {"t": 33, "n": "27肖秀荣八套卷 · 第1套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xxr_2": {"t": 33, "n": "27肖秀荣八套卷 · 第2套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xxr_3": {"t": 33, "n": "27肖秀荣八套卷 · 第3套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xxr_4": {"t": 33, "n": "27肖秀荣八套卷 · 第4套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xxr_5": {"t": 33, "n": "27肖秀荣八套卷 · 第5套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xxr_6": {"t": 33, "n": "27肖秀荣八套卷 · 第6套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xxr_7": {"t": 33, "n": "27肖秀荣八套卷 · 第7套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xxr_8": {"t": 33, "n": "27肖秀荣八套卷 · 第8套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_1": {"t": 33, "n": "27徐涛十套卷 · 第1套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_2": {"t": 33, "n": "27徐涛十套卷 · 第2套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_3": {"t": 33, "n": "27徐涛十套卷 · 第3套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_4": {"t": 33, "n": "27徐涛十套卷 · 第4套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_5": {"t": 33, "n": "27徐涛十套卷 · 第5套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_6": {"t": 33, "n": "27徐涛十套卷 · 第6套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_7": {"t": 33, "n": "27徐涛十套卷 · 第7套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_8": {"t": 33, "n": "27徐涛十套卷 · 第8套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_9": {"t": 33, "n": "27徐涛十套卷 · 第9套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xt_10": {"t": 33, "n": "27徐涛十套卷 · 第10套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_mp_1": {"t": 33, "n": "27米鹏六套卷 · 第1套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_mp_2": {"t": 33, "n": "27米鹏六套卷 · 第2套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_mp_3": {"t": 33, "n": "27米鹏六套卷 · 第3套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_mp_4": {"t": 33, "n": "27米鹏六套卷 · 第4套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_mp_5": {"t": 33, "n": "27米鹏六套卷 · 第5套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_mp_6": {"t": 33, "n": "27米鹏六套卷 · 第6套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_1": {"t": 33, "n": "27腿姐八套卷 · 第1套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_2": {"t": 33, "n": "27腿姐八套卷 · 第2套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_3": {"t": 33, "n": "27腿姐八套卷 · 第3套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_4": {"t": 33, "n": "27腿姐八套卷 · 第4套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_5": {"t": 33, "n": "27腿姐八套卷 · 第5套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_6": {"t": 33, "n": "27腿姐八套卷 · 第6套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_7": {"t": 33, "n": "27腿姐八套卷 · 第7套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_tj_8": {"t": 33, "n": "27腿姐八套卷 · 第8套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xdf_1": {"t": 33, "n": "27新东方五套卷 · 第1套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xdf_2": {"t": 33, "n": "27新东方五套卷 · 第2套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xdf_3": {"t": 33, "n": "27新东方五套卷 · 第3套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xdf_4": {"t": 33, "n": "27新东方五套卷 · 第4套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_xdf_5": {"t": 33, "n": "27新东方五套卷 · 第5套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_mock_mock27_yf_1": {"t": 33, "n": "27余峰六套卷 · 第1套", "s": "pol", "w": "27模拟卷", "sub": "politics"}, "pol_b25728-c100402": {"t": 9, "n": "导论", "s": "pol", "w": "27肖1000", "sub": "politics"}};
  var CAMP14_PILLARS = {
  "xhy": {
    "id": "xhy",
    "name": "数学·《邂逅遗憾》25章",
    "targetDay": 14,
    "total": 1219,
    "baselineGreen": 184,
    "chapters": [
      "xhy_gs_01",
      "xhy_gs_02",
      "xhy_gs_03",
      "xhy_gs_04",
      "xhy_gs_05",
      "xhy_gs_06",
      "xhy_gs_07",
      "xhy_gs_08",
      "xhy_gs_09",
      "xhy_gs_10",
      "xhy_xd_11",
      "xhy_xd_12",
      "xhy_xd_13",
      "xhy_xd_14",
      "xhy_xd_15",
      "xhy_xd_16",
      "xhy_xd_17",
      "xhy_gl_18",
      "xhy_gl_19",
      "xhy_gl_20",
      "xhy_gl_21",
      "xhy_gl_22",
      "xhy_gl_23",
      "xhy_gl_24",
      "xhy_gl_25"
    ]
  },
  "math_zt": {
    "id": "math_zt",
    "name": "数学·09–26真题 (18套)",
    "targetDay": 14,
    "total": 408,
    "baselineGreen": 134,
    "chapters": [
      "s1_zt_2009",
      "s1_zt_2010",
      "s1_zt_2011",
      "s1_zt_2012",
      "s1_zt_2013",
      "s1_zt_2014",
      "s1_zt_2015",
      "s1_zt_2016",
      "s1_zt_2017",
      "s1_zt_2018",
      "s1_zt_2019",
      "s1_zt_2020",
      "s1_zt_2021",
      "s1_zt_2022",
      "s1_zt_2023",
      "s1_zt_2024",
      "s1_zt_2025",
      "s1_zt_2026"
    ]
  },
  "nju_851": {
    "id": "nju_851",
    "name": "专业课·南大851真题 (20套)",
    "targetDay": 10,
    "total": 229,
    "baselineGreen": 76,
    "chapters": [
      "nju_851_07",
      "nju_851_08",
      "nju_851_09",
      "nju_851_10",
      "nju_851_11",
      "nju_851_12",
      "nju_851_13",
      "nju_851_14",
      "nju_851_15",
      "nju_851_16",
      "nju_851_17",
      "nju_851_18",
      "nju_851_19",
      "nju_851_20",
      "nju_851_21",
      "nju_851_22",
      "nju_851_23",
      "nju_851_24",
      "nju_851_25",
      "nju_851_26"
    ]
  },
  "bg_qh": {
    "id": "bg_qh",
    "name": "专业课·波哥强化习题集 (8章)",
    "targetDay": 10,
    "total": 332,
    "baselineGreen": 97,
    "chapters": [
      "bg_qh_01",
      "bg_qh_02",
      "bg_qh_03",
      "bg_qh_04",
      "bg_qh_05",
      "bg_qh_06",
      "bg_qh_07",
      "bg_qh_08"
    ]
  },
  "bg_xt": {
    "id": "bg_xt",
    "name": "专业课·波哥习题集 (10章)",
    "targetDay": 10,
    "total": 591,
    "baselineGreen": 73,
    "chapters": [
      "bg_xt_01",
      "bg_xt_02",
      "bg_xt_03",
      "bg_xt_04",
      "bg_xt_05",
      "bg_xt_06",
      "bg_xt_07",
      "bg_xt_08",
      "bg_xt_09",
      "bg_xt_10"
    ]
  }
};
  var CAMP14_DAYS = [
  {
    "day": 1,
    "date": "2026-11-27",
    "label": "Day 1 · 11.27 周五",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2009真题非绿 + 邂逅积分Ch3/Ch4 + 851(07-08)&波哥Ch1 + 肖八1",
    "isOdd": true,
    "tasks": [
      {
        "id": "d1_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2009真题非绿清零",
        "desc": "早间+上午重算2009年数一全部18道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 18,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2009",
            "label": "2009年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2009",
            "label": "2009年真题",
            "taskType": "non_green",
            "indices": [
              3,
              4,
              5,
              7,
              8,
              9,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22
            ]
          }
        ]
      },
      {
        "id": "d1_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》高数Ch3积分全清 + Ch4微分方程前15",
        "desc": "重点突破一元积分79道黄红题，并开启第4章微分方程前15题",
        "mode": "online_green",
        "special": false,
        "targetCount": 94,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_03",
            "label": "第3章 积分"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_04",
            "label": "第4章 微分方程"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_03",
            "label": "第3章 积分",
            "taskType": "non_green",
            "indices": [
              0,
              3,
              6,
              7,
              8,
              12,
              13,
              14,
              17,
              18,
              27,
              28,
              30,
              31,
              32,
              33,
              36,
              37,
              38,
              39,
              41,
              43,
              45,
              49,
              51,
              53,
              54,
              55,
              56,
              59,
              60,
              61,
              62,
              65,
              66,
              69,
              70,
              77,
              78,
              79,
              85,
              86,
              87,
              88,
              90,
              91,
              94,
              95,
              96,
              98,
              99,
              100,
              101,
              102,
              103,
              104,
              105,
              106,
              107,
              108,
              109,
              110,
              114,
              115,
              116,
              117,
              118,
              119,
              120,
              121,
              122,
              123,
              125,
              126,
              127,
              128,
              129,
              130,
              131
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_04",
            "label": "第4章 微分方程(前15题)",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              12,
              13,
              14,
              15,
              16,
              17
            ]
          }
        ]
      },
      {
        "id": "d1_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(07+08真题) + 波哥强化Ch1信号运算",
        "desc": "15:00-18:00 攻克07(7)+08(3)真题非绿与强化第1章剩余15题",
        "mode": "online_green",
        "special": false,
        "targetCount": 25,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_07",
            "label": "2007年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_08",
            "label": "2008年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_01",
            "label": "第1章 信号及其基本运算"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_07",
            "label": "2007年真题",
            "taskType": "non_green",
            "indices": [
              0,
              2,
              4,
              5,
              7,
              8,
              10
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_08",
            "label": "2008年真题",
            "taskType": "non_green",
            "indices": [
              2,
              6,
              8
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_01",
            "label": "第1章 信号及其基本运算",
            "taskType": "non_green",
            "indices": [
              7,
              12,
              13,
              16,
              23,
              24,
              32,
              36,
              37,
              41,
              42,
              44,
              46,
              47,
              48
            ]
          }
        ]
      },
      {
        "id": "d1_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch1 信号运算(1–60)",
        "desc": "前3章如线下已做直接快速过筛点绿，陌生硬题动笔重做",
        "mode": "online_green",
        "special": false,
        "targetCount": 60,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_01",
            "label": "第1章 信号及其基本运算"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_01",
            "label": "习题集Ch1 信号运算(1-60)",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55,
              56,
              57,
              58,
              59
            ]
          }
        ]
      },
      {
        "id": "d1_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第1套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 28,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_1",
            "label": "27肖八·第1套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_1",
            "label": "27肖八第1套选择题",
            "taskType": "non_green",
            "indices": [
              3,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d1_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "单数日：作文单词 + 完形精做 + 70m4篇阅读实战",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 完形填空1篇精做+查词吃透 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 卡70m连做4篇阅读 (练考场耐力)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d1_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 2,
    "date": "2026-11-28",
    "label": "Day 2 · 11.28 周六",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2010-11真题 + 邂逅Ch2导数&Ch4收官 + 851(09-10)&波哥Ch2 + 肖八2",
    "isOdd": false,
    "tasks": [
      {
        "id": "d2_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2010+2011真题非绿清零",
        "desc": "连刷2010(8题)+2011(9题)全部17道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 17,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2010",
            "label": "2010年真题"
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2011",
            "label": "2011年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2010",
            "label": "2010年真题",
            "taskType": "non_green",
            "indices": [
              1,
              2,
              14,
              15,
              17,
              18,
              19,
              22
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2011",
            "label": "2011年真题",
            "taskType": "non_green",
            "indices": [
              0,
              2,
              5,
              8,
              17,
              18,
              19,
              21,
              22
            ]
          }
        ]
      },
      {
        "id": "d2_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》高数Ch4收官 + Ch2导数全绿",
        "desc": "清完微分方程剩余35题，再一口气打穿第2章导数61道非绿题",
        "mode": "online_green",
        "special": false,
        "targetCount": 96,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_04",
            "label": "第4章 微分方程"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_02",
            "label": "第2章 导数"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_04",
            "label": "第4章 微分方程(后35题)",
            "taskType": "non_green",
            "indices": [
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              27,
              28,
              30,
              33,
              34,
              35,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55,
              56,
              57,
              58
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_02",
            "label": "第2章 导数",
            "taskType": "non_green",
            "indices": [
              0,
              6,
              7,
              8,
              10,
              11,
              12,
              13,
              16,
              24,
              25,
              26,
              29,
              31,
              32,
              33,
              35,
              36,
              37,
              38,
              46,
              47,
              48,
              49,
              50,
              53,
              54,
              55,
              56,
              57,
              58,
              59,
              60,
              65,
              66,
              67,
              71,
              72,
              73,
              74,
              75,
              76,
              77,
              78,
              79,
              80,
              82,
              83,
              85,
              87,
              88,
              89,
              90,
              91,
              92,
              95,
              96,
              97,
              98,
              99,
              100
            ]
          }
        ]
      },
      {
        "id": "d2_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(09+10真题) + 波哥强化Ch2连续时域",
        "desc": "攻克09(3)+10(5)真题非绿与强化第2章连续系统时域31题",
        "mode": "online_green",
        "special": false,
        "targetCount": 39,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_09",
            "label": "2009年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_10",
            "label": "2010年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_02",
            "label": "第2章 连续系统的时域分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_09",
            "label": "2009年真题",
            "taskType": "non_green",
            "indices": [
              8,
              9,
              10
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_10",
            "label": "2010年真题",
            "taskType": "non_green",
            "indices": [
              1,
              3,
              6,
              8,
              9
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_02",
            "label": "第2章 连续系统的时域分析",
            "taskType": "non_green",
            "indices": [
              1,
              2,
              3,
              4,
              5,
              7,
              8,
              9,
              13,
              15,
              16,
              17,
              25,
              26,
              27,
              28,
              29,
              33,
              34,
              35,
              36,
              37,
              38,
              40,
              42,
              43,
              44,
              45,
              46,
              47,
              48
            ]
          }
        ]
      },
      {
        "id": "d2_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch1收官(28) + Ch2连续时域(1–30)",
        "desc": "清完Ch1后28题 + Ch2前30题",
        "mode": "online_green",
        "special": false,
        "targetCount": 58,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_01",
            "label": "第1章 信号及其基本运算"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_02",
            "label": "第2章 连续信号的时域分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_01",
            "label": "习题集Ch1 信号运算(61-88)",
            "taskType": "non_green",
            "indices": [
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67,
              68,
              69,
              70,
              71,
              72,
              73,
              74,
              75,
              76,
              77,
              78,
              79,
              80,
              81,
              82,
              83,
              84,
              85,
              86,
              87
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_02",
            "label": "习题集Ch2 连续时域(1-30)",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29
            ]
          }
        ]
      },
      {
        "id": "d2_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第2套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_2",
            "label": "27肖八·第2套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_2",
            "label": "27肖八第2套选择题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d2_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "双数日：作文单词 + 七选五新题型 + 4篇阅读精复盘",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 七选五/新题型精做+逻辑复盘 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 精复盘昨日4篇阅读错题+长难句定位 (70m)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d2_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 3,
    "date": "2026-11-29",
    "label": "Day 3 · 11.29 周日",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2012真题 + 邂逅Ch5多元&Ch6二重 + 851(11-13)&波哥Ch3 + 肖八3",
    "isOdd": true,
    "tasks": [
      {
        "id": "d3_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2012真题非绿清零",
        "desc": "重算2012年数一全部16道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 16,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2012",
            "label": "2012年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2012",
            "label": "2012年真题",
            "taskType": "non_green",
            "indices": [
              2,
              4,
              5,
              6,
              7,
              10,
              12,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22
            ]
          }
        ]
      },
      {
        "id": "d3_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》高数Ch5多元微分 + Ch6二重积分",
        "desc": "拿下多元微分48题 + 二重积分46题，晚间/深夜分段推进",
        "mode": "online_green",
        "special": false,
        "targetCount": 94,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_05",
            "label": "第5章 多元微分"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_06",
            "label": "第6章 二重积分"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_05",
            "label": "第5章 多元微分",
            "taskType": "non_green",
            "indices": [
              0,
              6,
              11,
              13,
              14,
              15,
              16,
              17,
              18,
              26,
              28,
              30,
              31,
              32,
              33,
              34,
              35,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_06",
            "label": "第6章 二重积分",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45
            ]
          }
        ]
      },
      {
        "id": "d3_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(11-13真题) + 波哥强化Ch3离散时域",
        "desc": "连刷11(5)+12(2)+13(5)真题非绿与强化第3章离散时域23题",
        "mode": "online_green",
        "special": false,
        "targetCount": 35,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_11",
            "label": "2011年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_12",
            "label": "2012年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_13",
            "label": "2013年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_03",
            "label": "第3章 离散系统的时域分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_11",
            "label": "2011年真题",
            "taskType": "non_green",
            "indices": [
              1,
              4,
              8,
              9,
              10
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_12",
            "label": "2012年真题",
            "taskType": "non_green",
            "indices": [
              3,
              5
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_13",
            "label": "2013年真题",
            "taskType": "non_green",
            "indices": [
              1,
              3,
              4,
              5,
              6
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_03",
            "label": "第3章 离散系统的时域分析",
            "taskType": "non_green",
            "indices": [
              6,
              7,
              8,
              9,
              11,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d3_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch2收官(36) + Ch3离散时域(44)",
        "desc": "Ch1–Ch3基础习题过筛点绿与错题清零收官",
        "mode": "online_green",
        "special": false,
        "targetCount": 80,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_02",
            "label": "第2章 连续信号的时域分析"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_03",
            "label": "第3章 离散系统时域分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_02",
            "label": "习题集Ch2 连续时域(31-66)",
            "taskType": "non_green",
            "indices": [
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_03",
            "label": "第3章 离散系统时域分析",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43
            ]
          }
        ]
      },
      {
        "id": "d3_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第3套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_3",
            "label": "27肖八·第3套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_3",
            "label": "27肖八第3套选择题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d3_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "单数日：作文单词 + 完形精做 + 70m4篇阅读实战",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 完形填空1篇精做+查词吃透 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 卡70m连做4篇阅读 (练考场耐力)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d3_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 4,
    "date": "2026-11-30",
    "label": "Day 4 · 11.30 周一",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "🔥2024真题/模拟卷模考 + 邂逅Ch1极限(上) + 851(14-15)&波哥Ch4傅氏 + 肖八4",
    "isOdd": false,
    "tasks": [
      {
        "id": "d4_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2013真题非绿 + 2024真题全卷模考(可弹性换模拟卷)",
        "desc": "早间清2013(15题)，上午08:30-11:30 3h全真模考2024真题(22题)；若改刷张四/李四/超越卷可在右上角弹性记录",
        "mode": "online_green",
        "special": true,
        "targetCount": 37,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2013",
            "label": "2013年真题"
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2024",
            "label": "2024年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2013",
            "label": "2013年真题",
            "taskType": "non_green",
            "indices": [
              1,
              3,
              4,
              5,
              7,
              8,
              9,
              14,
              15,
              16,
              18,
              19,
              20,
              21,
              22
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2024",
            "label": "2024年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d4_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》高数Ch1极限与函数性质(上半场55题)",
        "desc": "第1章极限共129题，今日完成前55题（配合模考后精力分配）",
        "mode": "online_green",
        "special": false,
        "targetCount": 55,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_01",
            "label": "第1章 极限与函数性质"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_01",
            "label": "第1章 极限与函数性质(1-55)",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54
            ]
          }
        ]
      },
      {
        "id": "d4_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(14+15真题) + 波哥强化Ch4傅里叶分析",
        "desc": "攻克14(7)+15(7)真题与强化第4章傅里叶40道非绿题",
        "mode": "online_green",
        "special": false,
        "targetCount": 54,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_14",
            "label": "2014年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_15",
            "label": "2015年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_04",
            "label": "第4章 连续时间信号的傅里叶分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_14",
            "label": "2014年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_15",
            "label": "2015年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_04",
            "label": "第4章 连续时间信号的傅里叶分析",
            "taskType": "non_green",
            "indices": [
              7,
              9,
              10,
              13,
              22,
              23,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              38,
              40,
              41,
              42,
              43,
              44,
              47,
              49,
              51,
              52,
              53,
              54,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67
            ]
          }
        ]
      },
      {
        "id": "d4_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch4 傅氏变换非绿(1–20)",
        "desc": "清掉Ch4傅里叶变换剩余非绿题前20道",
        "mode": "online_green",
        "special": false,
        "targetCount": 20,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_04",
            "label": "第4章 傅里叶变换及频域分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_04",
            "label": "习题集Ch4 傅氏变换(前20)",
            "taskType": "non_green",
            "indices": [
              3,
              6,
              7,
              9,
              14,
              15,
              16,
              18,
              20,
              30,
              32,
              33,
              42,
              43,
              44,
              45,
              46,
              49,
              50,
              51
            ]
          }
        ]
      },
      {
        "id": "d4_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第4套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_4",
            "label": "27肖八·第4套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_4",
            "label": "27肖八第4套选择题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d4_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "双数日：作文单词 + 七选五新题型 + 4篇阅读精复盘",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 七选五/新题型精做+逻辑复盘 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 精复盘昨日4篇阅读错题+长难句定位 (70m)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d4_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 5,
    "date": "2026-12-01",
    "label": "Day 5 · 12.01 周二",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2014-15真题 + 邂逅Ch1收官 + 851(16-17)&习题Ch8傅氏应用 + 肖八5",
    "isOdd": true,
    "tasks": [
      {
        "id": "d5_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2014+2015真题非绿清零",
        "desc": "连刷2014(14题)+2015(10题)全部24道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 24,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2014",
            "label": "2014年真题"
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2015",
            "label": "2015年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2014",
            "label": "2014年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              3,
              5,
              7,
              8,
              12,
              13,
              16,
              17,
              18,
              20,
              21,
              22
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2015",
            "label": "2015年真题",
            "taskType": "non_green",
            "indices": [
              5,
              7,
              11,
              12,
              15,
              16,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d5_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》高数Ch1收官 + Ch8空间几何前16题",
        "desc": "清完极限剩余74题实现Ch1全绿，顺手开启空间几何前16题",
        "mode": "online_green",
        "special": false,
        "targetCount": 90,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_01",
            "label": "第1章 极限与函数性质"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_08",
            "label": "第8章 空间几何"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_01",
            "label": "第1章 极限与函数性质(56-129)",
            "taskType": "non_green",
            "indices": [
              55,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67,
              68,
              69,
              70,
              71,
              72,
              73,
              74,
              75,
              76,
              77,
              78,
              79,
              80,
              81,
              82,
              83,
              84,
              85,
              86,
              87,
              88,
              89,
              90,
              91,
              92,
              93,
              94,
              95,
              96,
              97,
              98,
              99,
              100,
              101,
              102,
              103,
              104,
              105,
              106,
              107,
              108,
              109,
              110,
              111,
              112,
              113,
              114,
              115,
              116,
              117,
              118,
              119,
              120,
              121,
              122,
              123,
              124,
              125,
              126,
              127,
              128
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_08",
            "label": "第8章 空间几何(前16题)",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15
            ]
          }
        ]
      },
      {
        "id": "d5_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(16+17真题) · 傅氏专题日",
        "desc": "攻克16(7)+17(7)真题非绿，配合下方波哥习题集傅氏应用全清",
        "mode": "online_green",
        "special": false,
        "targetCount": 14,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_16",
            "label": "2016年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_17",
            "label": "2017年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_16",
            "label": "2016年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_17",
            "label": "2017年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6
            ]
          }
        ]
      },
      {
        "id": "d5_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch4收官(22) + Ch8傅氏应用(45)",
        "desc": "打通傅里叶变换收尾与Ch8调制/采样/系统应用全部45题",
        "mode": "online_green",
        "special": false,
        "targetCount": 67,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_04",
            "label": "第4章 傅里叶变换及频域分析"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_08",
            "label": "第8章 傅氏变换的应用"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_04",
            "label": "习题集Ch4 傅氏变换(后22)",
            "taskType": "non_green",
            "indices": [
              52,
              53,
              54,
              55,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67,
              68,
              69,
              70,
              71,
              72,
              73
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_08",
            "label": "第8章 傅氏变换的应用",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44
            ]
          }
        ]
      },
      {
        "id": "d5_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第5套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_5",
            "label": "27肖八·第5套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_5",
            "label": "27肖八第5套选择题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d5_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "单数日：作文单词 + 完形精做 + 70m4篇阅读实战",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 完形填空1篇精做+查词吃透 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 卡70m连做4篇阅读 (练考场耐力)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d5_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 6,
    "date": "2026-12-02",
    "label": "Day 6 · 12.02 周三",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2016真题 + 邂逅Ch7级数(上)&Ch8收官 + 851(18-19)&拉氏(上) + 肖八6",
    "isOdd": false,
    "tasks": [
      {
        "id": "d6_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2016真题非绿清零",
        "desc": "重算2016年数一全部14道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 14,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2016",
            "label": "2016年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2016",
            "label": "2016年真题",
            "taskType": "non_green",
            "indices": [
              2,
              4,
              5,
              7,
              11,
              13,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22
            ]
          }
        ]
      },
      {
        "id": "d6_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》高数Ch8收官 + Ch7无穷级数前74题",
        "desc": "空间几何收官14题，重火力推进高数难点无穷级数前74题",
        "mode": "online_green",
        "special": false,
        "targetCount": 88,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_08",
            "label": "第8章 空间几何"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_07",
            "label": "第7章 无穷级数"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_08",
            "label": "第8章 空间几何(后14题)",
            "taskType": "non_green",
            "indices": [
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_07",
            "label": "第7章 无穷级数(1-74)",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67,
              68,
              69,
              70,
              71,
              72,
              73
            ]
          }
        ]
      },
      {
        "id": "d6_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(18+19真题) + 波哥强化Ch5拉普拉斯",
        "desc": "攻克18(9)+19(6)真题非绿与强化第5章拉氏变换31题",
        "mode": "online_green",
        "special": false,
        "targetCount": 46,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_18",
            "label": "2018年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_19",
            "label": "2019年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_05",
            "label": "第5章 拉普拉斯变换"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_18",
            "label": "2018年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_19",
            "label": "2019年真题",
            "taskType": "non_green",
            "indices": [
              1,
              3,
              6,
              7,
              9,
              10
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_05",
            "label": "第5章 拉普拉斯变换",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              7,
              8,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36
            ]
          }
        ]
      },
      {
        "id": "d6_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch5 拉氏变换非绿(1–35)",
        "desc": "重算Ch5拉普拉斯变换66道非绿题的上半场35题",
        "mode": "online_green",
        "special": false,
        "targetCount": 35,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_05",
            "label": "第5章 拉普拉斯变换"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_05",
            "label": "习题集Ch5 拉氏变换(前35)",
            "taskType": "non_green",
            "indices": [
              7,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              21,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              38,
              39,
              40,
              41,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51
            ]
          }
        ]
      },
      {
        "id": "d6_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第6套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_6",
            "label": "27肖八·第6套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_6",
            "label": "27肖八第6套选择题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d6_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "双数日：作文单词 + 七选五新题型 + 4篇阅读精复盘",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 七选五/新题型精做+逻辑复盘 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 精复盘昨日4篇阅读错题+长难句定位 (70m)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d6_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 7,
    "date": "2026-12-03",
    "label": "Day 7 · 12.03 周四",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2017真题 + 邂逅Ch7收官&Ch9线面全绿 + 851(20)&拉氏收官&离散复频 + 肖八7",
    "isOdd": true,
    "tasks": [
      {
        "id": "d7_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2017真题非绿清零",
        "desc": "重算2017年数一全部15道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 15,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2017",
            "label": "2017年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2017",
            "label": "2017年真题",
            "taskType": "non_green",
            "indices": [
              2,
              4,
              7,
              8,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22
            ]
          }
        ]
      },
      {
        "id": "d7_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》高数Ch7收官 + Ch9三重与线面积分全清",
        "desc": "级数最后14题收官，全天集中攻克数一核心大头三重与线面积分71题",
        "mode": "online_green",
        "special": false,
        "targetCount": 85,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_07",
            "label": "第7章 无穷级数"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_09",
            "label": "第9章 三重积分和线面积分"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_07",
            "label": "第7章 无穷级数(75-88)",
            "taskType": "non_green",
            "indices": [
              74,
              75,
              76,
              77,
              78,
              79,
              80,
              81,
              82,
              83,
              84,
              85,
              86,
              87
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_09",
            "label": "第9章 三重积分和线面积分",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67,
              68,
              69,
              70
            ]
          }
        ]
      },
      {
        "id": "d7_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(20真题) + 波哥强化Ch6离散复频域前30",
        "desc": "攻克20年真题10道非绿题与强化第6章Z域/离散复频域前30题",
        "mode": "online_green",
        "special": false,
        "targetCount": 40,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_20",
            "label": "2020年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_06",
            "label": "第6章 离散时域复频域分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_20",
            "label": "2020年真题",
            "taskType": "non_green",
            "indices": [
              4,
              5,
              6,
              8,
              9,
              13,
              15,
              16,
              17,
              18
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_06",
            "label": "波哥强化Ch6 离散复频域(1-30)",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29
            ]
          }
        ]
      },
      {
        "id": "d7_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch5 拉氏变换收官(31)",
        "desc": "清完Ch5剩余31道黄红错题，实现S域全绿",
        "mode": "online_green",
        "special": false,
        "targetCount": 31,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_05",
            "label": "第5章 拉普拉斯变换"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_05",
            "label": "习题集Ch5 拉氏变换(后31)",
            "taskType": "non_green",
            "indices": [
              53,
              54,
              55,
              56,
              57,
              58,
              59,
              60,
              61,
              62,
              63,
              65,
              67,
              68,
              69,
              70,
              71,
              72,
              73,
              74,
              75,
              76,
              77,
              78,
              80,
              81,
              82,
              83,
              84,
              85,
              86
            ]
          }
        ]
      },
      {
        "id": "d7_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第7套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_7",
            "label": "27肖八·第7套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_7",
            "label": "27肖八第7套选择题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d7_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "单数日：作文单词 + 完形精做 + 70m4篇阅读实战",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 完形填空1篇精做+查词吃透 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 卡70m连做4篇阅读 (练考场耐力)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d7_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 8,
    "date": "2026-12-04",
    "label": "Day 8 · 12.04 周五",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "🔥2025真题/模拟卷模考 + 🎉邂逅高数全绿&线代Ch1 + 851(21-22)&Z变换(上) + 肖八8",
    "isOdd": false,
    "tasks": [
      {
        "id": "d8_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2018真题非绿 + 2025真题全卷模考(可弹性换模拟卷)",
        "desc": "早间清2018(14题)，上午08:30-11:30 3h全真模考2025真题(22题)；支持弹性切换张四/李四/超越卷",
        "mode": "online_green",
        "special": true,
        "targetCount": 36,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2018",
            "label": "2018年真题"
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2025",
            "label": "2025年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2018",
            "label": "2018年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              7,
              10,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2025",
            "label": "2025年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d8_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》Ch10收官(🎉高数全绿) + 线代Ch1行列式",
        "desc": "清完线面补充20题实现邂逅高数全绿，开启线代第1章行列式29题",
        "mode": "online_green",
        "special": true,
        "targetCount": 49,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_10",
            "label": "第10章 空间几何线面积分补充"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_11",
            "label": "第1章 行列式"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_10",
            "label": "第10章 空间几何线面积分补充",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_11",
            "label": "第1章 行列式",
            "taskType": "non_green",
            "indices": [
              0,
              6,
              7,
              8,
              9,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35
            ]
          }
        ]
      },
      {
        "id": "d8_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(21+22真题) + 波哥强化Ch6收官",
        "desc": "攻克21(13)+22(13)近期大题量真题非绿与强化第6章后25题",
        "mode": "online_green",
        "special": false,
        "targetCount": 51,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_21",
            "label": "2021年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_22",
            "label": "2022年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_06",
            "label": "第6章 离散时域复频域分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_21",
            "label": "2021年真题",
            "taskType": "non_green",
            "indices": [
              0,
              2,
              3,
              6,
              7,
              8,
              10,
              12,
              13,
              15,
              17,
              18,
              19
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_22",
            "label": "2022年真题",
            "taskType": "non_green",
            "indices": [
              4,
              5,
              7,
              8,
              9,
              12,
              13,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_06",
            "label": "波哥强化Ch6 离散复频域(31-55)",
            "taskType": "non_green",
            "indices": [
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54
            ]
          }
        ]
      },
      {
        "id": "d8_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch6 Z变换非绿(1–30)",
        "desc": "重算Ch6 Z变换57道非绿题的上半场30题",
        "mode": "online_green",
        "special": false,
        "targetCount": 30,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_06",
            "label": "第6章 z 变换"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_06",
            "label": "习题集Ch6 Z变换(前30)",
            "taskType": "non_green",
            "indices": [
              1,
              2,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              16,
              18,
              19,
              21,
              22,
              23,
              25,
              26,
              27,
              28,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              40
            ]
          }
        ]
      },
      {
        "id": "d8_politics",
        "cat": "politics",
        "catLabel": "政治·早背+肖八",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m核心考点 + 《27肖秀荣八套卷》第8套选择(33题)+听讲解",
        "desc": "19:00-20:00 开启政治50分制模考或逐题批改并听重点讲解；若此前已零星做完部分题目，可勾选「已做完/免重标」",
        "mode": "online_green",
        "special": false,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_8",
            "label": "27肖八·第8套"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xxr_8",
            "label": "27肖八第8套选择题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32
            ]
          }
        ]
      },
      {
        "id": "d8_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "双数日：作文单词 + 七选五新题型 + 4篇阅读精复盘",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 七选五/新题型精做+逻辑复盘 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 精复盘昨日4篇阅读错题+长难句定位 (70m)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d8_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 9,
    "date": "2026-12-05",
    "label": "Day 9 · 12.05 周六",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2019真题 + 邂逅线代Ch2矩阵&Ch3向量 + 851(23)&Z变换收官&DTFT + 政治50题",
    "isOdd": true,
    "tasks": [
      {
        "id": "d9_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2019真题非绿清零",
        "desc": "重算2019年数一全部16道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 16,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2019",
            "label": "2019年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2019",
            "label": "2019年真题",
            "taskType": "non_green",
            "indices": [
              2,
              3,
              5,
              8,
              10,
              11,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22
            ]
          }
        ]
      },
      {
        "id": "d9_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》线代Ch2矩阵 + Ch3向量",
        "desc": "矩阵47题 + 向量44题，打通线代核心计算与线性相关性逻辑链",
        "mode": "online_green",
        "special": false,
        "targetCount": 91,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_12",
            "label": "第2章 矩阵"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_13",
            "label": "第3章 向量"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_12",
            "label": "第2章 矩阵",
            "taskType": "non_green",
            "indices": [
              1,
              2,
              7,
              10,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_13",
            "label": "第3章 向量",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43
            ]
          }
        ]
      },
      {
        "id": "d9_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(23真题18道非绿) 深度重算",
        "desc": "专场啃下2023年南大851真题剩余18道硬骨头",
        "mode": "online_green",
        "special": false,
        "targetCount": 18,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_23",
            "label": "2023年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_23",
            "label": "2023年真题",
            "taskType": "non_green",
            "indices": [
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              12,
              13,
              15,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d9_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch6收官(27) + Ch7 DTFT(35)",
        "desc": "Z变换收官27题 + 离散时间傅氏变换35题全部标绿",
        "mode": "online_green",
        "special": false,
        "targetCount": 62,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_06",
            "label": "第6章 z 变换"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_07",
            "label": "第7章 离散时间傅氏变换"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_06",
            "label": "习题集Ch6 Z变换(后27)",
            "taskType": "non_green",
            "indices": [
              41,
              42,
              43,
              45,
              46,
              48,
              49,
              50,
              51,
              52,
              53,
              54,
              55,
              58,
              59,
              60,
              61,
              62,
              63,
              64,
              65,
              66,
              67,
              68,
              69,
              72,
              73
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_07",
            "label": "第7章 离散时间傅氏变换",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34
            ]
          }
        ]
      },
      {
        "id": "d9_politics",
        "cat": "politics",
        "catLabel": "政治·早背+50题",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m分析题 + 晚间政治50题刷题与错题复盘（腿姐/徐涛/肖八错题）",
        "desc": "19:00-20:00 刷1套名师模拟卷33题+肖1000/肖八错题凑足50题，复盘错点",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "轮",
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_tj_1",
            "label": "27腿姐八套卷 · 第1套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xt_1",
            "label": "27徐涛十套卷 · 第1套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_b25728-c100402",
            "label": "27肖1000入口"
          }
        ]
      },
      {
        "id": "d9_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "单数日：作文单词 + 完形精做 + 70m4篇阅读实战",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 完形填空1篇精做+查词吃透 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 卡70m连做4篇阅读 (练考场耐力)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d9_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 10,
    "date": "2026-12-06",
    "label": "Day 10 · 12.06 周日",
    "week": "第一阶段（D1–D10）· 851与波哥10天清零 + 邂逅&数学真题狂飙",
    "focus": "2020真题 + 邂逅线代Ch4-6 + 🎉851(24-26)&波哥电路状态10天全清！",
    "isOdd": false,
    "tasks": [
      {
        "id": "d10_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2020真题非绿清零",
        "desc": "重算2020年数一全部21道非绿错题",
        "mode": "online_green",
        "special": false,
        "targetCount": 21,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2020",
            "label": "2020年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2020",
            "label": "2020年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22
            ]
          }
        ]
      },
      {
        "id": "d10_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》线代Ch4方程组 + Ch5相似 + Ch6二次型",
        "desc": "连破方程组(21)+相似(29)+二次型(42)三大线代压轴计算章",
        "mode": "online_green",
        "special": false,
        "targetCount": 92,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_14",
            "label": "第4章 方程组"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_15",
            "label": "第5章 相似"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_16",
            "label": "第6章 二次型"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_14",
            "label": "第4章 方程组",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_15",
            "label": "第5章 相似",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_16",
            "label": "第6章 二次型",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41
            ]
          }
        ]
      },
      {
        "id": "d10_pro_main",
        "cat": "major",
        "catLabel": "851真题+波哥强化",
        "time": "15:00–18:00",
        "title": "南大851(24-26真题🎉全通) + 波哥强化Ch7电路&Ch8状态",
        "desc": "清零24(10)+25(8)+26(8)最近三年真题 + 强化Ch7电路(18)+Ch8状态(22)（若弹性做模拟卷，状态变量可延至D11-12）",
        "mode": "online_green",
        "special": true,
        "targetCount": 66,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_24",
            "label": "2024年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_25",
            "label": "2025年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_26",
            "label": "2026年真题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_07",
            "label": "第7章 电路专题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_08",
            "label": "第8章 状态变量分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_24",
            "label": "2024年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_25",
            "label": "2025年真题",
            "taskType": "non_green",
            "indices": [
              0,
              2,
              3,
              4,
              5,
              6,
              7,
              8
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_26",
            "label": "2026年真题",
            "taskType": "non_green",
            "indices": [
              0,
              3,
              4,
              5,
              6,
              7,
              8,
              9
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_07",
            "label": "第7章 电路专题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_qh_08",
            "label": "第8章 状态变量分析",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d10_pro_xt",
        "cat": "major",
        "catLabel": "波哥基础习题集",
        "time": "15:00–18:00",
        "title": "波哥习题集 Ch9电路(37) + Ch10状态变量(38) (🎉波哥全清)",
        "desc": "电路专题37题 + 状态变量38题总收官，达成D10专业课三大题库100%清零目标！",
        "mode": "online_green",
        "special": false,
        "targetCount": 75,
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_09",
            "label": "第9章 电路专题"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_10",
            "label": "第10章 状态变量分析"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_09",
            "label": "第9章 电路专题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              11,
              12,
              13,
              14,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38
            ]
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "bg_xt_10",
            "label": "第10章 状态变量分析",
            "taskType": "non_green",
            "indices": [
              0,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38
            ]
          }
        ]
      },
      {
        "id": "d10_politics",
        "cat": "politics",
        "catLabel": "政治·早背+50题",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m分析题 + 晚间政治50题刷题与错题复盘（腿姐/徐涛/肖八错题）",
        "desc": "19:00-20:00 刷1套名师模拟卷33题+肖1000/肖八错题凑足50题，复盘错点",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "轮",
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_tj_2",
            "label": "27腿姐八套卷 · 第2套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xt_2",
            "label": "27徐涛十套卷 · 第2套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_b25728-c100402",
            "label": "27肖1000入口"
          }
        ]
      },
      {
        "id": "d10_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "双数日：作文单词 + 七选五新题型 + 4篇阅读精复盘",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 七选五/新题型精做+逻辑复盘 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 精复盘昨日4篇阅读错题+长难句定位 (70m)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d10_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 11,
    "date": "2026-12-07",
    "label": "Day 11 · 12.07 周一",
    "week": "第二阶段（D11–D14）· 851模拟卷实战 + 数学模拟卷&邂逅真题大满贯收官",
    "focus": "🔥2026真题/模拟卷 + 🎉邂逅线代收官&概率Ch1-2 + 851模拟卷(1)",
    "isOdd": true,
    "tasks": [
      {
        "id": "d11_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2021真题非绿 + 2026真题全卷模考(可弹性换模拟卷)",
        "desc": "早间清2021(11题)，上午08:30-11:30 3h全真模考2026真题(22题)",
        "mode": "online_green",
        "special": true,
        "targetCount": 33,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2021",
            "label": "2021年真题"
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2026",
            "label": "2026年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2021",
            "label": "2021年真题",
            "taskType": "non_green",
            "indices": [
              1,
              8,
              9,
              12,
              13,
              15,
              17,
              18,
              19,
              20,
              21
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2026",
            "label": "2026年真题",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d11_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》线代Ch7收官(🎉线代全绿) + 概率Ch1~2",
        "desc": "清完数一专项19题实现邂逅线代全绿，同步收掉概率Ch1(10)+Ch2(18)",
        "mode": "online_green",
        "special": true,
        "targetCount": 47,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_17",
            "label": "第7章 数一专项"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_18",
            "label": "第1章 随机事件及其概率"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_19",
            "label": "第2章 一维随机变量"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_xd_17",
            "label": "第7章 数一专项",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_18",
            "label": "第1章 随机事件及其概率",
            "taskType": "non_green",
            "indices": [
              0,
              2,
              4,
              8,
              11,
              12,
              14,
              15,
              16,
              17
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_19",
            "label": "第2章 一维随机变量",
            "taskType": "non_green",
            "indices": [
              0,
              14,
              16,
              17,
              19,
              20,
              22,
              23,
              24,
              27,
              28,
              29,
              30,
              32,
              33,
              36,
              38,
              39
            ]
          }
        ]
      },
      {
        "id": "d11_pro_mock",
        "cat": "major",
        "catLabel": "851模拟卷·考场3h",
        "time": "15:00–18:00",
        "title": "🔥 手头851模拟卷第1套（3h全真模考+订正）& 前10天残余清零",
        "desc": "按正式考场180分钟手写完整计算步骤并批改复盘；完成后点「⚡ 记一套模拟卷」留档得分与错因，也可顺手刷题库内刺猬哥/芝麻851模拟卷",
        "mode": "offline_check",
        "special": true,
        "targetCount": 1,
        "unit": "套",
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_mn_26_01",
            "label": "26刺猬哥终极预测卷（一）"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_zm_26_01",
            "label": "26芝麻南大851模拟卷（一）"
          }
        ]
      },
      {
        "id": "d11_politics",
        "cat": "politics",
        "catLabel": "政治·早背+50题",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m分析题 + 晚间政治50题刷题与错题复盘（腿姐/徐涛/肖八错题）",
        "desc": "19:00-20:00 刷1套名师模拟卷33题+肖1000/肖八错题凑足50题，复盘错点",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "轮",
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_tj_3",
            "label": "27腿姐八套卷 · 第3套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xt_3",
            "label": "27徐涛十套卷 · 第3套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_b25728-c100402",
            "label": "27肖1000入口"
          }
        ]
      },
      {
        "id": "d11_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "单数日：作文单词 + 完形精做 + 70m4篇阅读实战",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 完形填空1篇精做+查词吃透 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 卡70m连做4篇阅读 (练考场耐力)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d11_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 12,
    "date": "2026-12-08",
    "label": "Day 12 · 12.08 周二",
    "week": "第二阶段（D11–D14）· 851模拟卷实战 + 数学模拟卷&邂逅真题大满贯收官",
    "focus": "🎉09-26真题一轮全通 + 邂逅概率Ch3-5 + 851模拟卷(2)",
    "isOdd": false,
    "tasks": [
      {
        "id": "d12_math_zt",
        "cat": "math",
        "catLabel": "数学·真题/模考",
        "time": "06:35–07:30 / 08:30–11:30",
        "title": "2022+2023真题非绿收官 (🎉09–26一轮全通)",
        "desc": "连刷2022(14题)+2023(13题)共27道非绿错题，完成09–26真题全覆盖",
        "mode": "online_green",
        "special": true,
        "targetCount": 27,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2022",
            "label": "2022年真题"
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2023",
            "label": "2023年真题"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2022",
            "label": "2022年真题",
            "taskType": "non_green",
            "indices": [
              2,
              4,
              5,
              6,
              8,
              9,
              12,
              15,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2023",
            "label": "2023年真题",
            "taskType": "non_green",
            "indices": [
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d12_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》概率Ch3二维 + Ch4数字特征 + Ch5大数定律",
        "desc": "攻克概率计算核心91题，重点抓二维分布与期望方差计算准确率",
        "mode": "online_green",
        "special": false,
        "targetCount": 91,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_20",
            "label": "第3章 二维随机变量"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_21",
            "label": "第4章 随机变量的数字特征"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_22",
            "label": "第5章 大数定律与中心极限定理"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_20",
            "label": "第3章 二维随机变量",
            "taskType": "non_green",
            "indices": [
              0,
              4,
              6,
              8,
              9,
              11,
              12,
              13,
              17,
              18,
              19,
              21,
              24,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_21",
            "label": "第4章 随机变量的数字特征",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21,
              22,
              23,
              24,
              25,
              26,
              27,
              28,
              29,
              30,
              31,
              32,
              33,
              34,
              35,
              36,
              37,
              38,
              39,
              40,
              41,
              42,
              43,
              44,
              45,
              46,
              47,
              48
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_22",
            "label": "第5章 大数定律与中心极限定理",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12
            ]
          }
        ]
      },
      {
        "id": "d12_pro_mock",
        "cat": "major",
        "catLabel": "851模拟卷·考场3h",
        "time": "15:00–18:00",
        "title": "🔥 手头851模拟卷第2套（3h全真模考+订正）& 前10天残余清零",
        "desc": "按正式考场180分钟手写完整计算步骤并批改复盘；完成后点「⚡ 记一套模拟卷」留档得分与错因，也可顺手刷题库内刺猬哥/芝麻851模拟卷",
        "mode": "offline_check",
        "special": true,
        "targetCount": 1,
        "unit": "套",
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_mn_26_02",
            "label": "26刺猬哥终极预测卷（二）"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_zm_26_02",
            "label": "26芝麻南大851模拟卷（二）"
          }
        ]
      },
      {
        "id": "d12_politics",
        "cat": "politics",
        "catLabel": "政治·早背+50题",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m分析题 + 晚间政治50题刷题与错题复盘（腿姐/徐涛/肖八错题）",
        "desc": "19:00-20:00 刷1套名师模拟卷33题+肖1000/肖八错题凑足50题，复盘错点",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "轮",
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_tj_4",
            "label": "27腿姐八套卷 · 第4套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xt_4",
            "label": "27徐涛十套卷 · 第4套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_b25728-c100402",
            "label": "27肖1000入口"
          }
        ]
      },
      {
        "id": "d12_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "双数日：作文单词 + 七选五新题型 + 4篇阅读精复盘",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 七选五/新题型精做+逻辑复盘 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 精复盘昨日4篇阅读错题+长难句定位 (70m)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d12_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 13,
    "date": "2026-12-09",
    "label": "Day 13 · 12.09 周三",
    "week": "第二阶段（D11–D14）· 851模拟卷实战 + 数学模拟卷&邂逅真题大满贯收官",
    "focus": "🔥数学模拟卷(一) + 🎉🎉邂逅25章1219题全书扫通 + 851模拟卷(3)",
    "isOdd": true,
    "tasks": [
      {
        "id": "d13_math_mock",
        "cat": "math",
        "catLabel": "数学·冲刺模拟卷",
        "time": "08:30–11:30 + 20:00–20:50",
        "title": "🔥 数学冲刺模拟卷（一）3h全真模考 + 订正（张四/李四/超越卷/题库张8李6）",
        "desc": "严格卡表180m模拟作答，晚间20:00-20:50深度复盘错题；纸质卷请点「⚡ 记一套模拟卷」登记分数与错因，或直达题库张8/李6",
        "mode": "offline_check",
        "special": true,
        "targetCount": 1,
        "unit": "套",
        "chapters": [
          {
            "subjectId": "math_moni",
            "chapterId": "moni_zy_01",
            "label": "张宇八套卷·第1套"
          },
          {
            "subjectId": "math_moni",
            "chapterId": "moni_ll_01",
            "label": "李林六套卷·第1套"
          }
        ]
      },
      {
        "id": "d13_math_xhy",
        "cat": "math",
        "catLabel": "数学·邂逅遗憾",
        "time": "08:30–11:30 / 20:00–20:50 / 23:00–00:00",
        "title": "《邂逅遗憾》概率Ch6~8收官 (🎉🎉邂逅25章全书清通)",
        "desc": "抽样分布(20)+参数估计(21)+假设检验(22)共63题，完成邂逅全书1,219题首轮全扫！",
        "mode": "online_green",
        "special": true,
        "targetCount": 63,
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_23",
            "label": "第6章 抽样分布"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_24",
            "label": "第7章 参数估计"
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_25",
            "label": "第8章 区间估计与假设检验"
          }
        ],
        "scopedItems": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_23",
            "label": "第6章 抽样分布",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_24",
            "label": "第7章 参数估计",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20
            ]
          },
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gl_25",
            "label": "第8章 区间估计与假设检验",
            "taskType": "non_green",
            "indices": [
              0,
              1,
              2,
              3,
              4,
              5,
              6,
              7,
              8,
              9,
              10,
              11,
              12,
              13,
              14,
              15,
              16,
              17,
              18,
              19,
              20,
              21
            ]
          }
        ]
      },
      {
        "id": "d13_pro_mock",
        "cat": "major",
        "catLabel": "851模拟卷·考场3h",
        "time": "15:00–18:00",
        "title": "🔥 手头851模拟卷第3套（3h全真模考+订正）& 前10天残余清零",
        "desc": "按正式考场180分钟手写完整计算步骤并批改复盘；完成后点「⚡ 记一套模拟卷」留档得分与错因，也可顺手刷题库内刺猬哥/芝麻851模拟卷",
        "mode": "offline_check",
        "special": true,
        "targetCount": 1,
        "unit": "套",
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_mn_26_03",
            "label": "26刺猬哥终极预测卷（三）"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_zm_26_03",
            "label": "26芝麻南大851模拟卷（三）"
          }
        ]
      },
      {
        "id": "d13_politics",
        "cat": "politics",
        "catLabel": "政治·早背+50题",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m分析题 + 晚间政治50题刷题与错题复盘（腿姐/徐涛/肖八错题）",
        "desc": "19:00-20:00 刷1套名师模拟卷33题+肖1000/肖八错题凑足50题，复盘错点",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "轮",
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_tj_5",
            "label": "27腿姐八套卷 · 第5套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xt_5",
            "label": "27徐涛十套卷 · 第5套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_b25728-c100402",
            "label": "27肖1000入口"
          }
        ]
      },
      {
        "id": "d13_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "单数日：作文单词 + 完形精做 + 70m4篇阅读实战",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 完形填空1篇精做+查词吃透 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 卡70m连做4篇阅读 (练考场耐力)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d13_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  },
  {
    "day": 14,
    "date": "2026-12-10",
    "label": "Day 14 · 12.10 周四",
    "week": "第二阶段（D11–D14）· 851模拟卷实战 + 数学模拟卷&邂逅真题大满贯收官",
    "focus": "🏆数学模拟卷(二) + 邂逅&真题全绿大满贯终极验收 + 851模拟卷(4)",
    "isOdd": false,
    "tasks": [
      {
        "id": "d14_math_mock",
        "cat": "math",
        "catLabel": "数学·冲刺模拟卷",
        "time": "08:30–11:30 + 20:00–20:50",
        "title": "🔥 数学冲刺模拟卷（二）3h全真模考 + 订正（张四/李四/超越卷/题库张8李6）",
        "desc": "严格卡表180m模拟作答，晚间20:00-20:50深度复盘错题；纸质卷请点「⚡ 记一套模拟卷」登记分数与错因，或直达题库张8/李6",
        "mode": "offline_check",
        "special": true,
        "targetCount": 1,
        "unit": "套",
        "chapters": [
          {
            "subjectId": "math_moni",
            "chapterId": "moni_zy_01",
            "label": "张宇八套卷·第1套"
          },
          {
            "subjectId": "math_moni",
            "chapterId": "moni_ll_01",
            "label": "李林六套卷·第1套"
          }
        ]
      },
      {
        "id": "d14_math_sweep",
        "cat": "math",
        "catLabel": "数学·结营总清零",
        "time": "06:35–07:30 / 20:00–20:50 / 23:00–00:00",
        "title": "🏆《邂逅遗憾》&《历年真题》残余黄红题终极清零验收",
        "desc": "对照上方「五大核心绿标总盘」，用错题筛查把真题09-26与邂逅25章残留黄/红题逐一干掉，冲刺100%全绿大满贯！",
        "mode": "offline_check",
        "special": true,
        "targetCount": 1,
        "unit": "轮",
        "chapters": [
          {
            "subjectId": "shu1",
            "chapterId": "xhy_gs_01",
            "label": "邂逅遗憾入口"
          },
          {
            "subjectId": "shu1",
            "chapterId": "s1_zt_2024",
            "label": "历年真题入口"
          }
        ]
      },
      {
        "id": "d14_pro_mock",
        "cat": "major",
        "catLabel": "851模拟卷·考场3h",
        "time": "15:00–18:00",
        "title": "🔥 手头851模拟卷第4套（3h全真模考+订正）& 前10天残余清零",
        "desc": "按正式考场180分钟手写完整计算步骤并批改复盘；完成后点「⚡ 记一套模拟卷」留档得分与错因，也可顺手刷题库内刺猬哥/芝麻851模拟卷",
        "mode": "offline_check",
        "special": true,
        "targetCount": 1,
        "unit": "套",
        "chapters": [
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_mn_26_04",
            "label": "26刺猬哥终极预测卷（四）"
          },
          {
            "subjectId": "zhuanye",
            "chapterId": "nju_851_zm_26_04",
            "label": "26芝麻南大851模拟卷（四）"
          }
        ]
      },
      {
        "id": "d14_politics",
        "cat": "politics",
        "catLabel": "政治·早背+50题",
        "time": "06:15–06:35 + 19:00–20:00",
        "title": "早背20m分析题 + 晚间政治50题刷题与错题复盘（腿姐/徐涛/肖八错题）",
        "desc": "19:00-20:00 刷1套名师模拟卷33题+肖1000/肖八错题凑足50题，复盘错点",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "轮",
        "chapters": [
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_tj_6",
            "label": "27腿姐八套卷 · 第6套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_mock_mock27_xt_6",
            "label": "27徐涛十套卷 · 第6套"
          },
          {
            "subjectId": "politics",
            "chapterId": "pol_b25728-c100402",
            "label": "27肖1000入口"
          }
        ]
      },
      {
        "id": "d14_english",
        "cat": "english",
        "catLabel": "英语·全天闭环",
        "time": "05:50+08:15+11:30+20:50",
        "title": "双数日：作文单词 + 七选五新题型 + 4篇阅读精复盘",
        "desc": "早起背作文25m+入座背单词15m；午间小三门轮换60m；晚间阅读做题与精复盘隔日交替形成闭环",
        "mode": "english_combo",
        "special": false,
        "targetCount": 3,
        "subItems": [
          {
            "id": "am",
            "label": "① 05:50 背大小作文(25m) + 08:15 背单词(15m)"
          },
          {
            "id": "mid",
            "label": "② 11:30–12:30 七选五/新题型精做+逻辑复盘 (60m)"
          },
          {
            "id": "pm",
            "label": "③ 20:50–22:00 精复盘昨日4篇阅读错题+长难句定位 (70m)"
          }
        ],
        "chapters": [
          {
            "subjectId": "english",
            "chapterId": "en_zhenti_2024",
            "label": "英语真题/词汇库"
          }
        ]
      },
      {
        "id": "d14_night_review",
        "cat": "night",
        "catLabel": "睡前·公式+冥想",
        "time": "00:00–00:40",
        "title": "看一眼851核心公式(15m) + 冥想闭目回放全天知识点(25m) · 00:40准时睡",
        "desc": "巩固傅氏/拉氏/Z变换常用公式对与性质，闭目把今日数学错题套路、851题型、英语生词过一遍电影，安心入睡",
        "mode": "offline_check",
        "special": false,
        "targetCount": 1,
        "unit": "次",
        "chapters": []
      }
    ]
  }
];

  function getPrefix() {
    try {
      if (typeof window.userStoragePrefix === 'function') {
        var p = window.userStoragePrefix();
        if (typeof p === 'string' && p) return p;
      }
    } catch (e) {}
    return 'user_guest_';
  }

  function stateStorageKey() {
    return getPrefix() + STATE_KEY_SUFFIX;
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(stateStorageKey());
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        parsed.checked = parsed.checked || {};
        parsed.manualDone = parsed.manualDone || {};
        parsed.elasticMocks = Array.isArray(parsed.elasticMocks) ? parsed.elasticMocks : [];
        parsed.dayNotes = parsed.dayNotes || {};
        return parsed;
      }
    } catch (e) {}
    return {
      selectedDay: null,
      collapsed: false,
      checked: {},
      manualDone: {},
      elasticMocks: [],
      dayNotes: {},
      goalsInitialized: false
    };
  }

  function saveState(state) {
    try {
      window.localStorage.setItem(stateStorageKey(), JSON.stringify(state));
    } catch (e) {}
  }

  // 凌晨 00:00–02:59 归属前一学习日（匹配 00:40 入睡作息）
  function getLogicalDateStr(customNow) {
    var now = customNow ? new Date(customNow) : new Date();
    if (now.getHours() < 3) {
      now.setDate(now.getDate() - 1);
    }
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function getTodayCampDay(customNow) {
    var todayStr = getLogicalDateStr(customNow);
    for (var i = 0; i < CAMP14_DAYS.length; i++) {
      if (CAMP14_DAYS[i].date === todayStr) return CAMP14_DAYS[i].day;
    }
    if (todayStr < '2026-11-27') return 1;
    if (todayStr > '2026-12-10') return 14;
    return 1;
  }

  function isPreCampEve(customNow) {
    return getLogicalDateStr(customNow) < '2026-11-27';
  }

  function getActiveDayNumber() {
    var st = loadState();
    if (typeof st.selectedDay === 'number' && st.selectedDay >= 1 && st.selectedDay <= 14) {
      return st.selectedDay;
    }
    return getTodayCampDay();
  }

  function getDayObj(dayNum) {
    for (var i = 0; i < CAMP14_DAYS.length; i++) {
      if (CAMP14_DAYS[i].day === dayNum) return CAMP14_DAYS[i];
    }
    return CAMP14_DAYS[0];
  }

  function ensureCampDailyGoals() {
    var st = loadState();
    if (st.goalsInitialized) return;
    try {
      var sKey = getPrefix() + SETTINGS_KEY_SUFFIX;
      var raw = window.localStorage.getItem(sKey);
      var settings = raw ? JSON.parse(raw) : {};
      settings = settings && typeof settings === 'object' ? settings : {};
      settings.dailyGoals = settings.dailyGoals || {};
      var m = Number(settings.dailyGoals.math) || 20;
      var j = Number(settings.dailyGoals.major) || 20;
      var p = Number(settings.dailyGoals.politics) || 20;
      if (m === 20 && j === 20 && p === 20) {
        settings.dailyGoals.math = 95;
        settings.dailyGoals.major = 80;
        settings.dailyGoals.politics = 50;
      }
      if (!settings.examDate) {
        settings.examDate = '2026-12-19';
      }
      window.localStorage.setItem(sKey, JSON.stringify(settings));
      st.goalsInitialized = true;
      saveState(st);
      if (window.StudyAnalytics && typeof window.StudyAnalytics.render === 'function') {
        window.StudyAnalytics.render();
      }
    } catch (e) {}
  }

  var _chapterMapCache = null;
  function getChapterMeta(subjectId, chapterId) {
    if (CAMP14_CHAPTER_META && CAMP14_CHAPTER_META[chapterId]) {
      var cm = CAMP14_CHAPTER_META[chapterId];
      return { total: cm.t, name: cm.n, suffix: cm.s, wb: cm.w, subjectId: cm.sub || subjectId };
    }
    if (!_chapterMapCache && Array.isArray(window.SUBJECTS)) {
      _chapterMapCache = {};
      window.SUBJECTS.forEach(function (sub) {
        if (!sub || !Array.isArray(sub.chapters)) return;
        sub.chapters.forEach(function (ch) {
          if (ch && ch.id) {
            _chapterMapCache[sub.id + ':' + ch.id] = {
              total: Number(ch.ownTotal || ch.total) || 0,
              name: ch.name || ch.short || ch.id,
              suffix: sub.storageSuffix || 's1',
              subjectId: sub.id
            };
          }
        });
      });
    }
    var key = subjectId + ':' + chapterId;
    if (_chapterMapCache && _chapterMapCache[key]) return _chapterMapCache[key];
    var suffixMap = { shu1: 's1', zhuanye: 'zhuanye', politics: 'pol', english: 'en', math_moni: 'moni', math_xuantian: 'xuantian' };
    return { total: 0, name: chapterId, suffix: suffixMap[subjectId] || 's1', subjectId: subjectId };
  }

  function getChapterStatusMap(subjectId, chapterId) {
    var meta = getChapterMeta(subjectId, chapterId);
    var stKey = getPrefix() + chapterId + '_' + meta.suffix + '_status';
    try {
      return JSON.parse(window.localStorage.getItem(stKey) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function isGreenStatus(v) {
    return v === 'proficient' || v === 'familiar';
  }

  function formatQuestionRanges(nums) {
    if (!Array.isArray(nums) || nums.length === 0) return '无';
    var sorted = nums.slice().sort(function (a, b) { return a - b; });
    var ranges = [];
    var rStart = sorted[0], rEnd = sorted[0];
    for (var i = 1; i < sorted.length; i++) {
      if (sorted[i] === rEnd + 1) {
        rEnd = sorted[i];
      } else {
        ranges.push(rStart === rEnd ? ('#' + rStart) : ('#' + rStart + '~#' + rEnd));
        rStart = sorted[i];
        rEnd = sorted[i];
      }
    }
    ranges.push(rStart === rEnd ? ('#' + rStart) : ('#' + rStart + '~#' + rEnd));
    if (ranges.length > 5) {
      return ranges.slice(0, 4).join(', ') + ' 等(' + sorted.length + '题)';
    }
    return ranges.join(', ');
  }

  function evaluateTask(task, state) {
    state = state || loadState();
    var manualDone = Boolean(state.manualDone && state.manualDone[task.id]);

    if (task.mode === 'online_green') {
      var totalTarget = 0;
      var greenCount = 0;
      var yellowCount = 0;
      var redCount = 0;
      var unmarkedCount = 0;
      var remainingDetails = [];

      (task.scopedItems || []).forEach(function (slice) {
        var smap = getChapterStatusMap(slice.subjectId, slice.chapterId);
        var remNums = [];
        var indices = slice.indices || [];
        totalTarget += indices.length;
        for (var i = 0; i < indices.length; i++) {
          var idx = indices[i];
          var st = smap[String(idx)] || '';
          if (isGreenStatus(st)) {
            greenCount++;
          } else {
            if (st === 'vague' || st === 'rusty') yellowCount++;
            else if (st === 'wrong') redCount++;
            else unmarkedCount++;
            remNums.push(idx + 1);
          }
        }
        if (remNums.length > 0) {
          remainingDetails.push({
            subjectId: slice.subjectId,
            chapterId: slice.chapterId,
            label: slice.label,
            count: remNums.length,
            rangeText: formatQuestionRanges(remNums)
          });
        }
      });

      var effGreen = manualDone ? totalTarget : greenCount;
      var pct = totalTarget > 0 ? Math.round((effGreen / totalTarget) * 100) : 100;
      var isDone = manualDone || (totalTarget > 0 && greenCount >= totalTarget);
      return {
        mode: 'online_green',
        target: totalTarget,
        green: greenCount,
        effectiveGreen: effGreen,
        yellow: yellowCount,
        red: redCount,
        unmarked: unmarkedCount,
        remaining: Math.max(0, totalTarget - greenCount),
        remainingDetails: remainingDetails,
        pct: pct,
        manualDone: manualDone,
        isDone: isDone
      };
    }

    if (task.mode === 'english_combo') {
      var subs = task.subItems || [];
      var doneCnt = 0;
      subs.forEach(function (sub) {
        if (state.checked && state.checked[task.id + ':' + sub.id]) doneCnt++;
      });
      if (manualDone) doneCnt = subs.length;
      var subPct = subs.length > 0 ? Math.round((doneCnt / subs.length) * 100) : 0;
      return {
        mode: 'english_combo',
        target: subs.length,
        doneCount: doneCnt,
        pct: subPct,
        manualDone: manualDone,
        isDone: subs.length > 0 && doneCnt >= subs.length
      };
    }

    // offline_check
    var checked = manualDone || Boolean(state.checked && state.checked[task.id]);
    return {
      mode: 'offline_check',
      target: 1,
      doneCount: checked ? 1 : 0,
      pct: checked ? 100 : 0,
      manualDone: checked,
      isDone: checked
    };
  }

  function evaluateDay(dayObj, state) {
    state = state || loadState();
    dayObj = dayObj || getDayObj(getActiveDayNumber());
    var tasks = dayObj.tasks || [];
    var onlineTarget = 0;
    var onlineGreen = 0;
    var doneTasks = 0;

    tasks.forEach(function (t) {
      var ev = evaluateTask(t, state);
      if (ev.isDone) doneTasks++;
      if (ev.mode === 'online_green') {
        onlineTarget += ev.target;
        onlineGreen += ev.effectiveGreen;
      }
    });

    var onlinePct = onlineTarget > 0 ? Math.round((onlineGreen / onlineTarget) * 100) : (doneTasks === tasks.length ? 100 : 0);
    var taskPct = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;
    return {
      day: dayObj.day,
      totalTasks: tasks.length,
      doneTasks: doneTasks,
      taskPct: taskPct,
      onlineTarget: onlineTarget,
      onlineGreen: onlineGreen,
      onlinePct: onlinePct,
      isDone: doneTasks === tasks.length && tasks.length > 0
    };
  }

  function getFivePillarsStats() {
    var keys = ['xhy', 'math_zt', 'nju_851', 'bg_qh', 'bg_xt'];
    return keys.map(function (k) {
      var p = CAMP14_PILLARS[k];
      var liveGreen = 0;
      var liveYellow = 0;
      var liveRed = 0;
      var liveUnmarked = 0;
      (p.chapters || []).forEach(function (cid) {
        var meta = getChapterMeta('', cid);
        var smap = getChapterStatusMap(meta.subjectId, cid);
        for (var i = 0; i < meta.total; i++) {
          var st = smap[String(i)] || '';
          if (isGreenStatus(st)) liveGreen++;
          else if (st === 'vague' || st === 'rusty') liveYellow++;
          else if (st === 'wrong') liveRed++;
          else liveUnmarked++;
        }
      });
      var pct = p.total > 0 ? Math.round((liveGreen / p.total) * 100) : 0;
      var delta = liveGreen - p.baselineGreen;
      return {
        id: p.id,
        name: p.name,
        targetDay: p.targetDay,
        total: p.total,
        baselineGreen: p.baselineGreen,
        liveGreen: liveGreen,
        delta: delta,
        remaining: Math.max(0, p.total - liveGreen),
        yellow: liveYellow,
        red: liveRed,
        unmarked: liveUnmarked,
        pct: pct
      };
    });
  }

  function getCurrentTimeSlotInfo(dayNum) {
    if (!window.KaoyanCamp14Schedule || typeof window.KaoyanCamp14Schedule.scheduleForDay !== 'function') {
      return null;
    }
    var sched = window.KaoyanCamp14Schedule.scheduleForDay(dayNum);
    var now = new Date();
    var hhmm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    for (var i = 0; i < sched.slots.length; i++) {
      var sl = sched.slots[i];
      if (sl.start <= sl.end) {
        if (hhmm >= sl.start && hhmm < sl.end) return sl;
      } else {
        if (hhmm >= sl.start || hhmm < sl.end) return sl;
      }
    }
    return sched.slots[0];
  }

  function addElasticMock(entry) {
    var st = loadState();
    var rec = {
      id: 'em_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      day: Number(entry.day) || getActiveDayNumber(),
      date: getLogicalDateStr(),
      subject: String(entry.subject || '数学模拟卷'),
      paperName: String(entry.paperName || '').trim() || '未命名模拟卷',
      durationMinutes: Number(entry.durationMinutes) || 180,
      score: String(entry.score || '').trim(),
      note: String(entry.note || '').trim(),
      replacedRoutine: Boolean(entry.replacedRoutine),
      createdAt: new Date().toISOString()
    };
    st.elasticMocks.unshift(rec);
    saveState(st);
    renderAll();
    return rec;
  }

  function removeElasticMock(id) {
    var st = loadState();
    st.elasticMocks = (st.elasticMocks || []).filter(function (m) { return m.id !== id; });
    saveState(st);
    renderAll();
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    var old = document.getElementById('camp14Toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'camp14Toast';
    el.className = 'camp14-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }, 2600);
  }

  function jumpToChapter(subjectId, chapterId) {
    var modal = document.getElementById('camp14ModalBackdrop');
    if (modal) modal.hidden = true;
    if (subjectId === 'english') {
      if (typeof window.switchSubject === 'function') {
        window.switchSubject('english');
        return;
      }
      window.location.href = 'english-reading.html';
      return;
    }
    if (typeof window.openWeakChapter === 'function') {
      window.openWeakChapter(subjectId, chapterId);
      return;
    }
    window.location.href = 'study.html?subject=' + encodeURIComponent(subjectId) + '&chapter=' + encodeURIComponent(chapterId);
  }

  function enhanceHeaderDailyGoalButton(dayObj, dayProg) {
    var btn = document.getElementById('dailyGoalButton');
    if (!btn) return;

    var eve = isPreCampEve();
    var badgeLabel = eve && dayObj.day === 1 ? '🚀 明日开营 D1' : ('🔥 今日 D' + dayObj.day);

    var titleEl = btn.querySelector('.daily-goal-title');
    if (titleEl) {
      titleEl.innerHTML = '今日目标 <span class="daily-goal-camp-badge" id="camp14HeaderBadge">' + badgeLabel + '</span>';
    }

    var campItem = document.getElementById('dailyGoalCampItem');
    if (!campItem) {
      campItem = document.createElement('span');
      campItem.className = 'daily-goal-item camp14-goal-item';
      campItem.id = 'dailyGoalCampItem';
      campItem.innerHTML =
        '<span class="daily-goal-ring" id="dailyGoalCampRing" data-short="训" aria-hidden="true">' +
          '<span id="dailyGoalCampPct">0%</span>' +
        '</span>' +
        '<span class="daily-goal-copy">' +
          '<strong>14天冲刺</strong>' +
          '<span id="dailyGoalCampText">0/0题</span>' +
        '</span>';
      btn.insertBefore(campItem, btn.querySelector('.daily-goal-item'));
    }

    var ring = document.getElementById('dailyGoalCampRing');
    var pctEl = document.getElementById('dailyGoalCampPct');
    var txtEl = document.getElementById('dailyGoalCampText');
    var pct = dayProg.onlineTarget > 0 ? dayProg.onlinePct : dayProg.taskPct;

    campItem.classList.toggle('is-complete', dayProg.isDone);
    if (ring) ring.style.setProperty('--goal-progress', pct + '%');
    if (pctEl) pctEl.textContent = pct + '%';
    if (txtEl) {
      txtEl.textContent = dayProg.onlineTarget > 0
        ? ('🟢' + dayProg.onlineGreen + '/' + dayProg.onlineTarget + '题 (' + dayProg.doneTasks + '/' + dayProg.totalTasks + '项)')
        : (dayProg.doneTasks + '/' + dayProg.totalTasks + '项');
    }

    if (!campItem._camp14Bound) {
      campItem._camp14Bound = true;
      campItem.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        openCampModal('all');
      });
    }

    var standaloneBtn = document.getElementById('camp14StandaloneBtn');
    if (!standaloneBtn && btn.parentNode) {
      standaloneBtn = document.createElement('button');
      standaloneBtn.type = 'button';
      standaloneBtn.id = 'camp14StandaloneBtn';
      standaloneBtn.className = 'camp14-btn primary';
      standaloneBtn.style.cssText = 'margin-left:6px;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:800;white-space:nowrap;';
      standaloneBtn.addEventListener('click', function () {
        openCampModal('all');
      });
      btn.insertAdjacentElement('afterend', standaloneBtn);
    }
    if (standaloneBtn) {
      standaloneBtn.innerHTML = '🔥 D' + dayObj.day + ' · 14天指挥舱 (🟢' + pct + '% · ' + dayProg.doneTasks + '/' + dayProg.totalTasks + '项)';
    }
  }

  function buildTaskCardHtml(task, state) {
    var ev = evaluateTask(task, state);
    var catCls = 'cat-' + (task.cat || 'math');
    var cardCls = 'camp14-task-card' + (ev.isDone ? ' is-done' : '') + (task.special ? ' is-highlight-special' : '');

    var middleHtml = '';
    if (ev.mode === 'online_green') {
      var remHtml = '';
      if (ev.isDone) {
        remHtml = '<div class="camp14-rem-box is-all-clear">✅ ' + (ev.manualDone && ev.remaining > 0 ? '已手动确认完成（题库绿标 ' + ev.green + '/' + ev.target + '）' : '本卡 ' + ev.target + ' 道绑定题已全部标绿通关！') + '</div>';
      } else {
        var remParts = ev.remainingDetails.map(function (r) {
          return '<strong>' + escapeHtml(r.label) + '</strong> 剩' + r.count + '题 <code class="camp14-rem-codes">' + escapeHtml(r.rangeText) + '</code>';
        });
        remHtml = '<div class="camp14-rem-box">📍 待绿：' + remParts.join('；') + '</div>';
      }
      middleHtml =
        '<div class="camp14-task-prog-section">' +
          '<div class="camp14-task-stats-row">' +
            '<span><strong>🟢 实时绿标：' + ev.effectiveGreen + '/' + ev.target + ' 题 (' + ev.pct + '%)</strong></span>' +
            '<span class="camp14-stat-pills">' +
              '<span class="st-green">🟢已绿 ' + ev.green + '</span>' +
              '<span class="st-rem">⏳待绿 ' + ev.remaining + '</span>' +
            '</span>' +
          '</div>' +
          '<div class="camp14-mini-track"><div class="camp14-mini-fill" style="width:' + ev.pct + '%"></div></div>' +
          remHtml +
        '</div>';
    } else if (ev.mode === 'english_combo') {
      var subRows = (task.subItems || []).map(function (sub) {
        var cKey = task.id + ':' + sub.id;
        var isChk = Boolean(state.checked && state.checked[cKey]);
        return '<label class="camp14-subcheck-item' + (isChk ? ' is-checked' : '') + '">' +
          '<input type="checkbox" data-action="toggle-subcheck" data-key="' + escapeHtml(cKey) + '"' + (isChk ? ' checked' : '') + '>' +
          '<span>' + escapeHtml(sub.label) + '</span>' +
        '</label>';
      }).join('');
      middleHtml =
        '<div class="camp14-subchecks">' + subRows + '</div>' +
        '<div class="camp14-task-prog-section">' +
          '<div class="camp14-task-stats-row">' +
            '<span><strong>英语全天闭环：' + ev.doneCount + '/' + ev.target + ' 段 (' + ev.pct + '%)</strong></span>' +
          '</div>' +
          '<div class="camp14-mini-track"><div class="camp14-mini-fill" style="width:' + ev.pct + '%"></div></div>' +
        '</div>';
    } else {
      middleHtml =
        '<div class="camp14-task-prog-section">' +
          '<div class="camp14-task-stats-row">' +
            '<span><strong>打卡状态：' + (ev.isDone ? '✅ 已完成' : '⏳ 待执行') + '</strong></span>' +
            '<span>' + ev.pct + '%</span>' +
          '</div>' +
          '<div class="camp14-mini-track"><div class="camp14-mini-fill" style="width:' + ev.pct + '%"></div></div>' +
        '</div>';
    }

    var chipsHtml = (task.chapters || []).map(function (c) {
      return '<button type="button" class="camp14-jump-chip" data-action="jump-chapter" data-subject="' + escapeHtml(c.subjectId) + '" data-chapter="' + escapeHtml(c.chapterId) + '">🚀 ' + escapeHtml(c.label) + '</button>';
    }).join('');

    var extraAction = '';
    if (task.id.indexOf('_mock') !== -1) {
      extraAction = '<button type="button" class="camp14-btn elastic-btn" style="padding:3px 8px;font-size:11px;" data-action="open-elastic-modal">⚡ 记一套模拟卷</button>';
    }

    return '<article class="' + cardCls + '" data-task-id="' + escapeHtml(task.id) + '">' +
      '<div>' +
        '<div class="camp14-task-top">' +
          '<div class="camp14-task-kicker-row">' +
            '<span class="camp14-cat-badge ' + catCls + '">' + escapeHtml(task.catLabel) + '</span>' +
            '<span class="camp14-time-tag">' + escapeHtml(task.time) + '</span>' +
          '</div>' +
          '<label class="camp14-manual-toggle' + (ev.manualDone ? ' is-checked' : '') + '" title="若部分题已做未标或当日弹性调换，可直接勾选确认完成">' +
            '<input type="checkbox" data-action="toggle-manual-done" data-task="' + escapeHtml(task.id) + '"' + (ev.manualDone ? ' checked' : '') + '>' +
            '<span>' + (ev.mode === 'online_green' ? '已做完/免重标' : '完成打卡') + '</span>' +
          '</label>' +
        '</div>' +
        '<div class="camp14-task-title">' + escapeHtml(task.title) + '</div>' +
        '<div class="camp14-task-desc">' + escapeHtml(task.desc) + '</div>' +
      '</div>' +
      middleHtml +
      '<div class="camp14-task-footer">' +
        '<div class="camp14-jump-chips">' + chipsHtml + '</div>' +
        extraAction +
      '</div>' +
    '</article>';
  }

  function buildFivePillarsStripHtml() {
    var pillars = getFivePillarsStats();
    return '<div class="camp14-pillars-strip">' + pillars.map(function (p) {
      var done = p.remaining === 0;
      var deltaStr = p.delta > 0 ? ('+' + p.delta) : (p.delta < 0 ? String(p.delta) : '+0');
      return '<div class="camp14-pillar-card' + (done ? ' is-complete' : '') + '">' +
        '<div class="camp14-pillar-head">' +
          '<span>' + escapeHtml(p.name) + '</span>' +
          '<span>' + p.pct + '%</span>' +
        '</div>' +
        '<div class="camp14-mini-track"><div class="camp14-mini-fill" style="width:' + p.pct + '%"></div></div>' +
        '<div class="camp14-pillar-meta">' +
          '<span>🟢 ' + p.liveGreen + '/' + p.total + ' (剩' + p.remaining + ')</span>' +
          '<span class="camp14-pillar-delta">D' + p.targetDay + '目标 · ' + deltaStr + '</span>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  function buildElasticStripHtml(state, activeDay) {
    var todayMocks = (state.elasticMocks || []).filter(function (m) { return Number(m.day) === Number(activeDay); });
    var allCount = (state.elasticMocks || []).length;
    var chips = todayMocks.length > 0
      ? todayMocks.map(function (m) {
          var meta = m.durationMinutes + 'm' + (m.score ? (' · ' + m.score + '分') : '') + (m.replacedRoutine ? ' · 已弹性置换' : '');
          return '<span class="camp14-elastic-chip" title="' + escapeHtml(m.note || '') + '">' +
            '⚡ ' + escapeHtml(m.subject) + ' · ' + escapeHtml(m.paperName) + ' (' + escapeHtml(meta) + ')' +
            '<button type="button" data-action="del-elastic" data-id="' + escapeHtml(m.id) + '" title="删除此条">×</button>' +
          '</span>';
        }).join('')
      : '<span style="color:#92400e;">今日暂无弹性模拟卷记录（做张四、李四、超越卷或纸质851模拟卷时可随时登记，不打乱主账）</span>';

    return '<div class="camp14-elastic-strip">' +
      '<div class="camp14-elastic-chips"><strong>⚡ 弹性模拟卷/变动 (D' + activeDay + ' · 累计' + allCount + '套)：</strong>' + chips + '</div>' +
      '<button type="button" class="camp14-btn elastic-btn" data-action="open-elastic-modal">+ 记一套模拟卷/变动</button>' +
    '</div>';
  }

  function renderWorkbenchPanel() {
    var mainContent = document.querySelector('.main-content');
    if (!mainContent) return;

    var panel = document.getElementById('camp14WorkbenchPanel');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'camp14WorkbenchPanel';
      panel.className = 'camp14-workbench-panel';
      mainContent.insertBefore(panel, mainContent.firstChild);
      bindEvents(panel);
    }

    var state = loadState();
    var activeDay = getActiveDayNumber();
    var todayDay = getTodayCampDay();
    var dayObj = getDayObj(activeDay);
    var dayProg = evaluateDay(dayObj, state);
    var curSlot = getCurrentTimeSlotInfo(activeDay);
    var eve = isPreCampEve();

    panel.classList.toggle('is-collapsed', Boolean(state.collapsed));

    var dayOptions = CAMP14_DAYS.map(function (d) {
      return '<option value="' + d.day + '"' + (d.day === activeDay ? ' selected' : '') + '>' + escapeHtml(d.label) + '</option>';
    }).join('');

    var cardsHtml = (dayObj.tasks || []).map(function (t) {
      return buildTaskCardHtml(t, state);
    }).join('');

    var pct = dayProg.onlineTarget > 0 ? dayProg.onlinePct : dayProg.taskPct;

    panel.innerHTML =
      '<div class="camp14-wb-header">' +
        '<div class="camp14-wb-left">' +
          '<span class="camp14-fire-pill">' + (eve && activeDay === 1 ? '🚀 明日开营 D1' : '🔥 14天冲刺营') + '</span>' +
          '<div class="camp14-day-nav">' +
            '<button type="button" class="camp14-day-nav-btn" data-action="prev-day"' + (activeDay <= 1 ? ' disabled' : '') + '>◀</button>' +
            '<select class="camp14-day-select" data-action="select-day">' + dayOptions + '</select>' +
            '<button type="button" class="camp14-day-nav-btn" data-action="next-day"' + (activeDay >= 14 ? ' disabled' : '') + '>▶</button>' +
          '</div>' +
          (activeDay !== todayDay ? '<button type="button" class="camp14-btn" data-action="goto-today">📍 回到今日(D' + todayDay + ')</button>' : '') +
          (curSlot ? '<span class="camp14-now-slot-pill">⏰ 当前时段 ' + escapeHtml(curSlot.start + '–' + curSlot.end) + ' · ' + escapeHtml(curSlot.subject) + '</span>' : '') +
          '<span class="camp14-phase-tag">' + escapeHtml(dayObj.focus) + '</span>' +
        '</div>' +
        '<div class="camp14-wb-progress-wrap">' +
          '<div class="camp14-wb-progress-bar-box">' +
            '<div class="camp14-wb-progress-meta">' +
              '<span><strong>🟢 今日实时绿标：' + dayProg.onlineGreen + '/' + dayProg.onlineTarget + ' 题 (' + pct + '%)</strong> · 任务 ' + dayProg.doneTasks + '/' + dayProg.totalTasks + ' 项</span>' +
              '<strong>' + pct + '%</strong>' +
            '</div>' +
            '<div class="camp14-wb-progress-track"><div class="camp14-wb-progress-fill" style="width:' + pct + '%"></div></div>' +
          '</div>' +
        '</div>' +
        '<div class="camp14-wb-actions">' +
          '<button type="button" class="camp14-btn primary" data-action="open-modal" data-tab="all">🗓️ 14天全景表</button>' +
          '<button type="button" class="camp14-btn" data-action="open-modal" data-tab="pillars">📊 五大绿标总账</button>' +
          '<button type="button" class="camp14-btn" data-action="open-modal" data-tab="schedule">⏰ 05:40作息表</button>' +
          '<button type="button" class="camp14-btn report-btn" data-action="copy-report">📋 复制今日战报</button>' +
          '<button type="button" class="camp14-btn" data-action="toggle-collapse">' + (state.collapsed ? '展开 ▼' : '收起 ▲') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="camp14-wb-body">' +
        buildFivePillarsStripHtml() +
        buildElasticStripHtml(state, activeDay) +
        '<div class="camp14-tasks-grid">' + cardsHtml + '</div>' +
      '</div>';
  }

  function renderHomeOverviewCard() {
    var homeShell = document.querySelector('.home-shell');
    if (!homeShell) return;

    var card = document.getElementById('camp14HomeOverviewCard');
    if (!card) {
      card = document.createElement('section');
      card.id = 'camp14HomeOverviewCard';
      card.className = 'camp14-home-card';
      var hero = homeShell.querySelector('.home-hero') || homeShell.querySelector('#homeStudyOverview');
      if (hero && hero.nextSibling) {
        homeShell.insertBefore(card, hero.nextSibling);
      } else {
        homeShell.appendChild(card);
      }
      bindEvents(card);
    }

    var state = loadState();
    var activeDay = getActiveDayNumber();
    var dayObj = getDayObj(activeDay);
    var dayProg = evaluateDay(dayObj, state);
    var pct = dayProg.onlineTarget > 0 ? dayProg.onlinePct : dayProg.taskPct;

    card.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
          '<span class="camp14-fire-pill">🔥 14天考研冲刺营 · ' + escapeHtml(dayObj.label) + '</span>' +
          '<strong style="font-size:14px;color:#0f172a;">' + escapeHtml(dayObj.focus) + '</strong>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<span style="font-size:13px;font-weight:800;color:#ea580c;">🟢 今日绿标：' + dayProg.onlineGreen + '/' + dayProg.onlineTarget + ' (' + pct + '%) · 任务 ' + dayProg.doneTasks + '/' + dayProg.totalTasks + ' 项</span>' +
          '<button type="button" class="camp14-btn" data-action="open-modal" data-tab="all">🗓️ 14天全景指挥舱</button>' +
          '<a href="study.html" class="camp14-btn primary" style="text-decoration:none;">🚀 进入刷题工作台</a>' +
        '</div>' +
      '</div>' +
      '<div class="camp14-wb-progress-track" style="height:10px;margin-bottom:10px;">' +
        '<div class="camp14-wb-progress-fill" style="width:' + pct + '%"></div>' +
      '</div>' +
      buildFivePillarsStripHtml();
  }

  function copyDailyReport() {
    var state = loadState();
    var activeDay = getActiveDayNumber();
    var dayObj = getDayObj(activeDay);
    var dayProg = evaluateDay(dayObj, state);
    var pillars = getFivePillarsStats();
    var todayMocks = (state.elasticMocks || []).filter(function (m) { return Number(m.day) === Number(activeDay); });

    var lines = [
      '🔥【14天考研冲刺战报 · ' + dayObj.label + '】',
      '🎯 今日焦点：' + dayObj.focus,
      '📊 今日完成：绿标 ' + dayProg.onlineGreen + '/' + dayProg.onlineTarget + ' 题 (' + dayProg.onlinePct + '%) · 任务达标 ' + dayProg.doneTasks + '/' + dayProg.totalTasks + ' 项',
      '',
      '📋 今日逐项明细：'
    ];

    (dayObj.tasks || []).forEach(function (t, i) {
      var ev = evaluateTask(t, state);
      var mark = ev.isDone ? '✅' : '⏳';
      if (ev.mode === 'online_green') {
        lines.push((i + 1) + '. ' + mark + ' [' + t.catLabel + '] ' + t.title + ' → 🟢' + ev.effectiveGreen + '/' + ev.target + ' (' + ev.pct + '%)');
      } else {
        lines.push((i + 1) + '. ' + mark + ' [' + t.catLabel + '] ' + t.title + ' → ' + ev.pct + '%');
      }
    });

    lines.push('', '💎 五大核心绿标总盘（较 11.26 开营）：');
    pillars.forEach(function (p) {
      var deltaStr = p.delta >= 0 ? ('+' + p.delta) : String(p.delta);
      lines.push('- ' + p.name + '：' + p.liveGreen + '/' + p.total + ' (' + p.pct + '%，剩' + p.remaining + '题，' + deltaStr + ')');
    });

    if (todayMocks.length > 0) {
      lines.push('', '⚡ 今日弹性模拟卷/变动记录：');
      todayMocks.forEach(function (m) {
        lines.push('- [' + m.subject + '] ' + m.paperName + ' · ' + m.durationMinutes + 'm' + (m.score ? (' · 得分' + m.score) : '') + (m.note ? (' · ' + m.note) : ''));
      });
    }

    var text = lines.join('\n');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        showToast('✅ 今日战报已复制到剪贴板，可直接粘贴汇报！');
      }).catch(function () {
        window.prompt('复制以下战报内容：', text);
      });
    } else {
      window.prompt('复制以下战报内容：', text);
    }
    return text;
  }

  var _activeModalTab = 'all';

  function ensureModal() {
    var backdrop = document.getElementById('camp14ModalBackdrop');
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.id = 'camp14ModalBackdrop';
    backdrop.className = 'camp14-modal-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML =
      '<div class="camp14-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="camp14ModalTitle">' +
        '<div class="camp14-modal-header">' +
          '<div class="camp14-modal-title-wrap">' +
            '<h2 id="camp14ModalTitle">🔥 Kyson 14天考研冲刺全景指挥舱 (11.27 – 12.10)</h2>' +
            '<p>数学《邂逅》&真题14天全绿 · 851真题+波哥10天清零 · 05:40–00:40 铁血作息 · 弹性套卷实时同步</p>' +
          '</div>' +
          '<button type="button" class="camp14-modal-close" data-action="close-modal" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="camp14-modal-tabs" id="camp14ModalTabs"></div>' +
        '<div class="camp14-modal-body" id="camp14ModalBody"></div>' +
      '</div>';
    document.body.appendChild(backdrop);
    backdrop.addEventListener('click', function (ev) {
      if (ev.target === backdrop) backdrop.hidden = true;
    });
    bindEvents(backdrop);
    return backdrop;
  }

  function openCampModal(tab) {
    _activeModalTab = tab || _activeModalTab || 'all';
    var backdrop = ensureModal();
    backdrop.hidden = false;
    renderCampModalContent();
  }

  function renderCampModalContent() {
    var backdrop = document.getElementById('camp14ModalBackdrop');
    if (!backdrop || backdrop.hidden) return;
    var tabsEl = document.getElementById('camp14ModalTabs');
    var bodyEl = document.getElementById('camp14ModalBody');
    if (!tabsEl || !bodyEl) return;

    var tabs = [
      { id: 'all', label: '🗓️ 14天全景作战表' },
      { id: 'pillars', label: '📊 五大绿标总账' },
      { id: 'schedule', label: '⏰ 05:40–00:40 排班表 (815m)' },
      { id: 'elastic', label: '⚡ 弹性套卷记录' }
    ];

    tabsEl.innerHTML = tabs.map(function (t) {
      return '<button type="button" class="camp14-tab-btn' + (_activeModalTab === t.id ? ' active' : '') + '" data-action="switch-tab" data-tab="' + t.id + '">' + t.label + '</button>';
    }).join('');

    var state = loadState();
    var activeDay = getActiveDayNumber();

    if (_activeModalTab === 'all') {
      var rows = CAMP14_DAYS.map(function (d) {
        var prog = evaluateDay(d, state);
        var mathTasks = d.tasks.filter(function (t) { return t.cat === 'math'; }).map(function (t) { return t.title; }).join('<br>');
        var proTasks = d.tasks.filter(function (t) { return t.cat === 'major'; }).map(function (t) { return t.title; }).join('<br>');
        var polTask = (d.tasks.filter(function (t) { return t.cat === 'politics'; })[0] || {}).title || '';
        var engTask = (d.tasks.filter(function (t) { return t.cat === 'english'; })[0] || {}).title || '';
        return '<tr class="' + (d.day === activeDay ? 'is-active-day' : '') + '">' +
          '<td><strong>' + escapeHtml(d.label) + '</strong><br><button type="button" class="camp14-btn" style="margin-top:4px;padding:2px 7px;font-size:11px;" data-action="pick-day" data-day="' + d.day + '">切换当日</button></td>' +
          '<td>' + mathTasks + '</td>' +
          '<td>' + proTasks + '</td>' +
          '<td>' + escapeHtml(polTask) + '</td>' +
          '<td>' + escapeHtml(engTask) + '</td>' +
          '<td><strong>🟢 ' + prog.onlineGreen + '/' + prog.onlineTarget + ' (' + prog.onlinePct + '%)</strong><br>任务 ' + prog.doneTasks + '/' + prog.totalTasks + '</td>' +
        '</tr>';
      }).join('');
      bodyEl.innerHTML =
        '<div class="camp14-all-days-table-wrap">' +
          '<table class="camp14-all-days-table">' +
            '<thead><tr><th>日期</th><th>数学 (5h45m)</th><th>专业课851 (3h15m · D10清零)</th><th>政治 (1h20m)</th><th>英语 (2h50m)</th><th>进度</th></tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>' +
        '</div>';
    } else if (_activeModalTab === 'pillars') {
      var pillars = getFivePillarsStats();
      var pRows = pillars.map(function (p) {
        var deltaStr = p.delta >= 0 ? ('+' + p.delta) : String(p.delta);
        return '<tr>' +
          '<td><strong>' + escapeHtml(p.name) + '</strong></td>' +
          '<td>Day ' + p.targetDay + ' 清零</td>' +
          '<td>' + p.total + '</td>' +
          '<td>' + p.baselineGreen + '</td>' +
          '<td style="color:#059669;font-weight:800;">' + p.liveGreen + ' (' + p.pct + '%)</td>' +
          '<td style="color:#059669;font-weight:800;">' + deltaStr + '</td>' +
          '<td style="color:#d97706;">' + p.yellow + '</td>' +
          '<td style="color:#dc2626;">' + p.red + '</td>' +
          '<td>' + p.unmarked + '</td>' +
          '<td style="color:#c2410c;font-weight:800;">' + p.remaining + '</td>' +
        '</tr>';
      }).join('');
      bodyEl.innerHTML =
        '<p style="margin:0 0 12px;font-size:13px;color:#475569;">以下数据实时读取题库 <code>localStorage</code>（绿标 = 精通 <code>proficient</code> + 熟练 <code>familiar</code>），并与 <code>2026-11-26</code> 备份底账对比净增长。</p>' +
        '<div class="camp14-all-days-table-wrap">' +
          '<table class="camp14-all-days-table">' +
            '<thead><tr><th>核心模块</th><th>清零节点</th><th>总题数</th><th>11.26底账绿</th><th>当前实时绿</th><th>净增</th><th>🟡模糊</th><th>🔴不会</th><th>⚪未标</th><th>🎯待绿余量</th></tr></thead>' +
            '<tbody>' + pRows + '</tbody>' +
          '</table>' +
        '</div>';
    } else if (_activeModalTab === 'schedule') {
      var sched = window.KaoyanCamp14Schedule ? window.KaoyanCamp14Schedule.scheduleForDay(activeDay) : null;
      var curSlot = getCurrentTimeSlotInfo(activeDay);
      if (!sched) {
        bodyEl.innerHTML = '<p>作息模块未加载</p>';
        return;
      }
      var mins = sched.subjectMinutes;
      var slotHtml = sched.slots.map(function (sl) {
        var isNow = curSlot && curSlot.start === sl.start && curSlot.end === sl.end;
        return '<div class="camp14-slot-card' + (isNow ? ' is-now' : '') + '">' +
          '<div class="camp14-slot-time">' + escapeHtml(sl.start + '–' + sl.end) + '<br><span style="font-size:11px;color:#64748b;">' + sl.minutes + 'm · ' + escapeHtml(sl.subject) + '</span></div>' +
          '<div style="font-size:12.5px;font-weight:700;color:#0f172a;line-height:1.4;">' + escapeHtml(sl.label) + (sl.study ? ' <span style="color:#059669;font-size:11px;">[学习计时]</span>' : ' <span style="color:#64748b;font-size:11px;">[生活/睡眠]</span>') + '</div>' +
        '</div>';
      }).join('');
      bodyEl.innerHTML =
        '<div style="margin-bottom:12px;padding:10px 14px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;font-size:12.5px;color:#1e3a8a;font-weight:700;">' +
          '📊 Day ' + activeDay + ' 全天净学习+复盘：' + sched.scheduledStudyMinutes + ' 分钟 (13h35m) ｜ 数学 ' + mins['数学'] + 'm · 专业课851 ' + mins['专业课'] + 'm · 英语 ' + mins['英语'] + 'm · 政治 ' + mins['政治'] + 'm · 睡前冥想复盘 ' + mins['复盘'] + 'm ｜ 睡眠 5h50m (午睡50m+夜眠5h)' +
        '</div>' +
        '<div class="camp14-schedule-list">' + slotHtml + '</div>';
    } else if (_activeModalTab === 'elastic') {
      var mocks = state.elasticMocks || [];
      var mRows = mocks.length > 0
        ? mocks.map(function (m) {
            return '<tr>' +
              '<td>Day ' + m.day + '<br><span style="font-size:11px;color:#64748b;">' + escapeHtml(m.date || '') + '</span></td>' +
              '<td><strong>' + escapeHtml(m.subject) + '</strong></td>' +
              '<td>' + escapeHtml(m.paperName) + '</td>' +
              '<td>' + m.durationMinutes + ' 分钟</td>' +
              '<td>' + escapeHtml(m.score || '未填') + '</td>' +
              '<td>' + (m.replacedRoutine ? '✅ 已弹性置换' : '加练') + '</td>' +
              '<td>' + escapeHtml(m.note || '') + '</td>' +
              '<td><button type="button" class="camp14-btn" data-action="del-elastic" data-id="' + escapeHtml(m.id) + '">删除</button></td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:24px;">暂无模拟卷/弹性变动记录，点击上方按钮随时登记张四、李四、超越卷或手头851模拟卷！</td></tr>';
      bodyEl.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;flex-wrap:wrap;">' +
          '<span style="font-size:13px;color:#475569;">用于记录题库外的 <strong>张宇四套卷 / 李林四套卷 / 合工大超越卷 / 手头851模拟卷</strong> 或每日临时计划弹性变动。</span>' +
          '<button type="button" class="camp14-btn elastic-btn" data-action="open-elastic-modal">+ 记一套模拟卷/变动</button>' +
        '</div>' +
        '<div class="camp14-all-days-table-wrap">' +
          '<table class="camp14-all-days-table">' +
            '<thead><tr><th>学习日</th><th>科目</th><th>套卷/变动名称</th><th>用时</th><th>得分</th><th>置换状态</th><th>错因与复盘备注</th><th>操作</th></tr></thead>' +
            '<tbody>' + mRows + '</tbody>' +
          '</table>' +
        '</div>';
    }
  }

  function openElasticModal() {
    var backdrop = document.getElementById('camp14ElasticModalBackdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'camp14ElasticModalBackdrop';
      backdrop.className = 'camp14-modal-backdrop';
      backdrop.innerHTML =
        '<div class="camp14-modal-dialog is-narrow" role="dialog" aria-modal="true">' +
          '<div class="camp14-modal-header">' +
            '<div class="camp14-modal-title-wrap">' +
              '<h2>⚡ 弹性模拟卷 / 计划变动登记</h2>' +
              '<p>随时记录张四、李四、超越卷、手头851模拟卷或临时安排调整</p>' +
            '</div>' +
            '<button type="button" class="camp14-modal-close" data-action="close-elastic-modal">×</button>' +
          '</div>' +
          '<div class="camp14-modal-body">' +
            '<div class="camp14-form-group"><label>归属学习日</label><select id="camp14ElDay" class="camp14-form-control"></select></div>' +
            '<div class="camp14-form-group"><label>科目类别</label><select id="camp14ElSubj" class="camp14-form-control"><option value="数学模拟卷">数学模拟卷</option><option value="851专业课模拟卷">851专业课模拟卷</option><option value="政治模拟卷">政治模拟卷</option><option value="计划弹性调整">计划弹性调整</option></select></div>' +
            '<div class="camp14-form-group">' +
              '<label>套卷名称 / 变动内容（点下方标签快速填入）</label>' +
              '<input id="camp14ElName" class="camp14-form-control" placeholder="例如：张宇四套卷 · 第1套 或 手头851模拟卷(1)">' +
              '<div class="camp14-quick-tags">' +
                '<button type="button" class="camp14-quick-tag" data-fill="张宇四套卷 · 第1套">张宇四套卷</button>' +
                '<button type="button" class="camp14-quick-tag" data-fill="李林四套卷 · 第1套">李林四套卷</button>' +
                '<button type="button" class="camp14-quick-tag" data-fill="合工大超越卷 · 第1套">超越卷</button>' +
                '<button type="button" class="camp14-quick-tag" data-fill="手头851模拟卷 · 第1套">手头851模拟卷</button>' +
                '<button type="button" class="camp14-quick-tag" data-fill="张宇八套卷">张宇八套卷</button>' +
                '<button type="button" class="camp14-quick-tag" data-fill="李林六套卷">李林六套卷</button>' +
              '</div>' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
              '<div class="camp14-form-group"><label>耗时（分钟）</label><input id="camp14ElDur" type="number" class="camp14-form-control" value="180"></div>' +
              '<div class="camp14-form-group"><label>得分 / 估分</label><input id="camp14ElScore" class="camp14-form-control" placeholder="如 118 / 150"></div>' +
            '</div>' +
            '<div class="camp14-form-group"><label>错题与复盘摘要</label><textarea id="camp14ElNote" class="camp14-form-control" rows="2" placeholder="记录卡壳题型、计算失误或后续顺延安排"></textarea></div>' +
            '<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:700;color:#334155;margin-bottom:14px;cursor:pointer;">' +
              '<input id="camp14ElReplace" type="checkbox" checked style="accent-color:#ea580c;">' +
              '<span>今日以此套卷弹性置换部分常规题库任务</span>' +
            '</label>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
              '<button type="button" class="camp14-btn" data-action="close-elastic-modal">取消</button>' +
              '<button type="button" class="camp14-btn elastic-btn" data-action="save-elastic-modal">✅ 保存登记</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', function (ev) {
        if (ev.target === backdrop) backdrop.hidden = true;
        var fillBtn = ev.target.closest('.camp14-quick-tag');
        if (fillBtn) {
          document.getElementById('camp14ElName').value = fillBtn.getAttribute('data-fill') || '';
        }
      });
      bindEvents(backdrop);
    }

    var daySel = document.getElementById('camp14ElDay');
    var activeDay = getActiveDayNumber();
    if (daySel) {
      daySel.innerHTML = CAMP14_DAYS.map(function (d) {
        return '<option value="' + d.day + '"' + (d.day === activeDay ? ' selected' : '') + '>' + escapeHtml(d.label) + '</option>';
      }).join('');
    }
    backdrop.hidden = false;
  }

  function bindEvents(container) {
    if (!container || container._camp14Bound) return;
    container._camp14Bound = true;

    container.addEventListener('change', function (ev) {
      var target = ev.target;
      var action = target.getAttribute('data-action');
      if (!action) return;

      var st = loadState();
      if (action === 'select-day') {
        st.selectedDay = Number(target.value) || 1;
        saveState(st);
        renderAll();
      } else if (action === 'toggle-manual-done') {
        var tid = target.getAttribute('data-task');
        if (target.checked) st.manualDone[tid] = true;
        else delete st.manualDone[tid];
        saveState(st);
        renderAll();
      } else if (action === 'toggle-subcheck') {
        var key = target.getAttribute('data-key');
        if (target.checked) st.checked[key] = true;
        else delete st.checked[key];
        saveState(st);
        renderAll();
      }
    });

    container.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');

      var st = loadState();
      if (action === 'prev-day') {
        st.selectedDay = Math.max(1, getActiveDayNumber() - 1);
        saveState(st);
        renderAll();
      } else if (action === 'next-day') {
        st.selectedDay = Math.min(14, getActiveDayNumber() + 1);
        saveState(st);
        renderAll();
      } else if (action === 'goto-today') {
        st.selectedDay = null;
        saveState(st);
        renderAll();
      } else if (action === 'toggle-collapse') {
        st.collapsed = !st.collapsed;
        saveState(st);
        renderAll();
      } else if (action === 'open-modal') {
        openCampModal(btn.getAttribute('data-tab') || 'all');
      } else if (action === 'close-modal') {
        var m = document.getElementById('camp14ModalBackdrop');
        if (m) m.hidden = true;
      } else if (action === 'switch-tab') {
        _activeModalTab = btn.getAttribute('data-tab') || 'all';
        renderCampModalContent();
      } else if (action === 'pick-day') {
        st.selectedDay = Number(btn.getAttribute('data-day')) || 1;
        saveState(st);
        var modal = document.getElementById('camp14ModalBackdrop');
        if (modal) modal.hidden = true;
        renderAll();
      } else if (action === 'jump-chapter') {
        jumpToChapter(btn.getAttribute('data-subject'), btn.getAttribute('data-chapter'));
      } else if (action === 'copy-report') {
        copyDailyReport();
      } else if (action === 'open-elastic-modal') {
        openElasticModal();
      } else if (action === 'close-elastic-modal') {
        var em = document.getElementById('camp14ElasticModalBackdrop');
        if (em) em.hidden = true;
      } else if (action === 'save-elastic-modal') {
        addElasticMock({
          day: document.getElementById('camp14ElDay').value,
          subject: document.getElementById('camp14ElSubj').value,
          paperName: document.getElementById('camp14ElName').value,
          durationMinutes: document.getElementById('camp14ElDur').value,
          score: document.getElementById('camp14ElScore').value,
          note: document.getElementById('camp14ElNote').value,
          replacedRoutine: document.getElementById('camp14ElReplace').checked
        });
        var em2 = document.getElementById('camp14ElasticModalBackdrop');
        if (em2) em2.hidden = true;
        showToast('✅ 已记录弹性模拟卷/变动！');
      } else if (action === 'del-elastic') {
        removeElasticMock(btn.getAttribute('data-id'));
      }
    });
  }

  function renderAll() {
    ensureCampDailyGoals();
    var state = loadState();
    var activeDay = getActiveDayNumber();
    var dayObj = getDayObj(activeDay);
    var dayProg = evaluateDay(dayObj, state);

    enhanceHeaderDailyGoalButton(dayObj, dayProg);
    renderWorkbenchPanel();
    renderHomeOverviewCard();
    renderCampModalContent();
  }

  function hookStudyAnalyticsSafely() {
    var analytics = window.StudyAnalytics;
    if (!analytics || analytics._camp14Wrapped) return;

    if (typeof analytics.recordStatus === 'function') {
      var origRecord = analytics.recordStatus;
      analytics.recordStatus = function () {
        var res = origRecord.apply(this, arguments);
        try { renderAll(); } catch (e) {}
        return res;
      };
    }

    if (typeof analytics.render === 'function') {
      var origRender = analytics.render;
      analytics.render = function () {
        var res = origRender.apply(this, arguments);
        try {
          var state = loadState();
          var dayObj = getDayObj(getActiveDayNumber());
          enhanceHeaderDailyGoalButton(dayObj, evaluateDay(dayObj, state));
        } catch (e) {}
        return res;
      };
    }
    analytics._camp14Wrapped = true;
  }

  function init() {
    hookStudyAnalyticsSafely();
    renderAll();
    window.addEventListener('storage', function () {
      renderAll();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.KaoyanCamp14 = {
    render: renderAll,
    openModal: openCampModal,
    openElasticModal: openElasticModal,
    getDays: function () { return CAMP14_DAYS; },
    getDayObj: getDayObj,
    getTodayDay: getTodayCampDay,
    getActiveDay: getActiveDayNumber,
    evaluateTask: evaluateTask,
    evaluateDay: evaluateDay,
    getFivePillarsStats: getFivePillarsStats,
    addElasticMock: addElasticMock,
    removeElasticMock: removeElasticMock,
    copyDailyReport: copyDailyReport,
    getStateKey: stateStorageKey,
    loadState: loadState,
    saveState: saveState
  };
})();

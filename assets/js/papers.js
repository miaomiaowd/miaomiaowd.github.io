/* ============================================================
   试卷数据 —— 林嘉潼大帝 · 试卷模块
   ------------------------------------------------------------
   一份试卷 = 一个 { }，可按 subject / level 扩展。
     id       编号 'PP-01'
     title    试卷标题
     subject  科目
     level    'junior' | 'senior' | 'college'
     kind     '模拟卷' | '真题' | '单元卷' …
     author   命题人
     duration 考试时长
     score    分值说明
     date     上传日期 'YYYY-MM-DD'
     note     一句话说明
     files    试卷文件（题目版 / 答案版），每项 { label, file, pages, size }
   ============================================================ */

const PAPERS = [
  {
    id: 'PP-01',
    title: '概率论 期末考试模拟试卷',
    subject: '概率论',
    level: 'college',
    kind: '模拟卷',
    author: '命题人：朕',
    duration: '120 分钟',
    score: '卷面 120 分（一至七题 100 分＋附加题 20 分，总分以 100 分为上限）',
    date: '2026-12-01',
    note: '零（默写 6 小问，答错倒扣 100 分）＋填空 10 小问＋六道大题＋附加题；答案版含 23 页完整推导。',
    files: [
      { label: '题目版', file: 'assets/pdf/probability-final-mock.pdf', pages: 5, size: '0.14 MB' },
      { label: '答案版', file: 'assets/pdf/probability-final-mock-solutions.pdf', pages: 23, size: '0.29 MB' }
    ]
  },
  {
    id: "PP-02",
    title: "一张极其美妙的试卷（中考范围）",
    subject: "初中数学",
    level: "junior",
    kind: "模拟卷",
    author: "命题人：林嘉潼大帝",
    duration: "120 分钟",
    score: "满分 150 分（8 单选 ×5 ＋ 3 多选 ×6 ＋ 3 填空 ＋ 5 解答，解答题 13/15/17/32 分）",
    date: "2026-12-01",
    note: "全卷 18 小题，中考范围：全等与相似、内切外接圆与海伦公式、抛物线综合、旋转与尺规作图、动点最值。",
    files: [
      { label: "试卷（题目版）", file: "assets/pdf/chuzhong-meimiao-exam.pdf", pages: 4, size: "0.44 MB" }
    ]
  },
  {
    id: 'PP-03',
    title: '妙卷',
    subject: '初中数学',
    level: 'junior',
    kind: '难题集',
    author: '命题人：林嘉潼大帝',
    duration: '未限时',
    score: '六道大题，30 / 10 / 10 / 18 / 12 / 20（＋附加 10）分',
    date: '2026-12-01',
    note: '正方形 45° 与垂心轨迹（双曲线）、四边形角度反求、梅阿姨问题（含「快秒/乱搞/乱整」三问）、线段最值、奇妙点定义题。',
    files: [
      { label: '试卷', file: 'assets/pdf/miao-juan.pdf', pages: 2, size: '0.28 MB' }
    ]
  },
  {
    id: 'PP-04',
    title: '朕的妙卷',
    subject: '初中数学',
    level: 'junior',
    kind: '模拟卷',
    author: '命题人：朕',
    duration: '120 分钟',
    score: '满分 150 分（10 选择 ×4 分 ＋ 填空 ＋ 解答，共 23 题）',
    date: '2026-12-01',
    note: '考察除圆以外的初中几何与函数，卷首规定"魏教授务必在 120 分钟内完成，答案拍照上交"。',
    files: [
      { label: '试卷', file: 'assets/pdf/zhen-de-miao-juan.pdf', pages: 4, size: '0.43 MB' }
    ]
  },
  {
    id: 'PP-05',
    title: '概率论期末考试（最终版）',
    subject: '概率论',
    level: 'college',
    kind: '期末卷',
    author: '命题人：朕',
    duration: '120 分钟',
    score: '卷面 120 分（一至七题 100 分 ＋ 附加题 20 分），计入总分以 100 为上限',
    date: '2026-12-02',
    note: '含「零、默写题」（答错倒扣 100 分）、十道填空、七道大题与一道附加题；卷末附《沁园春》考点词。',
    files: [
      { label: '题目版', file: 'assets/pdf/prob-exam-final.pdf', pages: 6, size: '0.15 MB' },
      { label: '含答案版', file: 'assets/pdf/prob-exam-final-solutions.pdf', pages: 24, size: '0.30 MB' }
    ]
  }
];

const PAPERS_SORTED = PAPERS.slice().sort(function (a, b) {
  return a.date < b.date ? 1 : -1;
});

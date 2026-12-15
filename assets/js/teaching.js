/* ============================================================
   教学文档 —— 林嘉潼大帝
   ------------------------------------------------------------
   三个分组，各自需要输入密钥才能展开文档列表。
   密钥只存 SHA-256 哈希，源码里看不到明文。

   加文档：把 PDF 放进 assets/pdf/teaching/，然后在对应组的 docs 里加一条：
     { title, file, pages, size, date, note }
   ============================================================ */

const TEACHING = [
  {
    key: 'junior',
    name: '初中教学',
    accent: '#1b3a5f',
    desc: '初中数学备课资料：几何、代数、函数与中考专题。',
    keyHash: '95aaf403079ea9aa4f7961494bac12d971d4e5f68393457ffb2e40e975b35499',
    hint: '密钥由我发放',
    docs: []
  },
  {
    key: 'senior',
    name: '高中教学',
    accent: '#0f5f5b',
    desc: '高中数学备课资料：解析几何、导数、数列与概率统计。',
    keyHash: '57ea0d63259008d778433a589e8c911a74be4261a2b48d464f5c394a00377962',
    hint: '密钥由我发放',
    docs: [
      {
        title: '胡吃海喝胡教授解析几何横扫讲义',
        file: 'assets/pdf/teaching/gaozhong-jiexi-jihe.pdf',
        pages: 250,
        size: '1.22 MB',
        date: '2026-12-01',
        note: '零～六章：三角函数基础、直线、圆（含阿氏圆与米勒圆）、椭圆（四大定义与蒙日圆）、双曲线（内准圆）、曲线系。'
      }
    ]
  },
  {
    key: 'college',
    name: '大学教学',
    accent: '#6d2a3c',
    desc: '大学数学备课资料：数学分析、高等代数与概率论。',
    keyHash: 'e93621ad33cd7a4d30cc9185b4feb78cebdec95a5d2f5ed9dbf09984c3f16858',
    hint: '密钥由我发放',
    docs: []
  }
];

# 林嘉潼大帝 · 数学题库

个人数学站点，分**三个模块**：刷题、知识点、试卷。

- 纯静态页面（HTML + CSS + 原生 JS），无需构建
- 公式由 **KaTeX** 渲染，已本地打包在 `assets/vendor/katex/`，断网/CDN 被墙也能正常排版

## 三个模块

| 页面 | 模块 | 内容 |
|---|---|---|
| `problems.html` | 刷题 | 按「层次 · 科目」拆开的题目，可筛选、搜索，每题带答案与完整解析 |
| `notes.html` | 知识点 | 按章节整理的知识点笔记（定义、公式、易错点），一章一折叠 |
| `papers.html` | 试卷 | 完整试卷 PDF，题目版与答案版成对，可在线阅读或下载 |

## 目录结构

```
.
├── index.html            首页（三模块入口、每日一题、最新收录、关于）
├── problems.html         刷题模块
├── notes.html            知识点模块
├── papers.html           试卷模块
├── assets/
│   ├── css/style.css     全部样式
│   ├── js/problems.js    ★ 题库数据
│   ├── js/notes.js       ★ 知识点数据
│   ├── js/papers.js      ★ 试卷数据
│   ├── js/app.js         渲染逻辑（三个模块共用）
│   ├── pdf/              试卷 PDF 放这里
│   ├── vendor/katex/     本地公式库（含 woff2 字体）
│   ├── avatar.jpg        头像
│   └── favicon.svg       站点图标
└── README.md
```

## 怎么加一道题

编辑 `assets/js/problems.js`，在 `PROBLEMS` 数组里复制一段：

```js
{
  id: 'PR-24',                     // 编号
  level: 'college',                // junior | senior | college
  subject: '概率论',                // 科目（决定筛选标签"大学 · 概率论"）
  title: '题目标题',
  tags: ['知识点1', '知识点2'],
  difficulty: 3,                   // 1–5
  source: '出处',
  added: '2026-12-01',
  paper: { file: 'assets/pdf/xxx.pdf', page: 7 },   // 可选：指向答案版页码
  question: r`题干，行内 $x^2$，独立公式 $$x^2+y^2=1$$`,
  answer: r`答案`,
  solution: r`解析。空一行分段，**两星号**加粗，| 开头可写表格`
}
```

注意：公式写在 `r\`...\`` 里（`String.raw`），反斜杠不用转义；**不要写 `${\rm ...}`**（`${` 会被当成模板变量），改用 `$\text{...}$`。

## 怎么加一章知识点

编辑 `assets/js/notes.js`，在 `NOTES` 数组里追加：

```js
{
  no: '08',
  subject: '概率论',
  title: '章标题',
  tags: ['标签'],
  summary: '一句话说明',
  body: String.raw`正文，支持 $公式$、**加粗**、| 表格 |、> 引用`
}
```

## 怎么加一份试卷

1. 把 PDF 放进 `assets/pdf/`（建议英文文件名）
2. 在 `assets/js/papers.js` 的 `PAPERS` 数组里加一条，`files` 里列题目版与答案版：

```js
{
  id: 'PP-02',
  title: '高等数学 期末模拟卷',
  subject: '高等数学',
  level: 'college',
  kind: '模拟卷',
  author: '命题人：朕',
  duration: '120 分钟',
  score: '卷面 100 分',
  date: '2026-12-05',
  note: '一句话说明',
  files: [
    { label: '题目版', file: 'assets/pdf/xxx.pdf', pages: 5, size: '0.14 MB' },
    { label: '答案版', file: 'assets/pdf/xxx-solutions.pdf', pages: 23, size: '0.29 MB' }
  ]
}
```

## 本地预览

直接双击 `index.html` 即可。若公式不显示，用本地服务器：

```bash
python -m http.server 8000
# 访问 http://localhost:8000
```

## 公式渲染

KaTeX 已打包在 `assets/vendor/katex/`（样式 + 主程序 + `contrib/auto-render.min.js` + 20 个 woff2 字体，约 0.6 MB）。加载时**优先用本地文件**，本地缺失才回退 jsdelivr / unpkg。

升级版本：从 `https://registry.npmjs.org/katex/-/katex-<版本>.tgz` 解压，把 `dist/katex.min.css`、`dist/katex.min.js`、`dist/contrib/auto-render.min.js`、`dist/fonts/*.woff2` 覆盖进去（保持 `contrib/`、`fonts/` 两级目录）。

## 许可

题目与解析版权归林嘉潼所有，欢迎个人学习使用，转载请注明出处。


## 教学文档模块（需密钥）

`teaching.html` 分初中 / 高中 / 大学三组，每组各自的密钥才能展开文档列表。

- 密钥只以 **SHA-256 哈希** 存在 `assets/js/teaching.js` 的 `keyHash` 字段，源码里看不到明文；
- 解锁状态存 `sessionStorage`，刷新不掉、关掉浏览器失效；
- 换密钥：把新密钥的 SHA-256（小写十六进制）填进 `keyHash`。

```bash
node -e "console.log(require(crypto).createHash(sha256).update(新密钥).digest(hex))"
```

**重要**：这是纯静态站点，密钥只能拦住"随手翻看"的人——文件本身仍然放在公开目录，懂技术的人可以直接取到。
真要保密，得用需要服务端校验的方案，或把文件放到私有网盘。

## 插图

几何图都是矢量 SVG，放在 `assets/figures/`，由 `work/figs.py`（工作区里，不在站点内）用坐标计算生成。

在知识点/题目正文里插图用：

```
![图片路径](图注)
```

例如 `![assets/figures/ellipse.svg](椭圆的两个焦点)`，渲染成带图注的 figure。

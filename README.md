# 林嘉潼 · 数学题库

个人数学题目网站：初中题、高中题、大学题，每道题附答案与完整解析。

- 站点：https://linjiatong.github.io/
- 纯静态页面（HTML + CSS + 原生 JS），无需构建，直接由 GitHub Pages 托管
- 数学公式由 KaTeX 渲染（从 CDN 加载）

## 目录结构

```
.
├── index.html           首页（简介、分类入口、每日一题、最新添加）
├── junior.html          初中题
├── senior.html          高中题
├── college.html         大学题
├── assets/
│   ├── css/style.css    全部样式
│   ├── js/problems.js   ★ 题库数据（加题只需改这个文件）
│   ├── js/app.js        渲染逻辑
│   └── favicon.svg      站点图标
└── README.md
```

## 怎么加一道新题

打开 `assets/js/problems.js`，在 `PROBLEMS` 数组的对应分类里复制一段、改内容即可：

```js
{
  id: 'S-08',                    // 编号：初中 J-xx / 高中 S-xx / 大学 C-xx
  level: 'senior',               // junior | senior | college
  title: '题目标题',
  tags: ['知识点1', '知识点2'],   // 页面上的筛选标签
  difficulty: 3,                 // 难度 1–5
  source: '自编 · 2026',
  added: '2026-12-01',           // 收录日期，首页"最新添加"按它排序
  question: r`题干，行内公式写 $x^2$，独立公式写 $$x^2+y^2=1$$`,
  answer: r`答案`,
  solution: r`解析。空一行表示分段，**两个星号**表示加粗。`
}
```

注意：

1. 公式写在 `r\`...\`` 里（`String.raw`），LaTeX 的反斜杠不需要转义。
2. 不要写 `${\rm ...}` 这种紧邻花括号的写法，`${` 会被当成模板变量；请用 `$\text{...}$`。
3. 答案或解析可以留空字符串，页面会自动隐藏"查看解析"按钮。

## 本地预览

直接双击 `index.html` 即可（KaTeX 需要联网从 CDN 加载）。
如果公式没出来，用本地服务器打开：

```bash
python -m http.server 8000
# 然后访问 http://localhost:8000
```

## 部署

1. 仓库名必须为 `<你的GitHub用户名>.github.io`，Pages 才会挂在根路径。
2. Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`，目录 `/ (root)`。
3. 保存后等 1–2 分钟，访问 `https://<用户名>.github.io/`。

## 许可

题目与解析版权归林嘉潼所有，欢迎个人学习使用，转载请注明出处。

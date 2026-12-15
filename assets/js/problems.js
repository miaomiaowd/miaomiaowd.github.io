/* ============================================================
   题库数据 —— 林嘉潼大帝 · 刷题模块
   ------------------------------------------------------------
   字段：
     id        题目编号
     level     'junior' | 'senior' | 'college'
     subject   科目，例如 '概率论'
     title     标题
     tags      [ '知识点', ... ]
     difficulty 1–5
     source    出处
     added     收录日期（最新添加按它排序）
     paper     关联试卷（可选）：{ file, page } 指向答案版 PDF 的页码
     question  题干，$...$ 行内公式，$$...$$ 独立公式
     answer    答案
     solution  解析，空行分段，**加粗**
   ============================================================ */

const r = String.raw;

const LEVELS = {
  junior: { key: 'junior', name: '初中', full: '初中数学', roman: 'Ⅰ', accent: '#1b3a5f', tagline: '中考与竞赛基础', desc: '代数变形、方程与不等式、函数初步、平面几何与数论入门。' },
  senior: { key: 'senior', name: '高中', full: '高中数学', roman: 'Ⅱ', accent: '#0f5f5b', tagline: '高考与强基', desc: '数列、不等式、导数、解析几何、概率统计与立体几何。' },
  college: { key: 'college', name: '大学', full: '大学数学', roman: 'Ⅲ', accent: '#6d2a3c', tagline: '数学分析与代数', desc: '极限、积分、级数、线性代数、多元微积分与概率论。' }
};

/* 科目登记：新增科目在这里加一项 */
const SUBJECTS = {
  '概率论': { level: 'college', name: '概率论', desc: '随机事件与概率、随机变量、数字特征、极限定理与数理统计。' }
};

const PROBLEMS = [

  /* ================== 零、默写题（6 小问） ================== */
  {
    id: 'PR-01',
    level: 'college',
    subject: '概率论',
    title: '默写：林德伯格条件',
    tags: ['极限定理', '默写'],
    difficulty: 2,
    source: '概率论期末模拟试卷 · 命题人：朕',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 1 },
    question: r`设三角阵列 $\{X_{nk},\,1\le k\le n,\,n\ge 1\}$ 满足各 $X_{nk}$ 关于 $k$ 相互独立，$EX_{nk}=0$，$\sigma_{nk}^2=\operatorname{Var}X_{nk}=EX_{nk}^2$，$s_n^2=\sum_{k=1}^{n}\sigma_{nk}^2$。

默写**林德伯格（Lindeberg）条件**。`,
    answer: r`对任意 $\varepsilon>0$，有
$$\frac{1}{s_n^2}\sum_{k=1}^{n}E\left[X_{nk}^2\,\mathbf{1}\{|X_{nk}|>\varepsilon s_n\}\right]\longrightarrow 0\qquad (n\to\infty).$$`,
    solution: r`**标准表述**：若对任意 $\varepsilon>0$ 有
$$\frac{1}{s_n^2}\sum_{k=1}^{n}E\left[X_{nk}^{2}\mathbf{1}\{|X_{nk}|>\varepsilon s_n\}\right]\longrightarrow 0\qquad(n\to\infty),$$
则称 $\{X_{nk}\}$ 满足 Lindeberg 条件。

**条件在说什么**：把每个 $X_{nk}$ 中"绝对值超过 $\varepsilon s_n$"的大值部分截掉，剩下的偏差相对总方差 $s_n^2$ 可以忽略；也就是说，没有任何一项能在总波动中占主导。这是"一致渐近可忽略性"的精确写法。

**用法要点**：它的价值在于与 Feller 条件配对，构成充要刻画——
$$\text{Lindeberg 条件成立}\iff\text{Feller 条件成立且}\ \frac{S_n}{s_n}\xrightarrow{d}N(0,1).$$
验证时通常先算 $s_n^2$，再把示性函数里的阈值写成 $\varepsilon s_n$，用控制收敛或 Markov 不等式把和式压到 $0$。`
  },
  {
    id: 'PR-02',
    level: 'college',
    subject: '概率论',
    title: '默写：费勒条件',
    tags: ['极限定理', '默写'],
    difficulty: 2,
    source: '概率论期末模拟试卷 · 命题人：朕',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 1 },
    question: r`设三角阵列 $\{X_{nk},\,1\le k\le n,\,n\ge 1\}$ 满足各 $X_{nk}$ 关于 $k$ 相互独立，$EX_{nk}=0$，$\sigma_{nk}^2=\operatorname{Var}X_{nk}=EX_{nk}^2$，$s_n^2=\sum_{k=1}^{n}\sigma_{nk}^2$。

默写**费勒（Feller）条件**。`,
    answer: r`$$\max_{1\le k\le n}\frac{\sigma_{nk}^2}{s_n^2}\longrightarrow 0\qquad(n\to\infty).$$`,
    solution: r`**标准表述**：
$$\max_{1\le k\le n}\frac{\sigma_{nk}^{2}}{s_{n}^{2}}\longrightarrow 0\qquad(n\to\infty),$$
即每一项的方差在总方差中所占比例都趋于零，每一项渐近可忽略。

**推论**：由 Feller 条件可推出
$$\max_{k}P\left(|X_{nk}|>\varepsilon s_n\right)\longrightarrow 0,$$
即每一项"大到不可忽略"的概率趋于零。

**与 Lindeberg 的分工**：Lindeberg 管"尾巴小"（大值部分可忽略），Feller 管"没有单项称霸"。后者弱于前者，但中心极限定理的等价刻画中两者必须同时出现：
$$\text{Lindeberg}\iff\left(\text{Feller 且}\ \frac{S_n}{s_n}\xrightarrow{d}N(0,1)\right).$$`
  },
  {
    id: 'PR-03',
    level: 'college',
    subject: '概率论',
    title: '默写：李雅普诺夫定理',
    tags: ['极限定理', '默写'],
    difficulty: 3,
    source: '概率论期末模拟试卷 · 命题人：朕',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 2 },
    question: r`默写**李雅普诺夫（Lyapunov）定理**，并写出最常用的 $\delta=1$ 特例。`,
    answer: r`若存在 $\delta>0$ 使 Lyapunov 条件
$$\frac{1}{s_n^{2+\delta}}\sum_{k=1}^{n}E|X_{nk}|^{2+\delta}\longrightarrow 0$$
成立，则 $\dfrac{1}{s_n}\sum_{k=1}^{n}X_{nk}\xrightarrow{d}N(0,1)$。`,
    solution: r`**标准表述**：若存在某个 $\delta>0$ 使得
$$\frac{1}{s_n^{2+\delta}}\sum_{k=1}^{n}E\left|X_{nk}\right|^{2+\delta}\longrightarrow 0\qquad(n\to\infty),$$
则
$$\frac{1}{s_n}\sum_{k=1}^{n}X_{nk}\xrightarrow{\ d\ }N(0,1).$$

**最常用的特例 $\delta=1$**（三阶绝对矩有限）：
$$\frac{1}{s_n^{3}}\sum_{k=1}^{n}E|X_{nk}|^{3}\longrightarrow 0.$$

**为什么好验证**：在 $\{|X_{nk}|>\varepsilon s_n\}$ 上有 $X_{nk}^{2}\le|X_{nk}|^{2+\delta}/(\varepsilon s_n)^{\delta}$，于是 Lindeberg 条件中的和式被 Lyapunov 和式的 $\varepsilon^{-\delta}$ 倍控制。所以它是 Lindeberg–Feller 定理的**充分条件**，也是处理非独立同分布阵列时最省事的入口。`
  },
  {
    id: 'PR-04',
    level: 'college',
    subject: '概率论',
    title: '默写：Slutsky 引理',
    tags: ['依分布收敛', '默写'],
    difficulty: 2,
    source: '概率论期末模拟试卷 · 命题人：朕',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 2 },
    question: r`默写 **Slutsky 引理**（并说明各结论对"和、积、商"分别成立的条件）。`,
    answer: r`若 $X_n\xrightarrow{d}X$，$Y_n\xrightarrow{P}c$（$c$ 为常数），则
$$X_n+Y_n\xrightarrow{d}X+c,\qquad X_nY_n\xrightarrow{d}cX,\qquad \frac{X_n}{Y_n}\xrightarrow{d}\frac{X}{c}\ (c\ne 0).$$`,
    solution: r`**标准表述**：设 $X_n\xrightarrow{\ d\ }X$，$Y_n\xrightarrow{\ P\ }c$（$c$ 为常数），则
$$X_n+Y_n\xrightarrow{\ d\ }X+c,\qquad X_nY_n\xrightarrow{\ d\ }cX,\qquad \frac{X_n}{Y_n}\xrightarrow{\ d\ }\frac{X}{c}\quad(c\ne0).$$

**为什么必须要求 $c$ 是常数**：若 $Y_n$ 依分布收敛到一个随机变量而非常数，则 $X_n+Y_n$ 的极限分布还依赖 $X,Y$ 的联合结构，仅凭两条边缘分布无法确定。

**典型形态**：分子有极限分布、分母依概率收敛到非零常数，直接相除——
$$\frac{\sqrt{n}\left[g(\bar X_n)-g(\mu)\right]}{\hat\sigma_n}\xrightarrow{\ d\ }\frac{1}{\sigma}\,N\!\left(0,\sigma^2g'(\mu)^2\right).$$`
  },
  {
    id: 'PR-05',
    level: 'college',
    subject: '概率论',
    title: '默写：δ-方法（delta method）',
    tags: ['极限定理', '默写'],
    difficulty: 3,
    source: '概率论期末模拟试卷 · 命题人：朕',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 2 },
    question: r`默写 **$\delta$-方法（delta method）**。`,
    answer: r`若 $\sqrt{n}(\bar X_n-\mu)\xrightarrow{d}N(0,\sigma^2)$，$g$ 在 $\mu$ 处可微且 $g'(\mu)\ne 0$，则
$$\sqrt{n}\left[g(\bar X_n)-g(\mu)\right]\xrightarrow{d}N\!\left(0,\ \sigma^2 g'(\mu)^2\right).$$`,
    solution: r`**标准表述**：设
$$\sqrt{n}\left(\bar X_n-\mu\right)\xrightarrow{\ d\ }N(0,\sigma^2),$$
函数 $g$ 在 $\mu$ 处可微且 $g'(\mu)\ne 0$，则
$$\sqrt{n}\left[g(\bar X_n)-g(\mu)\right]\xrightarrow{\ d\ }N\!\left(0,\ \sigma^{2}g'(\mu)^{2}\right).$$

**骨架**：

1. 一阶 Taylor 展开 $g(\bar X_n)-g(\mu)=g'(\mu)(\bar X_n-\mu)+o_P(\bar X_n-\mu)$；
2. 两边乘 $\sqrt{n}$，误差项 $o_P(1)$；
3. 主项由 Slutsky 引理乘以常数 $g'(\mu)$，方差放大 $g'(\mu)^2$ 倍。

**边界情形**：若 $g'(\mu)=0$，一阶项消失、收敛速率变为 $n$，结论改写为
$$n\left[g(\bar X_n)-g(\mu)\right]\xrightarrow{\ d\ }\frac{\sigma^2g''(\mu)}{2}\chi^2(1).$$`
  },
  {
    id: 'PR-06',
    level: 'college',
    subject: '概率论',
    title: '默写：《蜀道难》一句',
    tags: ['默写', '趣味'],
    difficulty: 1,
    source: '概率论期末模拟试卷 · 命题人：朕',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 2 },
    question: r`默写"**扪参历井仰胁息**"的前一句。`,
    answer: r`"青泥何盘盘，百步九折萦岩峦。"`,
    solution: r`出自李白《蜀道难》：

> 青泥何盘盘，百步九折萦岩峦。
> 扪参历井仰胁息，以手抚膺坐长叹。

这一小问是卷面上的玩笑题，与概率无关，考的是背诗。`
  },

  /* ================== 一、填空题（10 小问） ================== */
  {
    id: 'PR-07',
    level: 'college',
    subject: '概率论',
    title: '三箱取球：贝叶斯逆推',
    tags: ['全概率公式', '贝叶斯公式'],
    difficulty: 2,
    source: '概率论期末模拟试卷 一(1)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 2 },
    question: r`甲、乙、丙三个箱子中依次装有 $2$ 个红球和 $1$ 个白球、$1$ 个红球和 $2$ 个白球、$3$ 个红球。随机地选取一个箱子，再从所选箱中随机取出一个球，结果发现取到的是红球。则该红球取自**丙箱**的概率为＿＿＿。`,
    answer: r`$\dfrac{1}{2}$`,
    solution: r`**思路**：先验等可能，用全概率公式求"取到红球"的总概率，再用贝叶斯公式反推来源。

**骨架**：

1. 记 $C_i$ 为"选中第 $i$ 箱"（丙箱 $i=3$），$R$ 为"取到红球"，则 $P(C_i)=\dfrac13$；
2. 各箱红球比例 $P(R\mid C_1)=\dfrac23$，$P(R\mid C_2)=\dfrac13$，$P(R\mid C_3)=1$；
3. 全概率：$P(R)=\dfrac13\left(\dfrac23+\dfrac13+1\right)=\dfrac23$；
4. 贝叶斯：$P(C_3\mid R)=\dfrac{\frac13\cdot1}{\frac23}=\dfrac12$。

**校验**：三箱对"取到红球"的贡献依次为 $\frac29,\frac19,\frac39$，丙箱占 $\dfrac{3/9}{6/9}=\dfrac12$。丙箱虽有 $3$ 个红球，但先验权重只占三分之一，故后验恰为一半。`
  },
  {
    id: 'PR-08',
    level: 'college',
    subject: '概率论',
    title: '会面问题：几何概率',
    tags: ['几何概型'],
    difficulty: 2,
    source: '概率论期末模拟试卷 一(2)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 3 },
    question: r`甲、乙两人约定在 $8{:}00$ 至 $9{:}00$ 之间的任意时刻各自独立地到达某地，先到者等候 $15$ 分钟，若对方仍未到便离去。则两人能够**会面**的概率为＿＿＿。`,
    answer: r`$\dfrac{7}{16}$`,
    solution: r`**思路**：把"到达时刻"看成平面上的点，用面积比算概率（几何概型）。

**骨架**：

1. 以 $8{:}00$ 为起点，$x,y\in[0,60]$ 为两人到达时刻，$(x,y)$ 在 $60\times60$ 正方形上均匀分布；
2. 会面条件 $|x-y|\le15$；
3. 不会面区域是两块腰长 $60-15=45$ 的等腰直角三角形，面积合计 $2\cdot\frac12\cdot45^2=45^2$；
4. $P=1-\dfrac{45^{2}}{60^{2}}=1-\dfrac{9}{16}=\dfrac{7}{16}$。

**通用形式**：等候型问题都归结为带状区域 $\{|x-y|\le T\}$ 的面积比，答案
$$1-\left(1-\frac{T}{L}\right)^{2},$$
其中 $L$ 为总时窗。`
  },
  {
    id: 'PR-09',
    level: 'college',
    subject: '概率论',
    title: '两状态随机游走的极限概率',
    tags: ['马尔可夫链', '递推', '平稳分布'],
    difficulty: 3,
    source: '概率论期末模拟试卷 一(3)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 3 },
    question: r`一质点在两个位置 $A,B$ 上随机游走：若某时刻在 $A$，则下一步以 $\frac{1}{3}$ 的概率移到 $B$、以 $\frac{2}{3}$ 的概率留在 $A$；若在 $B$，则下一步以 $\frac{1}{2}$ 的概率移到 $A$、以 $\frac{1}{2}$ 的概率留在 $B$。记 $p_n$ 为走 $n$ 步后质点位于 $B$ 的概率（初始位置任意）。则概率数列 $\{p_n\}$ 的极限为＿＿＿。`,
    answer: r`$\dfrac{2}{5}$`,
    solution: r`**思路**：对"上一步在哪个状态"用全概率公式，得到一阶线性递推，再证其收敛到不动点。

**骨架**：

1. 记 $p_n=P(X_n=B)$，则 $P(X_n=A)=1-p_n$；
2. 全概率：$p_{n+1}=\dfrac13(1-p_n)+\dfrac12p_n=\dfrac13+\dfrac16p_n$；
3. 不动点：$p=\dfrac13+\dfrac16p\Rightarrow p=\dfrac25$；
4. 相减消常数项：$p_n-\dfrac25=\left(\dfrac16\right)^{n}\left(p_0-\dfrac25\right)\to0$。

故 $\lim_{n\to\infty}p_n=\dfrac25$，**与初始位置无关**。

**等价校验**：$\dfrac25$ 正是该链唯一的平稳分布（由 $\pi_A\cdot\frac13=\pi_B\cdot\frac12$ 与 $\pi_A+\pi_B=1$ 解得 $\left(\frac35,\frac25\right)$）。`
  },
  {
    id: 'PR-10',
    level: 'college',
    subject: '概率论',
    title: '正态变量线性组合的分布',
    tags: ['二维正态', '协方差', '线性变换'],
    difficulty: 2,
    source: '概率论期末模拟试卷 一(4)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 3 },
    question: r`设 $(X,Y)$ 服从二维正态分布，$X\sim N(1,4)$，$Y\sim N(2,9)$，且相关系数 $\rho_{XY}=\frac{1}{2}$。则 $Z=2X-Y$ 服从＿＿＿。`,
    answer: r`$N(0,\,13)$`,
    solution: r`**思路**：联合正态向量的线性函数仍正态，只需算均值与方差。

**骨架**：

1. $Z=2X-Y=(2,-1)\binom{X}{Y}$ 是正态向量的线性变换，故 $Z$ 正态；
2. 均值 $EZ=2EX-EY=2\cdot1-2=0$；
3. $\operatorname{Cov}(X,Y)=\rho\sigma_X\sigma_Y=\frac12\cdot2\cdot3=3$；
4. 方差 $\operatorname{Var}Z=4\operatorname{Var}X+\operatorname{Var}Y-4\operatorname{Cov}(X,Y)=16+9-12=13$。

故 $Z\sim N(0,13)$。

**易错点**：若只给边缘正态与相关系数而不假定联合正态，$Z$ 未必正态——题面写"二维正态"正是为此。`
  },
  {
    id: 'PR-11',
    level: 'college',
    subject: '概率论',
    title: '和的协方差矩阵',
    tags: ['协方差矩阵', '独立性'],
    difficulty: 3,
    source: '概率论期末模拟试卷 一(5)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 4 },
    question: r`设 $X_1,X_2,X_3$ 相互独立，方差均为 $\sigma^2>0$。则随机向量 $(X_1+X_2,\ X_2+X_3)'$ 的协方差矩阵为＿＿＿。`,
    answer: r`$\begin{pmatrix}2\sigma^2&\sigma^2\\ \sigma^2&2\sigma^2\end{pmatrix}$`,
    solution: r`**思路**：逐项用协方差的双线性展开，独立项为零。

**骨架**：

1. 记 $U=X_1+X_2$，$V=X_2+X_3$；
2. 方差：$\operatorname{Var}U=\operatorname{Var}V=2\sigma^2$；
3. 协方差：$\operatorname{Cov}(U,V)=\operatorname{Cov}(X_1,X_2)+\operatorname{Cov}(X_1,X_3)+\operatorname{Cov}(X_2,X_2)+\operatorname{Cov}(X_2,X_3)=0+0+\sigma^2+0=\sigma^2$；
4. 故协方差阵为 $\begin{pmatrix}2\sigma^2&\sigma^2\\ \sigma^2&2\sigma^2\end{pmatrix}$。

**矩阵写法**：取 $a=(1,1,0)'$、$b=(0,1,1)'$、$\Sigma=\sigma^2I_3$，则矩阵各元为 $a'\Sigma a$、$a'\Sigma b$、$b'\Sigma a$、$b'\Sigma b$，非对角元来自 $a'b=1$。`
  },
  {
    id: 'PR-12',
    level: 'college',
    subject: '概率论',
    title: '线性密度下的相关系数',
    tags: ['相关系数', '二重积分', '数字特征'],
    difficulty: 4,
    source: '概率论期末模拟试卷 一(6)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 4 },
    question: r`设 $(X,Y)$ 的联合概率密度为
$$p(x,y)=\begin{cases}x+y,&0<x<1,\ 0<y<1,\\ 0,&\text{其他}.\end{cases}$$
则相关系数 $\rho_{XY}=$＿＿＿。`,
    answer: r`$-\dfrac{1}{11}$`,
    solution: r`**思路**：按定义 $\rho=\dfrac{\operatorname{Cov}(X,Y)}{\sigma_X\sigma_Y}$，把所需各阶矩逐一积出来。

**骨架**：

1. $EX=\displaystyle\int_0^1\!\!\int_0^1x(x+y)dy\,dx=\dfrac13+\dfrac14=\dfrac{7}{12}$；
2. $EX^2=\dfrac14+\dfrac16=\dfrac{5}{12}$，故 $\operatorname{Var}X=\dfrac{5}{12}-\dfrac{49}{144}=\dfrac{11}{144}$；
3. $E[XY]=\displaystyle\int_0^1\!\!\int_0^1xy(x+y)dy\,dx=\dfrac13$（两项可分离变量）；
4. $\operatorname{Cov}=\dfrac13-\dfrac{49}{144}=-\dfrac{1}{144}$；
5. $\rho=\dfrac{-1/144}{11/144}=-\dfrac{1}{11}$（由对称性 $\operatorname{Var}Y=\operatorname{Var}X$）。

**结论的含义**：密度关于 $x=y$ 对称，但沿对角线取值大，故 $X,Y$ 呈**负**相关——对称不等于不相关。`
  },
  {
    id: 'PR-13',
    level: 'college',
    subject: '概率论',
    title: '指数分布最大值的期望',
    tags: ['指数分布', '尾概率公式'],
    difficulty: 3,
    source: '概率论期末模拟试卷 一(7)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 5 },
    question: r`设 $X$ 与 $Y$ 相互独立，均服从参数为 $\lambda>0$ 的指数分布。则 $E[\max\{X,Y\}]=$＿＿＿。`,
    answer: r`$\dfrac{3}{2\lambda}$`,
    solution: r`**思路**：先求 $\max$ 的分布函数，再用非负随机变量的尾概率公式积分。

**骨架**：

1. 由独立性 $P(M\le t)=P(X\le t)P(Y\le t)=\left(1-e^{-\lambda t}\right)^2$；
2. 尾概率公式 $EM=\displaystyle\int_0^{\infty}P(M>t)dt$；
3. 展开被积函数 $1-(1-e^{-\lambda t})^2=2e^{-\lambda t}-e^{-2\lambda t}$；
4. 逐项积分得 $EM=\dfrac{2}{\lambda}-\dfrac{1}{2\lambda}=\dfrac{3}{2\lambda}$。

**另一种算法**：$EM=EX+EY-E\min\{X,Y\}=\dfrac{2}{\lambda}-\dfrac{1}{2\lambda}$，其中 $\min\sim\operatorname{Exp}(2\lambda)$。

**易错点**：$E\max\ne\max\{EX,EY\}=\dfrac1\lambda$，正确答案是它的 $1.5$ 倍。`
  },
  {
    id: 'PR-14',
    level: 'college',
    subject: '概率论',
    title: '二项分布的泊松极限',
    tags: ['依分布收敛', '泊松分布'],
    difficulty: 3,
    source: '概率论期末模拟试卷 一(8)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 5 },
    question: r`设 $X_n\sim B\left(n,\dfrac{1}{n}\right)$，$n\ge1$。则 $X_n$ 依分布收敛到的极限分布为＿＿＿。`,
    answer: r`参数为 $1$ 的泊松分布，即 $P(1)$。`,
    solution: r`**思路**：对固定的 $k$，把分布列写成三个因子的乘积，分别取极限。

**骨架**：

1. 展开 $P(X_n=k)=\dbinom{n}{k}\left(\dfrac1n\right)^{k}\left(1-\dfrac1n\right)^{n-k}$；
2. 重组为 $\dfrac{n(n-1)\cdots(n-k+1)}{n^{k}}\cdot\dfrac{1}{k!}\cdot\left(1-\dfrac1n\right)^{-k}\left(1-\dfrac1n\right)^{n}$；
3. 三个因子分别趋于 $1$、$1$、$e^{-1}$；
4. 故 $P(X_n=k)\to\dfrac{e^{-1}}{k!}$，右端即 $P(1)$ 的分布列。

**一般结论**（泊松定理）：$X_n\sim B(n,p_n)$ 且 $np_n\to\lambda$，则 $X_n\xrightarrow{d}P(\lambda)$。此处 $np_n=1$，极限为 $P(1)$，与均值 $1$、方差 $1-\frac1n\to1$ 相符。`
  },
  {
    id: 'PR-15',
    level: 'college',
    subject: '概率论',
    title: '三角形区域上的条件概率',
    tags: ['条件概率', '边缘密度', '联合密度'],
    difficulty: 4,
    source: '概率论期末模拟试卷 一(9)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 5 },
    question: r`设 $(X,Y)$ 的联合概率密度为
$$p(x,y)=\begin{cases}c(x+y),&0<y<x<1,\\ 0,&\text{其他},\end{cases}$$
其中 $c$ 为常数。则条件概率 $P\left(Y>\frac{X}{2}\ \middle|\ X>\frac{1}{2}\right)=$＿＿＿。`,
    answer: r`$\dfrac{7}{12}$`,
    solution: r`**思路**：先定常数、再求边缘与联合积分，最后按条件概率定义相除。

**骨架**：

1. 定 $c$：$\displaystyle\int_0^1\!\!\int_0^x(x+y)dy\,dx=\dfrac12$，故 $c=2$；
2. 边缘：$p_X(x)=2\displaystyle\int_0^x(x+y)dy=3x^2$，故 $P\left(X>\dfrac12\right)=1-\dfrac18=\dfrac78$；
3. 联合：内层 $\displaystyle\int_{x/2}^{x}(x+y)dy=\dfrac{7x^2}{8}$，故 $P\left(X>\dfrac12,Y>\dfrac{X}{2}\right)=2\displaystyle\int_{1/2}^1\dfrac{7x^2}{8}dx=\dfrac{49}{96}$；
4. 相除：$\dfrac{49/96}{7/8}=\dfrac{7}{12}$。

**要点**：三角形区域一定先画图定限，内层对 $y$ 的上下限由 $0<y<x$ 决定，外层 $x$ 从 $0$ 到 $1$。`
  },
  {
    id: 'PR-16',
    level: 'college',
    subject: '概率论',
    title: 'δ-方法与 Slutsky 的综合题',
    tags: ['δ-方法', 'Slutsky 引理', '大数定律'],
    difficulty: 5,
    source: '概率论期末模拟试卷 一(10)',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 6 },
    question: r`设 $X_1,X_2,\cdots,X_n$ 独立同分布，$EX_1=\mu>0$，$\operatorname{Var}X_1=\sigma^2\in(0,\infty)$，$EX_1^4<\infty$。记
$$\bar X_n=\frac{1}{n}\sum_{k=1}^{n}X_k,\qquad \hat\sigma_n^2=\frac{1}{n}\sum_{k=1}^{n}\left(X_k-\bar X_n\right)^2,$$
并令
$$T_n=\frac{\sqrt{n}\left[\ln\left(1+\bar X_n^2\right)-\ln\left(1+\mu^2\right)\right]}{\hat\sigma_n}.$$
则 $T_n$ 依分布收敛于＿＿＿。`,
    answer: r`$$N\!\left(0,\ \frac{4\mu^2}{(1+\mu^2)^2}\right).$$`,
    solution: r`**思路**：四步——CLT 给分子、δ-方法做函数变换、大数定律给分母、Slutsky 合并。

**骨架**：

1. 取 $g(u)=\ln(1+u^2)$，$g'(u)=\dfrac{2u}{1+u^2}$，$g'(\mu)=\dfrac{2\mu}{1+\mu^2}\ne0$，且在 $\mu$ 附近 $C^2$；
2. CLT：$\sqrt{n}(\bar X_n-\mu)\xrightarrow{d}N(0,\sigma^2)$；
3. δ-方法：$\sqrt{n}\left[g(\bar X_n)-g(\mu)\right]\xrightarrow{d}N\!\left(0,\dfrac{4\mu^2\sigma^2}{(1+\mu^2)^2}\right)$（误差项 $\sqrt n\cdot O_P((\bar X_n-\mu)^2)=o_P(1)$）；
4. 大数定律：$\hat\sigma_n^2=\dfrac1n\sum(X_k-\mu)^2-(\bar X_n-\mu)^2\xrightarrow{P}\sigma^2$，故 $\hat\sigma_n\xrightarrow{P}\sigma>0$；
5. Slutsky：$T_n\xrightarrow{d}N\!\left(0,\dfrac{4\mu^2}{(1+\mu^2)^2}\right)$。

**为什么要除以 $\hat\sigma_n$**：正是为了让最终方差里不含未知的 $\sigma^2$，这是一种"自归一化"。`
  },

  /* ================== 二～七、附加题 ================== */
  {
    id: 'PR-17',
    level: 'college',
    subject: '概率论',
    title: '错排问题：相符封数的期望与分布',
    tags: ['期望', '方差', '错排', '指示变量'],
    difficulty: 4,
    source: '概率论期末模拟试卷 二（10 分）',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 7 },
    question: r`将 $n$（$n\ge2$）封写好的信随机地装入 $n$ 个已写好地址的信封中，每个信封恰装一封，且 $n!$ 种装法等可能。以 $X$ 表示"信与信封地址相符"的封数。

提示：先选出 $k$ 封相符的信；记 $D_m$ 为 $m$ 封信全部不相符（错排）的装法数，可对第 $1$ 封信所装入信封的位置分类讨论，导出 $D_m$ 的递推式。

**(1)**（5 分）求 $EX$ 与 $\operatorname{Var}X$；

**(2)**（5 分）求 $P(X=k)$（$k=0,1,\cdots,n$）的表达式，并求 $\lim_{n\to\infty}P(X=0)$。`,
    answer: r`$EX=1$，$\operatorname{Var}X=1$；
$$P(X=k)=\frac{1}{k!}\sum_{j=0}^{n-k}\frac{(-1)^{j}}{j!}\quad(k=0,1,\cdots,n),\qquad \lim_{n\to\infty}P(X=0)=e^{-1}.$$`,
    solution: r`**思路**：把"相符封数"写成指示变量之和，先用一阶、二阶矩求期望方差，再用容斥求分布。

**骨架**：

1. 令 $I_i=\mathbf1\{\text{第 }i\text{ 封装对}\}$，$X=\sum_{i=1}^nI_i$；
2. $EI_i=\dfrac{(n-1)!}{n!}=\dfrac1n$，故 $EX=n\cdot\dfrac1n=1$（与 $n$ 无关）；
3. 两两联合 $P(I_iI_j=1)=\dfrac{(n-2)!}{n!}=\dfrac{1}{n(n-1)}$，故 $\operatorname{Cov}(I_i,I_j)=\dfrac{1}{n^2(n-1)}$；
4. 代入 $\operatorname{Var}X=\sum\operatorname{Var}I_i+2\sum_{i<j}\operatorname{Cov}(I_i,I_j)$，得 $\operatorname{Var}X=1$；
5. 分布用容斥：恰有 $k$ 封装对的装法数为 $\dbinom{n}{k}D_{n-k}$，故
$$P(X=k)=\frac{\dbinom{n}{k}D_{n-k}}{n!}=\frac{1}{k!}\sum_{j=0}^{n-k}\frac{(-1)^{j}}{j!};$$
6. 取 $k=0$ 并令 $n\to\infty$，得 $\lim P(X=0)=\sum_{j\ge0}\dfrac{(-1)^j}{j!}=e^{-1}$。

**附注**：极限分布是 $P(1)$，与 $EX=\operatorname{Var}X=1$ 吻合；但 $X$ 并非独立指示变量之和（各 $I_i$ 负相关）。`
  },
  {
    id: 'PR-18',
    level: 'college',
    subject: '概率论',
    title: 'Pascal 分布的条件分布与随机参数',
    tags: ['负二项分布', '条件分布', '混合分布', '全期望公式'],
    difficulty: 5,
    source: '概率论期末模拟试卷 三（10 分）',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 9 },
    question: r`进行一列独立重复试验，每次试验成功的概率为 $p\in(0,1)$，记 $q=1-p$。以 $X$ 表示第 $r$ 次成功出现时的试验总次数，记作 $X\sim\operatorname{Pascal}(r,p)$。再以 $S_m$ 表示前 $m$ 次试验中成功的次数。

**(1)**（5 分）设 $0\le s\le r-1$。求在条件 $\{S_m=s\}$ 下 $X-m$ 的条件分布，并求 $E[X\mid S_m=s]$ 与 $\operatorname{Var}(X\mid S_m=s)$。

**(2)**（5 分）设每次试验的成功概率本身是随机的：$P$ 服从密度 $f_P(p)=3p^{2}$（$0<p<1$）的分布，且在 $P=p$ 的条件下 $X\sim\operatorname{Pascal}(r,p)$。求 $EX$ 与 $\operatorname{Var}X$。`,
    answer: r`**(1)** $X-m\mid\{S_m=s\}\sim\operatorname{Pascal}(r-s,p)$（与 $m$ 无关），
$$E[X\mid S_m=s]=m+\frac{r-s}{p},\qquad \operatorname{Var}(X\mid S_m=s)=\frac{(r-s)q}{p^{2}}.$$
**(2)** $EX=\dfrac{3r}{2}$，$\operatorname{Var}X=\dfrac{3r(2+r)}{4}$。`,
    solution: r`**思路**：(1) 用无记忆性把条件分布识别出来；(2) 用全期望与全方差公式处理随机参数。

**骨架**：

1. 已知前 $m$ 次恰有 $s$ 次成功，还需要再等 $r-s$ 次成功，且过去与未来独立，故
$$X-m\mid\{S_m=s\}\sim\operatorname{Pascal}(r-s,p),$$
条件分布与 $m$ 无关——这就是负二项分布的无记忆性；
2. 由 $\operatorname{Pascal}(k,p)$ 的均值 $\dfrac{k}{p}$、方差 $\dfrac{kq}{p^{2}}$：
$$E[X\mid S_m=s]=m+\frac{r-s}{p},\qquad \operatorname{Var}(X\mid S_m=s)=\frac{(r-s)q}{p^{2}};$$
3. 随机参数下的条件矩：$E[X\mid P]=\dfrac{r}{P}$，$\operatorname{Var}(X\mid P)=\dfrac{r(1-P)}{P^{2}}$；
4. 全期望公式：$EX=\displaystyle\int_0^1\frac{r}{p}\cdot3p^{2}dp=3r\int_0^1p\,dp=\frac{3r}{2}$；
5. 全方差公式第一项：$E\left[\operatorname{Var}(X\mid P)\right]=3r\displaystyle\int_0^1(1-p)\,dp=\frac{3r}{2}$；
6. 第二项：$E\left[\left(\frac{r}{P}\right)^{2}\right]=r^{2}\displaystyle\int_0^1\frac{3p^{2}}{p^{2}}dp=3r^{2}$，而 $(EX)^{2}=\dfrac{9r^{2}}{4}$，故
$$\operatorname{Var}\left(E[X\mid P]\right)=3r^{2}-\frac{9r^{2}}{4}=\frac{3r^{2}}{4};$$
7. 相加：$\operatorname{Var}X=\dfrac{3r}{2}+\dfrac{3r^{2}}{4}=\dfrac{3r(2+r)}{4}$。

**校验（取 $r=1$）**：几何分布的条件二阶矩 $E[X^{2}\mid p]=\dfrac{2-p}{p^{2}}$，故 $E[X^{2}]=3\displaystyle\int_0^1(2-p)\,dp=\dfrac{9}{2}$，而 $(EX)^{2}=\dfrac{9}{4}$，得 $\operatorname{Var}X=\dfrac{9}{4}$；公式给出 $\dfrac{3\cdot1\cdot3}{4}=\dfrac{9}{4}$，一致。`
  },
  {
    id: 'PR-19',
    level: 'college',
    subject: '概率论',
    title: '雅可比变换、独立性判定与条件期望',
    tags: ['随机变量变换', '雅可比行列式', '独立性', '条件期望'],
    difficulty: 5,
    source: '概率论期末模拟试卷 四（10 分）',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 10 },
    question: r`设 $(X,Y)$ 的联合概率密度为
$$p(x,y)=\begin{cases}c\,x\,y,&0<x<y<1,\\ 0,&\text{其他},\end{cases}$$
其中 $c$ 为常数。作变换
$$U=X+Y,\qquad V=\frac{X}{X+Y}.$$

**(1)**（5 分）求常数 $c$；求 $(U,V)$ 的联合概率密度 $p_{U,V}(u,v)$；求 $EV$；判断 $U$ 与 $V$ 是否相互独立。

**(2)**（5 分）求条件密度 $p_{U\mid V}(u\mid v)$ 与条件期望 $E[U\mid V=v]$；再用全期望公式求 $EU$。`,
    answer: r`$c=8$；
$$p_{U,V}(u,v)=8u^{3}v(1-v),\quad 0<v<\frac12,\ 0<u<\frac{1}{1-v};$$
$$EV=2\ln2-1\approx0.3863;$$
$U$ 与 $V$ **不**相互独立。`,
    solution: r`**思路**：定常数 → 反解 + 雅可比 → 写联合密度并确定支撑 → 求边缘、期望、条件密度。

**骨架**：

1. 定 $c$：$\displaystyle c\int_0^1\!\!\int_0^yxy\,dx\,dy=\frac{c}{8}=1$，故 $c=8$；
2. 反解 $x=uv$、$y=u(1-v)$，$J=\begin{vmatrix}v&u\\1-v&-u\end{vmatrix}=-u$，$|J|=u$；
3. $p_{U,V}(u,v)=8(uv)\left(u(1-v)\right)\cdot u=8u^{3}v(1-v)$，支撑 $\left\{0<v<\frac12,\ 0<u<\frac{1}{1-v}\right\}$；
4. 边缘 $p_V(v)=\displaystyle\int_0^{1/(1-v)}8u^3v(1-v)du=\frac{2v}{(1-v)^{3}}$，故
$$EV=2\int_0^{1/2}\frac{v^{2}}{(1-v)^{3}}dv=2\ln2-1\approx0.3863;$$
5. 因支撑**不是矩形**（$u$ 的上界依赖 $v$），故 $U$ 与 $V$ 不独立；
6. 条件密度 $p_{U\mid V}(u\mid v)=\dfrac{8u^3v(1-v)}{2v/(1-v)^3}=4u^{3}(1-v)^{4}$，故
$$E[U\mid V=v]=4(1-v)^{4}\cdot\frac{1}{5}\cdot\frac{1}{(1-v)^{5}}=\frac{4}{5(1-v)};$$
7. 全期望校验：$EU=\dfrac85\displaystyle\int_0^{1/2}\frac{v}{(1-v)^{4}}dv=\frac43$，与 $E[X]+E[Y]=\dfrac{8}{15}+\dfrac45=\dfrac43$ 一致。`
  },
  {
    id: 'PR-20',
    level: 'college',
    subject: '概率论',
    title: '特征函数反演：先定常数再认分布',
    updated: '2026-12-02',
    tags: ['特征函数', '反演', '卷积', '矩'],
    difficulty: 5,
    source: '概率论期末考试（最终版） 五',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/prob-exam-final-solutions.pdf', page: 12 },
    question: r`设 $X_1$ 与 $X_2$ 相互独立，均服从区间 $(0,1)$ 上的均匀分布。

**(1)**（4 分）令 $W=X_1-X_2$。分别求 $W$ 的概率密度函数 $p_W(w)$ 与特征函数 $\varphi_W(t)$。

**(2)**（11 分）若随机变量 $Y$ 的特征函数满足
$$\varphi_Y(t)=\frac{a\cos 2t+b\cos t+c}{t^{4}}\quad(t\ne0),\qquad \varphi_Y(0)=1,$$
其中 $a,b,c$ 为常数。
①（6 分）求 $Y$ 的概率密度函数；②（5 分）求 $Y^{2}$ 的方差。`,
    answer: r`**(1)** $p_W(w)=1-|w|\ (|w|<1)$，$\varphi_W(t)=\dfrac{2-2\cos t}{t^{2}}=\left(\dfrac{\sin(t/2)}{t/2}\right)^{2}$；

**(2)** ① 先由 $\varphi_Y(0)=1$ 定出 $a=2,\ b=-8,\ c=6$，于是 $Y\stackrel{d}{=}W_1+W_2$（两个独立三角分布之和），
$$p_Y(y)=\begin{cases}\dfrac{|y|^{3}}{2}-|y|^{2}+\dfrac{2}{3},&|y|\le1,\\[6pt]-\dfrac{|y|^{3}}{6}+|y|^{2}-2|y|+\dfrac{4}{3},&1<|y|\le2,\\[6pt]0,&|y|>2;\end{cases}$$
② $E[Y^{2}]=\dfrac{1}{3}$，$E[Y^{4}]=\dfrac{3}{10}$，$\operatorname{Var}(Y^{2})=\dfrac{17}{90}$。`,
    solution: r`**思路**：(1) 用卷积求密度，再取特征函数；(2) **先用 $\varphi_Y(0)=1$ 把 $a,b,c$ 定出来**，再把 $\varphi_Y$ 认成某个已知特征函数的平方，最后用卷积写密度、用 Taylor 读出矩。

**骨架**：

0. **先定常数**（这题最容易被扣分的一步）。$\cos 2t=1-2t^{2}+\dfrac{2}{3}t^{4}+O(t^{6})$，$\cos t=1-\dfrac{t^{2}}{2}+\dfrac{t^{4}}{24}+O(t^{6})$，故分子
$$a\cos 2t+b\cos t+c=(a+b+c)-\left(2a+\frac{b}{2}\right)t^{2}+\left(\frac{2a}{3}+\frac{b}{24}\right)t^{4}+O(t^{6}).$$
要 $\lim\limits_{t\to0}\varphi_Y(t)=1$，必须 $a+b+c=0$（否则 $\varphi_Y\sim t^{-4}$ 发散）、$2a+\dfrac{b}{2}=0$（否则 $\sim t^{-2}$ 发散）、且抵消后极限为 $1$，即 $\dfrac{2a}{3}+\dfrac{b}{24}=1$。解得 $a=2,\ b=-8,\ c=6$。

1. **$W$ 的密度**：$W=X_1-X_2$ 是两个"正反矩形"密度的卷积，重叠长度正比于 $1-|w|$，故
$$p_W(w)=1-|w|\quad(|w|<1).$$

2. **$\varphi_W$**：由独立性 $\varphi_W=\varphi_{X_1}\varphi_{-X_2}=|\varphi_{X_1}|^{2}$，而 $\varphi_{X_1}(t)=\dfrac{e^{it}-1}{it}$，故
$$\varphi_W(t)=\frac{|e^{it}-1|^{2}}{t^{2}}=\frac{2-2\cos t}{t^{2}}=4\,\frac{\sin^{2}(t/2)}{t^{2}}.$$

3. **关键观察**：把 $\varphi_W$ 平方并用倍角公式，
$$\varphi_W(t)^{2}=\frac{4(1-\cos t)^{2}}{t^{4}}=\frac{4-8\cos t+4\cos^{2}t}{t^{4}},$$
而 $4\cos^{2}t=2\cos 2t+2$，故
$$\varphi_W(t)^{2}=\frac{2\cos 2t-8\cos t+6}{t^{4}}=\varphi_Y(t).$$
即 $\varphi_Y$ 是 $W$ 的特征函数的**平方**——这正是"两个独立同分布变量之和"的形状。

4. **认出分布**：取 $W_1,W_2$ 独立且与 $W$ 同分布，则 $\varphi_{W_1+W_2}=\varphi_W^{2}=\varphi_Y$。由唯一性定理 $Y\stackrel{d}{=}W_1+W_2$。

5. **卷积求密度**：$p_Y$ 为偶函数，只算 $y\ge0$，积分区间为 $[y-1,1]$。
$0\le y\le1$ 时被积式中 $|x|$、$|y-x|$ 的符号在 $x=0,\ x=y$ 处改变，拆三段：
$$p_Y(y)=\int_{y-1}^{0}(1+x)(1-y+x)dx+\int_{0}^{y}(1-x)(1-y+x)dx+\int_{y}^{1}(1-x)(1-x+y)dx=\frac{y^{3}}{2}-y^{2}+\frac{2}{3}.$$
$1\le y\le2$ 时区间上 $x\ge0$ 且 $0\le y-x\le1$，被积式为 $(1-x)(1-y+x)$：
$$p_Y(y)=\int_{y-1}^{1}(1-x)(1-y+x)dx=-\frac{y^{3}}{6}+y^{2}-2y+\frac{4}{3}.$$
$|y|>2$ 时区间为空。用 $|y|$ 写出即得答案中的分段式。

6. **求矩**（用特征函数在 $0$ 处展开最省力）：由 $\varphi_W(t)=1-\dfrac{t^{2}}{12}+\dfrac{t^{4}}{360}+O(t^{6})$ 得 $E[W^{2}]=\dfrac16$、$E[W^{4}]=\dfrac{1}{15}$。再由 $Y=W_1+W_2$ 独立，
$$E[Y^{2}]=2E[W^{2}]=\frac13,\qquad E[Y^{4}]=2E[W^{4}]+6\left(E[W^{2}]\right)^{2}=\frac{2}{15}+\frac{6}{36}=\frac{3}{10},$$
故 $\operatorname{Var}(Y^{2})=E[Y^{4}]-\left(E[Y^{2}]\right)^{2}=\dfrac{3}{10}-\dfrac{1}{9}=\dfrac{17}{90}$。

**要点**：见到 $\dfrac{\text{常数组合}}{t^{4}}$ 这种形状，第一反应是"除以某个 $\varphi$ 的平方"；而**先定常数**是硬门槛——常数定错，后面全错。定常数的通用套路：展开到使分子恰好为 $O(t^{4})$，再令 $t^{4}$ 系数等于 $1$。`
  },
  {
    id: 'PR-21',
    level: 'college',
    subject: '概率论',
    title: '正态样本的正交变换与 χ² 分解',
    tags: ['正态分布', '正交变换', '条件分布', 'χ² 分布'],
    difficulty: 5,
    source: '概率论期末模拟试卷 六（20 分）',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 14 },
    question: r`设 $X_1,X_2,\cdots,X_n$（$n\ge2$）独立同分布于 $N(\mu,\sigma^2)$，$\sigma^2>0$，记
$$\bar X=\frac{1}{n}\sum_{i=1}^{n}X_i,\qquad S^2=\frac{1}{n-1}\sum_{i=1}^{n}(X_i-\bar X)^2.$$
取 $n$ 阶正交矩阵 $A$，其第一行为 $\left(\frac{1}{\sqrt n},\cdots,\frac{1}{\sqrt n}\right)$。令 $Y=AX$，其中 $X=(X_1,\cdots,X_n)'$，$Y=(Y_1,\cdots,Y_n)'$。

**(1)**（7 分）求 $Y$ 的分布，并证明 $Y_1$ 与 $(Y_2,\cdots,Y_n)'$ 相互独立；写出 $Y_1$ 的分布。

**(2)**（7 分）求在 $\bar X=x$ 条件下 $X=(X_1,\cdots,X_n)'$ 的条件分布（指出其为退化正态分布并写出条件均值向量与条件协方差矩阵），进而写出 $E[X_1\mid\bar X]$、$\operatorname{Var}(X_1\mid\bar X)$ 与 $\operatorname{Cov}(X_1,X_2\mid\bar X)$。

**(3)**（6 分）证明 $\dfrac{(n-1)S^2}{\sigma^2}\sim\chi^2(n-1)$，并说明它与 $\bar X$ 相互独立。`,
    answer: r`**(1)** $Y\sim N\left(A\mu\mathbf{1},\ \sigma^2I_n\right)$，$Y_1\sim N\left(\sqrt n\,\mu,\ \sigma^2\right)$，且 $Y_1$ 与 $(Y_2,\cdots,Y_n)'$ 独立；
**(2)** $X\mid\bar X=x\sim N\left(x\mathbf{1},\ \sigma^2\left(I_n-\frac{1}{n}\mathbf{1}\mathbf{1}'\right)\right)$（退化），
$$E[X_1\mid\bar X]=\bar X,\qquad \operatorname{Var}(X_1\mid\bar X)=\frac{n-1}{n}\sigma^{2},\qquad \operatorname{Cov}(X_1,X_2\mid\bar X)=-\frac{\sigma^{2}}{n};$$
**(3)** $\dfrac{(n-1)S^2}{\sigma^2}=\sum_{i=2}^{n}\left(\dfrac{Y_i}{\sigma}\right)^{2}\sim\chi^2(n-1)$，只依赖 $Y_2,\cdots,Y_n$，故与 $Y_1$（从而与 $\bar X$）独立。`,
    solution: r`**思路**：正交变换把协方差阵对角化，独立性立即到手；再由保长度把平方和拆成两部分。

**骨架**：

1. $Y=AX\sim N\left(\mu A\mathbf1,\ A(\sigma^2I_n)A'\right)=N\left(\mu A\mathbf1,\ \sigma^2I_n\right)$，协方差为对角阵，故 $Y_1,\cdots,Y_n$ 相互独立；
2. $A$ 第一行为 $\left(\frac{1}{\sqrt n},\cdots,\frac{1}{\sqrt n}\right)$，故 $Y_1=\sqrt n\bar X\sim N(\sqrt n\mu,\sigma^2)$，且与 $(Y_2,\cdots,Y_n)'$ 独立；
3. 条件分布：$X\mid\bar X=x\sim N\left(x\mathbf1,\ \Sigma_c\right)$，$\Sigma_c=\sigma^2\left(I_n-\frac1n\mathbf1\mathbf1'\right)$，秩 $n-1$ 故为退化正态；读出
$$E[X_1\mid\bar X]=\bar X,\quad \operatorname{Var}(X_1\mid\bar X)=\frac{n-1}{n}\sigma^{2},\quad \operatorname{Cov}(X_1,X_2\mid\bar X)=-\frac{\sigma^{2}}{n};$$
4. 保长度：$\sum_{i=1}^n(X_i-\bar X)^2=\sum_{i=1}^nY_i^2-n\bar X^2=\sum_{i=2}^nY_i^2$；
5. 故 $\dfrac{(n-1)S^2}{\sigma^2}=\sum_{i=2}^n\left(\dfrac{Y_i}{\sigma}\right)^2\sim\chi^2(n-1)$；它只用 $Y_2,\cdots,Y_n$，与 $Y_1$（即 $\bar X$）独立。

**一句话总结**：正交变换把"样本均值"与"样本方差"分到两组正交坐标上，自由度 $n-1$ 由此而来。`
  },
  {
    id: 'PR-22',
    level: 'college',
    subject: '概率论',
    title: '仅用二阶矩证明中心极限定理',
    tags: ['中心极限定理', 'Lindeberg 条件', '特征函数', '截断'],
    difficulty: 5,
    source: '概率论期末模拟试卷 七（20 分）',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 18 },
    question: r`设 $\{X_k\}_{k\ge1}$ 独立同分布，$EX_1=0$，$\operatorname{Var}X_1=1$。本题只假定二阶矩有限（不假定更高阶矩存在），记 $S_n=\sum_{k=1}^{n}X_k$，目标是证明
$$\frac{S_n}{\sqrt n}\xrightarrow{\ d\ }N(0,1)\qquad(n\to\infty).$$
为此令
$$X_{nk}=\frac{X_k}{\sqrt n}\ (1\le k\le n),\qquad Y_{nk}=X_{nk}\mathbf{1}\{|X_{nk}|\le\varepsilon\},\quad\varepsilon>0.$$

**(1)**（7 分）证明对任意 $\varepsilon>0$，Lindeberg 条件成立：
$$\sum_{k=1}^{n}E\left[X_{nk}^2\mathbf{1}\{|X_{nk}|>\varepsilon\}\right]\longrightarrow 0\qquad(n\to\infty);$$
并对 $X_1=E_1-1$（$E_1\sim\operatorname{Exp}(1)$）写出该和的显式表达式，验证其趋于 $0$。

**(2)**（6 分）证明当 $n$ 充分大时
(a) $\sum_{k=1}^{n}EY_{nk}^2\ge 1-\varepsilon$；(b) $\sum_{k=1}^{n}E|Y_{nk}|^3\le\varepsilon$；(c) $\left|\sum_{k=1}^{n}EY_{nk}\right|\le\varepsilon$。

**(3)**（7 分）用特征函数的三阶 Taylor 展开证明
$$\sum_{k=1}^{n}Y_{nk}\xrightarrow{\ d\ }N(0,1);$$
再说明由 $\sum_{k=1}^{n}E(X_{nk}-Y_{nk})^2\to0$ 与 Slutsky 引理即可完成整个证明。`,
    answer: r`结论：$\dfrac{S_n}{\sqrt n}\xrightarrow{d}N(0,1)$。各小问按 Lindeberg 截断法依次完成。`,
    solution: r`**思路**：Lindeberg 截断法四步——验条件、控截断误差、三阶 Taylor、换回原变量。

**骨架**：

1. Lindeberg 条件：本题 $s_n^2=n\cdot\frac1n=1$，故
$$\sum_{k=1}^{n}E\left[X_{nk}^2\mathbf1\{|X_{nk}|>\varepsilon\}\right]=E\left[X_1^{2}\mathbf1\{|X_1|>\varepsilon\sqrt n\}\right]\longrightarrow 0,$$
由 $X_1^2$ 可积 + 示性函数逐点趋于零，用控制收敛定理；
2. 截断误差：$\sum_{k=1}^nE\left(X_{nk}-Y_{nk}\right)^2=\sum_{k=1}^nE\left[X_{nk}^2\mathbf1\{|X_{nk}|>\varepsilon\}\right]\to0$，这是"用 $Y$ 代 $X$"不改极限的依据；
3. 三阶 Taylor：$\log\varphi_n(t)=\sum_k\left(itEY_{nk}-\frac{t^2}{2}EY_{nk}^2+O\left(E|Y_{nk}|^3\right)\right)$，由 (a)(b)(c) 分别把一阶、二阶、三阶项送到 $0$、$-\frac{t^2}{2}$、$0$，得 $\varphi_n(t)\to e^{-t^2/2}$；
4. 换回：$\sum(Y_{nk}-X_{nk})\xrightarrow{P}0$，由 Slutsky 引理 $S_n/\sqrt n\xrightarrow{d}N(0,1)$。

**意义**：中心极限定理只需二阶矩；代价是必须先截断，否则 $Y$ 的三阶矩不存在。`
  },
  {
    id: 'PR-23',
    level: 'college',
    subject: '概率论',
    title: '附加题：加权阵列的 CLT 与函数变换',
    tags: ['中心极限定理', '加权和', 'δ-方法', 'Slutsky 引理'],
    difficulty: 5,
    source: '概率论期末模拟试卷 附加题（20 分）',
    added: '2026-12-01',
    paper: { file: 'assets/pdf/probability-final-mock-solutions.pdf', page: 21 },
    question: r`设 $\{X_k\}_{k\ge1}$ 独立同分布，$EX_1=0$，$\operatorname{Var}X_1=1$，三阶绝对矩 $\beta=E|X_1|^3<\infty$。又设实数列 $\{a_k\}_{k\ge1}$ 满足
$$|a_k|\le M\quad(k=1,2,\cdots;\ M>0\ \text{为常数}),\qquad \frac{1}{n}\sum_{k=1}^{n}a_k^{2}\longrightarrow a^{2}>0\quad(n\to\infty).$$
给定实数 $b$，令
$$Y_k=a_kX_k+b\ (k\ge1),\qquad \bar Y_n=\frac{1}{n}\sum_{k=1}^{n}Y_k,\qquad A_n^{2}=\sum_{k=1}^{n}a_k^{2}\ (n\ge1).$$

**(1)**（10 分）证明 $\sqrt n\left(\bar Y_n-b\right)$ 依分布收敛于正态分布，并求出该正态分布的均值与方差。

**(2)**（10 分）求
$$\sqrt n\left(\frac{e^{\bar Y_n}-e^{b}}{1+\bar Y_n^{2}}\right)$$
的极限分布。`,
    answer: r`**(1)** $\sqrt n\left(\bar Y_n-b\right)\xrightarrow{d}N\left(0,\ a^{2}\right)$；
**(2)** 极限为
$$N\!\left(0,\ \frac{a^{2}e^{2b}}{\left(1+b^{2}\right)^{2}}\right).$$`,
    solution: r`**思路**：先说明为什么不能套独立同分布的 CLT，再用 Lyapunov 条件处理非等分布阵列，最后用 $\delta$-方法与 Slutsky 处理函数变换。

**骨架**：

1. $Y_k-b=a_kX_k$ 相互独立但方差 $a_k^{2}$ 随 $k$ 变化，**不同分布**，故不能用独立同分布的 CLT；
2. 取 $Z_k=a_kX_k$，则 $EZ_k=0$、$\operatorname{Var}Z_k=a_k^{2}$、$E|Z_k|^{3}=\beta|a_k|^{3}\le\beta M^{3}$；令 $Z_{nk}=Z_k/\sqrt n$，$s_n^{2}=\dfrac{1}{n}A_n^{2}\to a^{2}$，则 $\delta=1$ 的 Lyapunov 条件
$$\frac{1}{s_n^{3}}\sum_{k=1}^{n}E\left|Z_{nk}\right|^{3}=\frac{1}{s_n^{3}}\cdot\frac{\beta}{n^{3/2}}\sum_{k=1}^{n}\left|a_k\right|^{3}\le\frac{\beta M^{3}}{\sqrt n\,s_n^{3}}\longrightarrow 0,$$
故 $\sqrt n\left(\bar Y_n-b\right)\xrightarrow{d}N(0,a^{2})$；
3. 第 (2) 问：对 $g(y)=e^{y}$（$g'(b)=e^{b}$）用 $\delta$-方法，得
$$\sqrt n\left(e^{\bar Y_n}-e^{b}\right)\xrightarrow{\ d\ }N\!\left(0,\ a^{2}e^{2b}\right);$$
4. 又 $\bar Y_n\xrightarrow{P}b$，由连续映射得 $\dfrac{1}{1+\bar Y_n^{2}}\xrightarrow{P}\dfrac{1}{1+b^{2}}$；
5. 由 Slutsky 引理相乘：
$$\sqrt n\cdot\frac{e^{\bar Y_n}-e^{b}}{1+\bar Y_n^{2}}\xrightarrow{\ d\ }N\!\left(0,\ \frac{a^{2}e^{2b}}{\left(1+b^{2}\right)^{2}}\right).$$

**要点**：分母只起"乘一个依概率收敛的常数"的作用，不必对整个分式求导；这也是 Slutsky 引理最实用的形态。`
  },
  {
    id: 'PR-24',
    level: 'college',
    subject: '概率论',
    title: '指数样本的第二大次序统计量',
    tags: ['次序统计量', '间隔法', '无记忆性'],
    difficulty: 4,
    source: '概率论期末考试（最终版） 一(7)',
    added: '2026-12-02',
    paper: { file: 'assets/pdf/prob-exam-final-solutions.pdf', page: 5 },
    question: r`设 $X_1,X_2,\cdots,X_{2027}$ 相互独立，均服从参数为 $\lambda>0$ 的指数分布。把它们从小到大排成次序统计量
$$X_{(1)}\le X_{(2)}\le\cdots\le X_{(2027)},$$
则第二大者 $X_{(2026)}$ 的期望与方差分别为 $EX_{(2026)}=$＿＿＿，$\operatorname{Var}X_{(2026)}=$＿＿＿。`,
    answer: r`$EX_{(2026)}=\dfrac{1}{\lambda}\displaystyle\sum_{m=2}^{2027}\dfrac{1}{m}$，$\operatorname{Var}X_{(2026)}=\dfrac{1}{\lambda^{2}}\displaystyle\sum_{m=2}^{2027}\dfrac{1}{m^{2}}$`,
    solution: r`**思路**：别去碰 $X_{(n-1)}$ 的密度（要积 $x\,p(x)$，很繁），改看**相邻次序统计量的差**——指数分布的无记忆性让这些差彼此独立，期望方差直接相加。

**骨架**：

1. **造间隔**：令 $X_{(0)}=0$，$S_k=X_{(k)}-X_{(k-1)}$（$k=1,\dots,n$，$n=2027$）。已知前 $k-1$ 个次序值后，剩下的 $n-k+1$ 个变量都大于 $X_{(k-1)}$；由无记忆性，它们超出 $X_{(k-1)}$ 的部分仍独立同服从 $\mathrm{Exp}(\lambda)$，于是再取最小所得增量
$$S_k\sim\mathrm{Exp}\big((n-k+1)\lambda\big),\quad ES_k=\frac{1}{(n-k+1)\lambda},\quad \operatorname{Var}S_k=\frac{1}{(n-k+1)^{2}\lambda^{2}}.$$
并且 $S_1,\dots,S_n$ 相互**独立**（对 $k$ 归纳即得）。

2. **把 $X_{(n-1)}$ 拆成前缀和**：$X_{(n-1)}=S_1+S_2+\cdots+S_{n-1}$。由独立性，期望与方差直接相加：
$$EX_{(n-1)}=\sum_{k=1}^{n-1}\frac{1}{(n-k+1)\lambda}=\frac{1}{\lambda}\sum_{m=2}^{n}\frac{1}{m},$$
$$\operatorname{Var}X_{(n-1)}=\sum_{k=1}^{n-1}\frac{1}{(n-k+1)^{2}\lambda^{2}}=\frac{1}{\lambda^{2}}\sum_{m=2}^{n}\frac{1}{m^{2}}.$$

3. **代 $n=2027$**：即得上两式，例如 $EX_{(2026)}=\dfrac{1}{\lambda}\left(\dfrac12+\dfrac13+\cdots+\dfrac{1}{2027}\right)$，方差各项再平方。

**要点**：$X_{(2026)}$ 是"第二大"，不是最大值；它等于前 $n-1$ 个间隔之和，漏掉的是最后一个间隔 $S_n\sim\mathrm{Exp}(\lambda)$。由此还能秒得 $\operatorname{Var}X_{(n)}=\operatorname{Var}X_{(n-1)}+\dfrac{1}{\lambda^{2}}$——最大值的波动比第二大者多出的部分，正来自这个"独大"的间隔。

**另解（尾概率）**：$X_{(n-1)}>t$ 当且仅当至少两个 $X_i$ 超过 $t$，记 $p=e^{-\lambda t}$，则
$$EX_{(n-1)}=\int_0^{\infty}\Big[1-(1-p)^{n}-np(1-p)^{n-1}\Big]dt,$$
换元 $u=1-p$ 后逐项积分同样得到上式，可用来校验。`
  },
  {
    id: 'PR-25',
    level: 'college',
    subject: '概率论',
    title: '二项分布的泊松极限（对数型参数）',
    tags: ['泊松定理', '依分布收敛', '泰勒展开'],
    difficulty: 3,
    source: '概率论期末考试（最终版） 一(8)',
    added: '2026-12-02',
    paper: { file: 'assets/pdf/prob-exam-final-solutions.pdf', page: 6 },
    question: r`设
$$X_n\sim B\left(n,\ \ln\left(1+\frac{2}{n}+\frac{4}{n^{2}}\right)\right),\qquad n\ge1.$$
则 $X_n$ 依分布收敛到的极限分布为＿＿＿。`,
    answer: r`参数为 $2$ 的泊松分布，即 $P(2)$：$P(X_n=k)\to\dfrac{e^{-2}2^{k}}{k!}\ (k=0,1,2,\cdots)$`,
    solution: r`**思路**：泊松定理只要两个条件——$p_n\to0$ 且 $np_n\to\lambda$。这里全部难点在把 $np_n$ 的极限算出来。

**骨架**：

1. 记 $p_n=\ln\left(1+u_n\right)$，其中 $u_n=\dfrac{2}{n}+\dfrac{4}{n^{2}}\to0$。

2. 用 $\ln(1+u)=u-\dfrac{u^{2}}{2}+O(u^{3})$：
$$np_n=n u_n-\frac{n}{2}u_n^{2}+O\left(nu_n^{3}\right).$$
直接看出 $nu_n=2+\dfrac{4}{n}\to2$，且
$$\frac{n}{2}u_n^{2}=\frac{n}{2}\cdot\frac{4}{n^{2}}\left(1+\frac{2}{n}\right)^{2}=\frac{2}{n}+O\left(n^{-2}\right)\to0,$$
故 $np_n\to2$。

3. 又 $p_n\to0$，且 $n$ 充分大时 $0<p_n<1$，泊松定理的两个条件满足，于是
$$X_n\stackrel{d}{\longrightarrow}P(2).$$

**校验**：直接算 $P(X_n=k)=\displaystyle\binom{n}{k}p_n^{k}(1-p_n)^{n-k}$。当 $k$ 固定时 $\binom{n}{k}p_n^{k}\sim\dfrac{(np_n)^{k}}{k!}$，而 $(1-p_n)^{n-k}\to e^{-2}$，合起来正是 $\dfrac{2^{k}e^{-2}}{k!}$，与上面一致。

**要点**：$\dfrac{4}{n^{2}}$ 这一项只影响 $O(n^{-1})$ 的修正，不改变极限；考题常见变体是 $p_n=\dfrac{\lambda}{n}+O(n^{-2})$，结论都是 $P(\lambda)$。`
  }
];

/* 按收录日期倒序，供首页“最新添加”使用 */
/* 按「最后变动时间」倒序（updated 优先，否则 added），供首页“最新添加或修改”使用 */
const LATEST = PROBLEMS.slice().sort(function (a, b) {
  var ta = a.updated || a.added || '';
  var tb = b.updated || b.added || '';
  return ta < tb ? 1 : -1;
});

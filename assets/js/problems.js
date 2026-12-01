/* ============================================================
   题库数据文件 —— 林嘉潼 · 数学题库
   ------------------------------------------------------------
   想加题？只需在 PROBLEMS 数组里"复制一段、改内容"即可。
   字段说明：
     id        题目编号（初中 J-01…，高中 S-01…，大学 C-01…）
     level     'junior' | 'senior' | 'college'
     title     题目标题
     tags      [ '知识点', '知识点' ]
     difficulty 难度 1–5（页面显示为小圆点）
     source    出处/年份，可写 "自编 · 2026"
     added     收录日期 'YYYY-MM-DD'（首页"最新添加"按它排序）
     question  题干，支持 $...$ 与 $$...$$ 数学公式
     answer    答案（可留空字符串）
     solution  解析过程，空行分段
   ============================================================ */

const r = String.raw;

const LEVELS = {
  junior: {
    key: 'junior',
    name: '初中',
    full: '初中数学',
    roman: 'Ⅰ',
    accent: '#1b3a5f',
    tagline: '中考与竞赛基础',
    desc: '代数变形、方程与不等式、函数初步、平面几何与数论入门。'
  },
  senior: {
    key: 'senior',
    name: '高中',
    full: '高中数学',
    roman: 'Ⅱ',
    accent: '#0f5f5b',
    tagline: '高考与强基',
    desc: '数列、不等式、导数、解析几何、概率统计与立体几何。'
  },
  college: {
    key: 'college',
    name: '大学',
    full: '大学数学',
    roman: 'Ⅲ',
    accent: '#6d2a3c',
    tagline: '数学分析与代数',
    desc: '极限、积分、级数、线性代数、多元微积分与概率论。'
  }
};

const PROBLEMS = [

  /* ======================= 初中 ======================= */
  {
    id: 'J-01',
    level: 'junior',
    title: '四次式的因式分解',
    tags: ['因式分解', '代数变形'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-28',
    question: r`分解因式：$$x^4+4$$`,
    answer: r`$(x^2-2x+2)(x^2+2x+2)$`,
    solution: r`直接看不出公因式，但 $x^4+4$ 与 $(x^2+2)^2$ 只相差一项，可用**配方 + 平方差**：
$$x^4+4=(x^2+2)^2-4x^2=(x^2+2)^2-(2x)^2$$
再用平方差公式 $a^2-b^2=(a-b)(a+b)$：
$$x^4+4=(x^2+2-2x)(x^2+2+2x)$$
两个二次式判别式 $\Delta=4-8<0$，在实数范围内不能再分解。

注：$x^4+4y^4$ 同理可分解，这是所谓的"苏菲·热尔曼恒等式"。`
  },
  {
    id: 'J-02',
    level: 'junior',
    title: '倒数关系的平方',
    tags: ['代数变形', '分式'],
    difficulty: 1,
    source: '自编 · 2026',
    added: '2026-11-27',
    question: r`已知 $x+\dfrac{1}{x}=3$，求 $x^2+\dfrac{1}{x^2}$ 的值。`,
    answer: r`$7$`,
    solution: r`把已知式两边平方：
$$\left(x+\frac{1}{x}\right)^2=x^2+2+\frac{1}{x^2}=9$$
所以 $x^2+\dfrac{1}{x^2}=9-2=7$。

要点：看到 $x+\frac1x$ 与 $x^2+\frac1{x^2}$，第一反应就该是"平方后中间多出常数 $2$"。`
  },
  {
    id: 'J-03',
    level: 'junior',
    title: '闭区间上二次函数的最值',
    tags: ['二次函数', '最值'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-26',
    question: r`求函数 $y=x^2-4x+3$ 在区间 $[0,3]$ 上的最大值与最小值。`,
    answer: r`最大值 $3$（$x=0$ 时），最小值 $-1$（$x=2$ 时）`,
    solution: r`配方：$y=(x-2)^2-1$，开口向上，对称轴 $x=2$。

因为 $x=2\in[0,3]$，顶点取到最小值 $y_{\min}=-1$。

最大值在端点处比较：
$$f(0)=3,\qquad f(3)=9-12+3=0$$
故 $y_{\max}=f(0)=3$。

易错点：只算顶点就下结论。闭区间上的最值必须"顶点 + 端点"一起比。`
  },
  {
    id: 'J-04',
    level: 'junior',
    title: '直径所对的圆周角',
    tags: ['圆', '平面几何'],
    difficulty: 1,
    source: '自编 · 2026',
    added: '2026-11-24',
    question: r`$AB$ 是 $\odot O$ 的直径，点 $C$ 在圆上且不与 $A,B$ 重合，$\angle CAB=30^\circ$，求 $\angle ABC$。`,
    answer: r`$60^\circ$`,
    solution: r`由"直径所对的圆周角是直角"，得
$$\angle ACB=90^\circ$$
于是在 $\triangle ABC$ 中
$$\angle ABC=180^\circ-90^\circ-30^\circ=60^\circ$$

这个性质几乎每份中考卷都会用到，看到"直径"就该条件反射地想 $90^\circ$。`
  },
  {
    id: 'J-05',
    level: 'junior',
    title: '三个连续整数之积被 6 整除',
    tags: ['数论', '整除'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-22',
    question: r`证明：任意三个连续整数之积一定能被 $6$ 整除。`,
    answer: r`证明见解析`,
    solution: r`设三个连续整数为 $n-1,\ n,\ n+1$。

**关于因子 2**：$n-1$ 与 $n$ 一奇一偶，故三者中至少有一个偶数，积含因子 $2$。

**关于因子 3**：三个连续整数除以 $3$ 的余数恰好是 $0,1,2$ 的一个排列，因此必有一个是 $3$ 的倍数，积含因子 $3$。

由 $2$ 与 $3$ 互素，积同时被 $2$ 和 $3$ 整除，故被 $6$ 整除。$\blacksquare$

更一般的结论：$k$ 个连续整数之积被 $k!$ 整除（即二项式系数 $\binom{n}{k}$ 为整数）。`
  },
  {
    id: 'J-06',
    level: 'junior',
    title: '折叠中的勾股定理',
    tags: ['勾股定理', '折叠'],
    difficulty: 3,
    source: '自编 · 2026',
    added: '2026-11-20',
    question: r`在 $\text{Rt}\,\triangle ABC$ 中，$\angle C=90^\circ$，$AC=6$，$BC=8$。将 $\triangle ACD$ 沿 $AD$ 折叠，使点 $C$ 落在斜边 $AB$ 上的点 $C'$ 处，求 $CD$ 的长。`,
    answer: r`$3$`,
    solution: r`由勾股定理
$$AB=\sqrt{6^2+8^2}=10$$

折叠保持长度与角度不变，故
$$AC'=AC=6,\qquad C'D=CD,\qquad \angle AC'D=\angle C=90^\circ$$
于是 $BC'=AB-AC'=10-6=4$，且 $\angle BC'D=90^\circ$。

设 $CD=C'D=x$，则 $BD=BC-CD=8-x$。在 $\text{Rt}\,\triangle BC'D$ 中用勾股定理：
$$x^2+4^2=(8-x)^2
\;\Longrightarrow\; x^2+16=64-16x+x^2
\;\Longrightarrow\; 16x=48$$
解得 $x=3$，即 $CD=3$。

折叠题的通用套路：把每次折叠翻译成"等长"与"等角"两组条件，剩下的交给勾股或相似。`
  },

  /* ======================= 高中 ======================= */
  {
    id: 'S-01',
    level: 'senior',
    title: '一阶线性递推的通项',
    tags: ['数列', '递推'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-29',
    question: r`数列 $\{a_n\}$ 满足 $a_1=1$，$a_{n+1}=2a_n+1\ (n\ge 1)$，求通项公式。`,
    answer: r`$a_n=2^n-1$`,
    solution: r`对递推式两边同时加 $1$：
$$a_{n+1}+1=2a_n+2=2(a_n+1)$$
所以 $\{a_n+1\}$ 是首项 $a_1+1=2$、公比 $2$ 的等比数列：
$$a_n+1=2\cdot 2^{n-1}=2^n$$
故 $a_n=2^n-1$。

验算：$a_1=1$，$a_2=3$，$a_3=7$，与递推一致。

一般地，$a_{n+1}=pa_n+q\ (p\ne 1)$ 都可这样"加 $\frac{q}{p-1}$"化为等比。`
  },
  {
    id: 'S-02',
    level: 'senior',
    title: '和为定值的倒数和',
    tags: ['不等式', '基本不等式'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-28',
    question: r`已知 $a>0,\ b>0$ 且 $a+b=1$，求 $\dfrac{1}{a}+\dfrac{1}{b}$ 的最小值。`,
    answer: r`$4$（当 $a=b=\dfrac12$ 时取得）`,
    solution: r`**方法一（乘 1 法）**：把待求式乘以 $a+b=1$，
$$\frac{1}{a}+\frac{1}{b}=\left(\frac{1}{a}+\frac{1}{b}\right)(a+b)=2+\frac{b}{a}+\frac{a}{b}$$
由基本不等式 $\dfrac{b}{a}+\dfrac{a}{b}\ge 2\sqrt{\dfrac{b}{a}\cdot\dfrac{a}{b}}=2$，故原式 $\ge 4$。

等号成立当且仅当 $a=b=\dfrac12$。

**方法二（柯西不等式）**：
$$\left(\frac1a+\frac1b\right)(a+b)\ge\left(1+1\right)^2=4$$

几何意义：$\frac1a+\frac1b$ 的最小值就是 $4$，这是"调和—算术"关系的一个具体情形。`
  },
  {
    id: 'S-03',
    level: 'senior',
    title: '三次函数的极值',
    tags: ['导数', '极值'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-27',
    question: r`求函数 $f(x)=x^3-3x$ 的极大值与极小值。`,
    answer: r`极大值 $f(-1)=2$，极小值 $f(1)=-2$`,
    solution: r`$$f'(x)=3x^2-3=3(x-1)(x+1)$$
令 $f'(x)=0$ 得 $x=\pm1$。

判断导数的符号：当 $x<-1$ 时 $f'(x)>0$，$f$ 递增；当 $-1<x<1$ 时 $f'(x)<0$，$f$ 递减；当 $x>1$ 时 $f'(x)>0$，$f$ 递增。

故 $f$ 在 $x=-1$ 处取极大值
$$f(-1)=-1+3=2$$
在 $x=1$ 处取极小值
$$f(1)=1-3=-2$$

注意：$f'(x_0)=0$ 只是取极值的必要条件，"导数变号"才是判据。`
  },
  {
    id: 'S-04',
    level: 'senior',
    title: '椭圆上的点到定直线的距离',
    tags: ['解析几何', '参数方程', '三角'],
    difficulty: 4,
    source: '自编 · 2026',
    added: '2026-11-25',
    question: r`椭圆 $\dfrac{x^2}{4}+y^2=1$ 上的点到直线 $x+y-4=0$ 的距离的最小值是多少？`,
    answer: r`$\dfrac{4-\sqrt5}{\sqrt2}=\dfrac{4\sqrt2-\sqrt{10}}{2}$`,
    solution: r`设椭圆上一点 $P(2\cos\theta,\ \sin\theta)$，则 $P$ 到直线的距离为
$$d=\frac{|2\cos\theta+\sin\theta-4|}{\sqrt2}$$
因为 $2\cos\theta+\sin\theta\le\sqrt{2^2+1^2}=\sqrt5<4$，绝对值可直接去掉：
$$d=\frac{4-(2\cos\theta+\sin\theta)}{\sqrt2}$$
要使 $d$ 最小，只需 $2\cos\theta+\sin\theta$ 最大。由辅助角公式
$$2\cos\theta+\sin\theta=\sqrt5\sin(\theta+\varphi)\le\sqrt5$$
（其中 $\tan\varphi=2$），等号可取到。于是
$$d_{\min}=\frac{4-\sqrt5}{\sqrt2}=\frac{4\sqrt2-\sqrt{10}}{2}$$

另一种视角：把直线平移至与椭圆相切，两平行线间的距离即为所求最小值。`
  },
  {
    id: 'S-05',
    level: 'senior',
    title: '不放回抽球',
    tags: ['概率', '组合计数'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-23',
    question: r`袋中有 $3$ 个红球、$2$ 个白球，从中不放回地随机取出 $2$ 个球，求恰好取到一个红球一个白球的概率。`,
    answer: r`$\dfrac35$`,
    solution: r`基本事件总数为 $C_5^2=10$。

有利事件：先从 $3$ 个红球中取 $1$ 个，再从 $2$ 个白球中取 $1$ 个：
$$C_3^1\cdot C_2^1=3\times2=6$$
故
$$P=\frac{6}{10}=\frac35$$

也可以按顺序算：$P=\dfrac{3}{5}\cdot\dfrac{2}{4}+\dfrac{2}{5}\cdot\dfrac{3}{4}=\dfrac{6}{20}+\dfrac{6}{20}=\dfrac35$，结果一致。`
  },
  {
    id: 'S-06',
    level: 'senior',
    title: '三个正弦之积',
    tags: ['三角恒等变换', '积化和差'],
    difficulty: 4,
    source: '自编 · 2026',
    added: '2026-11-21',
    question: r`求 $\sin10^\circ\sin50^\circ\sin70^\circ$ 的值。`,
    answer: r`$\dfrac18$`,
    solution: r`先用积化和差处理后两个因子：
$$\sin50^\circ\sin70^\circ=\frac{\cos20^\circ-\cos120^\circ}{2}=\frac{\cos20^\circ+\frac12}{2}$$
于是原式
$$=\sin10^\circ\cdot\frac{\cos20^\circ+\frac12}{2}=\frac{\sin10^\circ\cos20^\circ}{2}+\frac{\sin10^\circ}{4}$$
再用一次积化和差，$\sin10^\circ\cos20^\circ=\dfrac{\sin30^\circ+\sin(-10^\circ)}{2}=\dfrac{\frac12-\sin10^\circ}{2}$，代入得
$$=\frac{1}{4}\left(\frac12-\sin10^\circ\right)+\frac{\sin10^\circ}{4}=\frac18$$

这类"角度成等差"的连乘积，标准解法就是成对使用积化和差，最后消去剩余项。`
  },
  {
    id: 'S-07',
    level: 'senior',
    title: '正方体中异面直线所成角',
    tags: ['立体几何', '空间向量'],
    difficulty: 3,
    source: '自编 · 2026',
    added: '2026-11-19',
    question: r`棱长为 $2$ 的正方体 $ABCD\text{-}A_1B_1C_1D_1$ 中，求异面直线 $AB_1$ 与 $BC_1$ 所成的角。`,
    answer: r`$60^\circ$`,
    solution: r`建系：以 $A$ 为原点，$AB,AD,AA_1$ 为 $x,y,z$ 轴，则
$$A(0,0,0),\quad B(2,0,0),\quad C(2,2,0),\quad B_1(2,0,2),\quad C_1(2,2,2)$$
方向向量
$$\vec{AB_1}=(2,0,2),\qquad \vec{BC_1}=(0,2,2)$$
于是
$$\cos\langle\vec{AB_1},\vec{BC_1}\rangle=\frac{2\cdot0+0\cdot2+2\cdot2}{\sqrt8\cdot\sqrt8}=\frac{4}{8}=\frac12$$
异面直线所成角取锐角或直角，故所成角为 $60^\circ$。

几何解法：$BC_1\parallel AD_1$，于是所求角等于 $\angle B_1AD_1$；而 $\triangle AB_1D_1$ 三边都是面对角线，为正三角形，故为 $60^\circ$。`
  },

  /* ======================= 大学 ======================= */
  {
    id: 'C-01',
    level: 'college',
    title: '一个经典的三阶无穷小极限',
    tags: ['极限', '等价无穷小'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-30',
    question: r`求 $\displaystyle\lim_{x\to 0}\frac{\tan x-\sin x}{x^3}$。`,
    answer: r`$\dfrac12$`,
    solution: r`**方法一（恒等变形 + 等价无穷小）**
$$\tan x-\sin x=\frac{\sin x}{\cos x}-\sin x=\sin x\cdot\frac{1-\cos x}{\cos x}$$
当 $x\to0$ 时，$\sin x\sim x$，$1-\cos x\sim\dfrac{x^2}{2}$，$\cos x\to1$，故
$$\tan x-\sin x\sim x\cdot\frac{x^2}{2}=\frac{x^3}{2}$$
从而原极限为 $\dfrac12$。

**方法二（泰勒展开）**
$$\tan x=x+\frac{x^3}{3}+o(x^3),\qquad \sin x=x-\frac{x^3}{6}+o(x^3)$$
相减得 $\tan x-\sin x=\dfrac{x^3}{2}+o(x^3)$，结论相同。

这类题的关键认识：$\tan x-\sin x$ 是 $3$ 阶无穷小，不能用"$\tan x\sim x$、$\sin x\sim x$，相减得 $0$"这种错误做法。`
  },
  {
    id: 'C-02',
    level: 'college',
    title: '对数正弦的定积分',
    tags: ['定积分', '对称性'],
    difficulty: 4,
    source: '自编 · 2026',
    added: '2026-11-29',
    question: r`计算 $\displaystyle I=\int_0^{\pi/2}\ln(\sin x)\,dx$。`,
    answer: r`$I=-\dfrac{\pi}{2}\ln 2$`,
    solution: r`令 $x=\dfrac{\pi}{2}-t$，由 $\sin\left(\frac\pi2-t\right)=\cos t$ 得
$$I=\int_0^{\pi/2}\ln(\cos x)\,dx$$
两式相加：
$$2I=\int_0^{\pi/2}\ln(\sin x\cos x)\,dx=\int_0^{\pi/2}\ln\left(\frac{\sin 2x}{2}\right)dx=-\frac{\pi}{2}\ln2+\int_0^{\pi/2}\ln(\sin 2x)\,dx$$
下面证明 $\displaystyle\int_0^{\pi/2}\ln(\sin 2x)\,dx=I$。令 $u=2x$：
$$\int_0^{\pi/2}\ln(\sin 2x)\,dx=\frac12\int_0^{\pi}\ln(\sin u)\,du=\frac12\left(\int_0^{\pi/2}\ln(\sin u)\,du+\int_{\pi/2}^{\pi}\ln(\sin u)\,du\right)$$
第二项令 $u=\pi-v$ 化为 $\int_0^{\pi/2}\ln(\sin v)\,dv$，两项都是 $I$，故该积分为 $I$。

代回得 $2I=-\dfrac{\pi}{2}\ln2+I$，即
$$I=-\frac{\pi}{2}\ln2\approx-1.0888$$

这个积分是"不能用初等函数表示原函数，但可算"的典型例子，对称性技巧值得记住。`
  },
  {
    id: 'C-03',
    level: 'college',
    title: '实对称矩阵的正交对角化',
    tags: ['线性代数', '特征值'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-26',
    question: r`设 $A=\begin{pmatrix}2&1\\1&2\end{pmatrix}$，求 $A$ 的特征值、一组标准正交特征向量，并写出正交对角化 $A=Q\Lambda Q^{\mathsf T}$。`,
    answer: r`$\lambda_1=3,\ \lambda_2=1$；$q_1=\frac{1}{\sqrt2}(1,1)^{\mathsf T},\ q_2=\frac{1}{\sqrt2}(1,-1)^{\mathsf T}$；$Q=\frac{1}{\sqrt2}\begin{pmatrix}1&1\\1&-1\end{pmatrix}$`,
    solution: r`特征多项式
$$\det(\lambda I-A)=\begin{vmatrix}\lambda-2&-1\\-1&\lambda-2\end{vmatrix}=(\lambda-2)^2-1=(\lambda-3)(\lambda-1)$$
故 $\lambda_1=3,\ \lambda_2=1$。

$\lambda_1=3$：解 $(3I-A)x=0$，即 $x_1-x_2=0$，取 $v_1=(1,1)^{\mathsf T}$。

$\lambda_2=1$：解 $(I-A)x=0$，即 $-x_1-x_2=0$，取 $v_2=(1,-1)^{\mathsf T}$。

$v_1\perp v_2$（不同特征值的特征向量自动正交），单位化得
$$q_1=\frac{1}{\sqrt2}\binom11,\qquad q_2=\frac{1}{\sqrt2}\binom1{-1}$$
于是
$$A=Q\Lambda Q^{\mathsf T},\qquad Q=(q_1,q_2),\ \ \Lambda=\begin{pmatrix}3&0\\0&1\end{pmatrix}$$

几何解释：$A$ 表示沿 $y=x$ 方向拉伸 $3$ 倍、沿 $y=-x$ 方向拉伸 $1$ 倍（保持不动）的线性变换。`
  },
  {
    id: 'C-04',
    level: 'college',
    title: '交错级数的收敛类型',
    tags: ['级数', '收敛性'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-24',
    question: r`讨论级数 $\displaystyle\sum_{n=1}^{\infty}\frac{(-1)^{n-1}}{\sqrt n}$ 是绝对收敛、条件收敛还是发散。`,
    answer: r`条件收敛`,
    solution: r`**收敛性**：令 $u_n=\dfrac{1}{\sqrt n}$，则 $\{u_n\}$ 单调递减且 $u_n\to0$，由莱布尼茨判别法，交错级数收敛。

**绝对收敛性**：取绝对值后为
$$\sum_{n=1}^{\infty}\frac{1}{\sqrt n}=\sum_{n=1}^\infty\frac{1}{n^{1/2}}$$
这是 $p=\dfrac12\le1$ 的 $p$ 级数，发散。

故原级数收敛但非绝对收敛，即**条件收敛**。

条件收敛的级数可以经过重排得到任意实数（黎曼重排定理），这是它和绝对收敛级数的本质区别。`
  },
  {
    id: 'C-05',
    level: 'college',
    title: '约束条件下的极小值',
    tags: ['多元微积分', '条件极值'],
    difficulty: 2,
    source: '自编 · 2026',
    added: '2026-11-22',
    question: r`求 $f(x,y)=x^2+y^2$ 在约束 $x+y=1$ 下的最小值，并说明其几何意义。`,
    answer: r`最小值为 $\dfrac12$，在 $\left(\dfrac12,\dfrac12\right)$ 处取得`,
    solution: r`**方法一（消元）**：由约束得 $y=1-x$，代入
$$f=x^2+(1-x)^2=2x^2-2x+1=2\left(x-\frac12\right)^2+\frac12\ge\frac12$$
当 $x=\dfrac12$ 时取等号。

**方法二（拉格朗日乘子法）**：令
$$L=x^2+y^2+\lambda(x+y-1)$$
则
$$\frac{\partial L}{\partial x}=2x+\lambda=0,\qquad \frac{\partial L}{\partial y}=2y+\lambda=0$$
得 $x=y$，结合 $x+y=1$ 得 $x=y=\dfrac12$，此时 $f=\dfrac12$。

**几何意义**：$f$ 是到原点距离的平方，约束是直线 $x+y=1$，故所求即原点到该直线距离的平方：
$$d=\frac{|0+0-1|}{\sqrt2}=\frac{1}{\sqrt2},\qquad d^2=\frac12$$
两者一致。`
  },
  {
    id: 'C-06',
    level: 'college',
    title: '交换积分次序',
    tags: ['重积分', '积分次序'],
    difficulty: 3,
    source: '自编 · 2026',
    added: '2026-11-20',
    question: r`计算 $\displaystyle\int_0^1\!dx\int_x^1 e^{-y^2}\,dy$。`,
    answer: r`$\dfrac12\left(1-e^{-1}\right)$`,
    solution: r`$e^{-y^2}$ 没有初等原函数，按原次序无法积分，必须交换次序。

积分区域为
$$D=\{(x,y):\ 0\le x\le1,\ x\le y\le1\}$$
即由 $y=x$、$y=1$、$x=0$ 围成的三角形。改写为"先 $x$ 后 $y$"：
$$D=\{(x,y):\ 0\le y\le1,\ 0\le x\le y\}$$
于是
$$\int_0^1\!dy\int_0^y e^{-y^2}dx=\int_0^1 y\,e^{-y^2}dy$$
令 $u=y^2,\ du=2y\,dy$，得
$$=\frac12\int_0^1 e^{-u}\,du=\frac12\left(1-e^{-1}\right)$$

经验：见到 $e^{-y^2}$、$\frac{\sin y}{y}$、$\sqrt{1+y^3}$ 这类"积不出来的函数"，第一反应就是交换积分次序。`
  },
  {
    id: 'C-07',
    level: 'college',
    title: '两个均匀分布之和的密度',
    tags: ['概率论', '卷积'],
    difficulty: 3,
    source: '自编 · 2026',
    added: '2026-11-18',
    question: r`设 $X,Y$ 相互独立且都服从 $[0,1]$ 上的均匀分布，求 $Z=X+Y$ 的概率密度函数。`,
    answer: r`$$f_Z(z)=\begin{cases}z,&0\le z\le1\\ 2-z,&1<z\le2\\ 0,&\text{其他}\end{cases}$$`,
    solution: r`由独立性，$(X,Y)$ 在单位正方形 $[0,1]^2$ 上均匀分布，密度为 $1$。用分布函数法：
$$F_Z(z)=P(X+Y\le z)=\iint_{x+y\le z}1\,dxdy$$
即单位正方形被直线 $x+y=z$ 截下的面积。

- 当 $0\le z\le1$：截出等腰直角三角形，面积 $\dfrac{z^2}{2}$，故 $F_Z(z)=\dfrac{z^2}{2}$；
- 当 $1<z\le2$：剩下的右上角小三角形面积为 $\dfrac{(2-z)^2}{2}$，故 $F_Z(z)=1-\dfrac{(2-z)^2}{2}$；
- 当 $z<0$ 时 $F_Z=0$，$z>2$ 时 $F_Z=1$。

求导得
$$f_Z(z)=F_Z'(z)=\begin{cases}z,&0<z<1\\ 2-z,&1<z<2\\ 0,&\text{其他}\end{cases}$$
这是一个三角形分布，峰值 $1$ 出现在 $z=1$。

用卷积公式也能得到同样结果：
$$f_Z(z)=\int_{-\infty}^{+\infty}f_X(z-y)f_Y(y)\,dy$$
被积函数在 $0\le z-y\le1$ 且 $0\le y\le1$ 时为 $1$，积分区间长度为 $z$（$0\le z\le1$）或 $2-z$（$1<z\le2$）。`
  }
];

/* 按收录日期倒序，供首页"最新添加"使用 */
const LATEST = PROBLEMS.slice().sort(function (a, b) {
  return a.added < b.added ? 1 : -1;
});

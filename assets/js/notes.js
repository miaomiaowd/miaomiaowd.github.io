/* ============================================================
   知识点数据 —— 林嘉潼大帝 · 知识点模块
   ------------------------------------------------------------
   一章 = 一个 { }，按 no 顺序显示。
     no        章序号（'01'、'02'…）
     title     章标题
     tags      [ '标签', ... ]
     subject   科目
     summary   一句话说明（列表上显示）
     body      正文，$...$ 行内公式，$$...$$ 独立公式，空行分段，**加粗**
   ============================================================ */


const NOTES = [
  {
    no: '01',
    level: 'college',
    subject: '概率论',
    title: '事件与概率',
    tags: ['样本空间', '全概率公式', '贝叶斯公式'],
    summary: '从样本空间到条件概率：加法公式、乘法公式、全概率与贝叶斯。',
    body: String.raw`**样本空间与事件**：随机试验所有可能结果构成样本空间 $\Omega$，事件是 $\Omega$ 的子集。事件间有并、交、差、对立四种运算，对应集合运算。

**概率的公理化定义**（柯尔莫哥洛夫）：映射 $P:\mathcal F\to[0,1]$ 满足
$$P(\Omega)=1,\qquad P\left(\bigcup_{i\ge1}A_i\right)=\sum_{i\ge1}P(A_i)\quad(\text{两两互斥}).$$

**由公理推出的常用公式**：
$$P(A\cup B)=P(A)+P(B)-P(AB),$$
$$P(A\cup B\cup C)=P(A)+P(B)+P(C)-P(AB)-P(AC)-P(BC)+P(ABC),$$
$$P(\bar A)=1-P(A),\qquad P(A-B)=P(A)-P(AB).$$

**古典概型**：$P(A)=\dfrac{|A|}{|\Omega|}$，计数是关键（排列、组合、容斥）。

**几何概型**：$P(A)=\dfrac{\text{measure}(A)}{\text{measure}(\Omega)}$。典型如"会面问题"：$|x-y|\le T$ 的面积比。

**条件概率**：当 $P(B)>0$ 时
$$P(A\mid B)=\frac{P(AB)}{P(B)}.$$

**乘法公式**：$P(AB)=P(B)P(A\mid B)=P(A)P(B\mid A)$，可推广到 $n$ 个事件。

**全概率公式**（$A_1,\cdots,A_n$ 是 $\Omega$ 的划分）：
$$P(B)=\sum_{i=1}^{n}P(A_i)P(B\mid A_i).$$

**贝叶斯公式**：
$$P(A_i\mid B)=\frac{P(A_i)P(B\mid A_i)}{\sum_{j}P(A_j)P(B\mid A_j)}.$$
先验 $P(A_i)$ 经"证据" $B$ 更新为后验 $P(A_i\mid B)$。

**独立性**：$P(AB)=P(A)P(B)$。注意"互斥"与"独立"是两回事——互斥事件（概率非零时）一定不独立。`
  },
  {
    no: '02',
    level: 'college',
    subject: '概率论',
    title: '随机变量及其分布',
    tags: ['分布函数', '常见分布', '正态分布'],
    summary: '分布函数、离散型与连续型，以及六个必须记住的分布。',
    body: String.raw`**分布函数**：$F(x)=P(X\le x)$，单调不减、右连续、$F(-\infty)=0$、$F(+\infty)=1$。

**离散型**：$P(X=x_k)=p_k$，$F$ 是阶梯函数。

**连续型**：$F(x)=\int_{-\infty}^{x}p(t)\,dt$，$p$ 为密度（$p\ge0$，$\int p=1$）。注意 $P(X=x)=0$ 对连续型恒成立。

**必须记住的分布**：

| 分布 | 记号 | 期望 | 方差 |
|---|---|---|---|
| 0-1 分布 | $B(1,p)$ | $p$ | $p(1-p)$ |
| 二项分布 | $B(n,p)$ | $np$ | $np(1-p)$ |
| 泊松分布 | $P(\lambda)$ | $\lambda$ | $\lambda$ |
| 几何分布 | $G(p)$ | $\dfrac{1}{p}$ | $\dfrac{1-p}{p^{2}}$ |
| 均匀分布 | $U(a,b)$ | $\dfrac{a+b}{2}$ | $\dfrac{(b-a)^{2}}{12}$ |
| 指数分布 | $\operatorname{Exp}(\lambda)$ | $\dfrac{1}{\lambda}$ | $\dfrac{1}{\lambda^{2}}$ |
| 正态分布 | $N(\mu,\sigma^{2})$ | $\mu$ | $\sigma^{2}$ |

**两个重要性质**：

- **指数分布无记忆性**：$P(X>s+t\mid X>s)=P(X>t)$。它是连续型中唯一具有无记忆性的分布。
- **正态的可加性**：$X_i$ 相互独立且 $X_i\sim N(\mu_i,\sigma_i^{2})$，则 $\sum a_iX_i\sim N\left(\sum a_i\mu_i,\ \sum a_i^{2}\sigma_i^{2}\right)$。这是"正态向量线性变换仍正态"的一维版本。

**随机变量函数的分布**：设 $y=g(x)$ 严格单调、反函数 $x=h(y)$，则
$$p_Y(y)=p_X\left(h(y)\right)\left|h'(y)\right|.$$
非单调时把每个单调段分别变换后相加。`
  },
  {
    no: '03',
    level: 'college',
    subject: '概率论',
    title: '多维随机变量',
    tags: ['联合分布', '独立性', '雅可比', '卷积'],
    summary: '联合、边缘、条件与变换：二重积分与雅可比行列式是核心工具。',
    body: String.raw`**联合分布函数**：$F(x,y)=P(X\le x,\ Y\le y)$。连续型有密度 $p(x,y)$，满足
$$\int_{-\infty}^{+\infty}\!\!\int_{-\infty}^{+\infty}p(x,y)\,dx\,dy=1.$$

**边缘密度**：$p_X(x)=\int_{-\infty}^{+\infty}p(x,y)\,dy$。

**条件密度**：当 $p_Y(y)>0$ 时
$$p_{X\mid Y}(x\mid y)=\frac{p(x,y)}{p_Y(y)}.$$

**独立性**：$X,Y$ 独立 $\iff F(x,y)=F_X(x)F_Y(y)\iff p(x,y)=p_X(x)p_Y(y)$（几乎处处）。

**判定独立性的实操要点**：密度能写成 $g(x)h(y)$ **且支撑集是矩形**（两个变量的取值范围互不牵制）时才独立。若支撑集是三角形、或上限依赖另一个变量，即使表达式可分离也**不**独立。

**二维随机变量函数（雅可比法）**：设
$$u=g_1(x,y),\qquad v=g_2(x,y)$$
有唯一反解 $x=x(u,v)$、$y=y(u,v)$，则
$$p_{U,V}(u,v)=p_{X,Y}\left(x(u,v),\,y(u,v)\right)\left|\frac{\partial(x,y)}{\partial(u,v)}\right|,$$
其中雅可比行列式
$$J=\begin{vmatrix}\dfrac{\partial x}{\partial u}&\dfrac{\partial x}{\partial v}\\[2pt]\dfrac{\partial y}{\partial u}&\dfrac{\partial y}{\partial v}\end{vmatrix}.$$

**卷积公式**：若 $Z=X+Y$ 且 $X,Y$ 独立，
$$p_Z(z)=\int_{-\infty}^{+\infty}p_X(z-y)\,p_Y(y)\,dy.$$
两个 $U(0,1)$ 之和得到三角形密度；$X_1-X_2$ 得到 $1-|w|$。`
  },
  {
    no: '04',
    level: 'college',
    subject: '概率论',
    title: '数字特征',
    tags: ['期望', '方差', '协方差', '条件期望', '全方差公式'],
    summary: '期望、方差、协方差矩阵与条件期望三公式。',
    body: String.raw`**期望**：$EX=\sum x_kp_k$ 或 $\int x\,p(x)dx$。

**随机变量函数的期望**（不用求分布）：
$$Eg(X)=\int g(x)\,p(x)\,dx.$$

**方差**：$\operatorname{Var}X=E(X-EX)^{2}=EX^{2}-(EX)^{2}$，且 $\operatorname{Var}(aX+b)=a^{2}\operatorname{Var}X$。

**独立时**：$E(XY)=EX\,EY$，$\operatorname{Var}(X\pm Y)=\operatorname{Var}X+\operatorname{Var}Y$。**不独立时**：
$$\operatorname{Var}(X\pm Y)=\operatorname{Var}X+\operatorname{Var}Y\pm2\operatorname{Cov}(X,Y).$$

**协方差与相关系数**：
$$\operatorname{Cov}(X,Y)=E(XY)-EX\,EY,\qquad \rho_{XY}=\frac{\operatorname{Cov}(X,Y)}{\sqrt{\operatorname{Var}X}\sqrt{\operatorname{Var}Y}}\in[-1,1].$$
$\rho=0$ 只说明**不相关**，不说明独立（正态情形除外：二维正态下不相关 $\iff$ 独立）。

**协方差的双线性**（算协方差矩阵的主力工具）：
$$\operatorname{Cov}\left(\sum_i a_iX_i,\ \sum_j b_jY_j\right)=\sum_{i,j}a_ib_j\operatorname{Cov}(X_i,Y_j).$$
若 $\Sigma=\operatorname{Cov}(X)$，则 $\operatorname{Cov}(AX)=A\Sigma A'$。

**条件期望三公式**：
$$E[E(X\mid Y)]=EX\quad(\text{全期望}),$$
$$\operatorname{Var}X=E\left[\operatorname{Var}(X\mid Y)\right]+\operatorname{Var}\left(E[X\mid Y]\right)\quad(\text{全方差}),$$
$$E[g(Y)X\mid Y]=g(Y)E[X\mid Y].$$

**尾概率公式**：对非负随机变量，$EX=\int_0^{\infty}P(X>t)\,dt$。求 $\max$、$\min$ 的期望时极好用。`
  },
  {
    no: '05',
    level: 'college',
    subject: '概率论',
    title: '特征函数与收敛性',
    tags: ['特征函数', '依分布收敛', 'Slutsky', 'δ-方法'],
    summary: '用特征函数把分布问题变成函数问题，以及三类收敛与两个常用工具。',
    body: String.raw`**特征函数**：$\varphi_X(t)=Ee^{itX}$。它总是存在（$|e^{itX}|=1$），且

- $\varphi(0)=1$，$|\varphi(t)|\le1$，$\varphi(-t)=\overline{\varphi(t)}$；
- **独立和**：$\varphi_{X+Y}=\varphi_X\varphi_Y$；
- **线性变换**：$\varphi_{aX+b}(t)=e^{ibt}\varphi_X(at)$；
- **矩**：$E[X^{k}]=\dfrac{\varphi^{(k)}(0)}{i^{k}}$（要求 $k$ 阶矩存在）；
- **反演**：$\varphi$ 与分布函数一一对应（连续点处由反演公式互推）。

**三类收敛**：

| 收敛 | 记号 | 含义 |
|---|---|---|
| 依概率 | $X_n\xrightarrow{P}X$ | $\forall\varepsilon>0,\ P(\lvert X_n-X\rvert>\varepsilon)\to0$ |
| 依分布 | $X_n\xrightarrow{d}X$ | $F_n(x)\to F(x)$（连续点） |
| $r$ 阶矩 | $X_n\xrightarrow{L_r}X$ | $E\lvert X_n-X\rvert^{r}\to0$ |

关系：$L_r\Rightarrow P\Rightarrow d$；若极限是常数，则 $d$ 与 $P$ 等价。

**依分布收敛的等价刻画**：$X_n\xrightarrow{d}X\iff E g(X_n)\to Eg(X)$ 对一切有界连续 $g$ 成立 $\iff\varphi_{X_n}(t)\to\varphi_X(t)$ 逐点成立（**连续性定理**）。

**Slutsky 引理**：$X_n\xrightarrow{d}X$、$Y_n\xrightarrow{P}c$（常数），则
$$X_n+Y_n\xrightarrow{d}X+c,\quad X_nY_n\xrightarrow{d}cX,\quad \frac{X_n}{Y_n}\xrightarrow{d}\frac{X}{c}\ (c\ne0).$$

**$\delta$-方法**：若 $\sqrt n(\bar X_n-\mu)\xrightarrow{d}N(0,\sigma^{2})$，$g'(\mu)\ne0$，则
$$\sqrt n\left[g(\bar X_n)-g(\mu)\right]\xrightarrow{d}N\left(0,\sigma^{2}g'(\mu)^{2}\right).$$
本质是"一阶 Taylor + Slutsky"。`
  },
  {
    no: '06',
    level: 'college',
    subject: '概率论',
    title: '极限定理',
    tags: ['大数定律', '中心极限定理', 'Lindeberg', 'Lyapunov'],
    summary: '从弱大数定律到 Lindeberg–Feller 定理，以及只有二阶矩时的 CLT。',
    body: String.raw`**弱大数定律（辛钦）**：$X_i$ 独立同分布，$EX_1=\mu$ 存在，则
$$\bar X_n=\frac{1}{n}\sum_{i=1}^{n}X_i\xrightarrow{P}\mu.$$
只要求一阶矩存在。

**伯努利大数定律**：频率依概率收敛到概率，是"概率的频率解释"的理论依据。

**中心极限定理（i.i.d. 情形，Lindeberg–Lévy）**：$X_i$ 独立同分布，$EX_1=\mu$、$\operatorname{Var}X_1=\sigma^{2}\in(0,\infty)$，则
$$\frac{S_n-n\mu}{\sigma\sqrt n}\xrightarrow{d}N(0,1).$$
只需**二阶矩存在**，是三阶矩都不必有的结论。

**三角阵列与 Lindeberg–Feller 定理**：设 $X_{nk}$ 关于 $k$ 独立、$EX_{nk}=0$、$s_n^{2}=\sum_k\sigma_{nk}^{2}$。

- **Lindeberg 条件**：$\forall\varepsilon>0$，
$$\frac{1}{s_n^{2}}\sum_{k=1}^{n}E\left[X_{nk}^{2}\mathbf{1}\{|X_{nk}|>\varepsilon s_n\}\right]\longrightarrow 0.$$
- **Feller 条件**：$\max_{1\le k\le n}\dfrac{\sigma_{nk}^{2}}{s_n^{2}}\longrightarrow 0.$

**定理**：Lindeberg 条件成立 $\iff$ Feller 条件成立且 $\dfrac{1}{s_n}\sum_k X_{nk}\xrightarrow{d}N(0,1)$。

**Lyapunov 定理**（更好验证的充分条件）：若存在 $\delta>0$ 使
$$\frac{1}{s_n^{2+\delta}}\sum_{k=1}^{n}E|X_{nk}|^{2+\delta}\longrightarrow 0,$$
则结论成立。最常用 $\delta=1$（三阶绝对矩有限）。

**为什么需要三角阵列**：i.i.d. 的 CLT 要求同分布，而加权和 $\sum a_kX_k$ 中各 $a_k$ 不同，方差 $a_k^{2}$ 各异，必须用非 i.i.d. 的工具（Lindeberg–Feller / Lyapunov）处理。

**只有二阶矩时的证明思路**：截断（$Y_{nk}=X_{nk}\mathbf{1}\{|X_{nk}|\le\varepsilon\}$）→ 对 $Y$ 用三阶 Taylor 展开特征函数 → 证明截断误差依概率趋于零 → Slutsky 换回原变量。`
  },
  {
    no: '07',
    level: 'college',
    subject: '概率论',
    title: '数理统计基础',
    tags: ['χ² 分布', 't 分布', 'F 分布', '样本均值', '样本方差'],
    summary: '三大抽样分布与正态样本的正交分解，t 检验与 F 检验的构造起点。',
    body: String.raw`**三大抽样分布**（均由独立标准正态构造）：

- **$\chi^{2}$ 分布**：$Z_1,\cdots,Z_m$ 独立同分布 $N(0,1)$，则 $\chi^{2}=\sum_{i=1}^{m}Z_i^{2}\sim\chi^{2}(m)$。$E\chi^{2}=m$，$\operatorname{Var}\chi^{2}=2m$。
- **$t$ 分布**：$Z\sim N(0,1)$ 与 $Y\sim\chi^{2}(m)$ 独立，则 $T=\dfrac{Z}{\sqrt{Y/m}}\sim t(m)$。
- **$F$ 分布**：$Y_1\sim\chi^{2}(m)$、$Y_2\sim\chi^{2}(n)$ 独立，则 $F=\dfrac{Y_1/m}{Y_2/n}\sim F(m,n)$，且 $1/F\sim F(n,m)$。

**正态样本的两个基本结论**：设 $X_1,\cdots,X_n$ 独立同分布 $N(\mu,\sigma^{2})$，
$$\bar X\sim N\left(\mu,\ \frac{\sigma^{2}}{n}\right),\qquad
\frac{(n-1)S^{2}}{\sigma^{2}}\sim\chi^{2}(n-1),$$
且 $\bar X$ 与 $S^{2}$ 相互独立。

**正交分解的证明骨架**：取第一行为 $\left(\frac{1}{\sqrt n},\cdots,\frac{1}{\sqrt n}\right)$ 的正交矩阵 $A$，令 $Y=AX$。则

- $Y\sim N(\mu A\mathbf 1,\ \sigma^{2}I_n)$，各分量独立（正交变换把协方差阵对角化）；
- $Y_1=\sqrt n\bar X$；
- $\sum_{i=1}^{n}(X_i-\bar X)^{2}=\sum_{i=2}^{n}Y_i^{2}$（正交变换保长度，消耗掉 $Y_1$ 这一维）。

所以 $(n-1)S^{2}/\sigma^{2}$ 是 $n-1$ 个独立标准正态的平方和，自由度自然是 $n-1$，并且只用到 $Y_2,\cdots,Y_n$，与 $\bar X$ 独立。

**条件分布**：$X\mid\bar X=x\sim N\left(x\mathbf 1,\ \sigma^{2}\left(I_n-\frac{1}{n}\mathbf 1\mathbf 1'\right)\right)$ 是**退化**正态（协方差阵秩 $n-1$）。由此
$$E[X_1\mid\bar X]=\bar X,\quad \operatorname{Var}(X_1\mid\bar X)=\frac{n-1}{n}\sigma^{2},\quad \operatorname{Cov}(X_1,X_2\mid\bar X)=-\frac{\sigma^{2}}{n}.$$
最后一项为负，体现"总和固定时此消彼长"。`
  },
  {
    no: '01',
    level: 'senior',
    subject: '解析几何',
    title: '三角函数与解三角形',
    tags: ['弧度', '诱导公式', '正弦定理', '余弦定理'],
    summary: '解析几何的敲门砖：弧度、同角关系、和差倍角、正余弦定理与斜率弦长的关系。',
    body: String.raw`**角与弧度**：$\pi$ 弧度 $=180^\circ$，弧长 $l=r\theta$，扇形面积 $S=\frac12rl=\frac12r^2\theta$。

**三角函数定义**（终边上一点 $P(x,y)$，$r=|OP|$）：$\sin\alpha=\dfrac{y}{r}$，$\cos\alpha=\dfrac{x}{r}$，$\tan\alpha=\dfrac{y}{x}$。符号由象限决定，"一全正、二正弦、三正切、四余弦"。

**同角关系**：$\sin^2\alpha+\cos^2\alpha=1$，$\tan\alpha=\dfrac{\sin\alpha}{\cos\alpha}$。

**诱导公式**：奇变偶不变，符号看象限（$k\cdot\frac{\pi}{2}\pm\alpha$ 型）。

**和差角**：
$$\sin(\alpha\pm\beta)=\sin\alpha\cos\beta\pm\cos\alpha\sin\beta,\qquad \cos(\alpha\pm\beta)=\cos\alpha\cos\beta\mp\sin\alpha\sin\beta,$$
$$\tan(\alpha\pm\beta)=\frac{\tan\alpha\pm\tan\beta}{1\mp\tan\alpha\tan\beta}.$$

**二倍角与降幂**：
$$\sin2\alpha=2\sin\alpha\cos\alpha,\qquad \cos2\alpha=2\cos^2\alpha-1=1-2\sin^2\alpha,$$
$$\sin^2\alpha=\frac{1-\cos2\alpha}{2},\qquad \cos^2\alpha=\frac{1+\cos2\alpha}{2}.$$

**辅助角**：$a\sin\alpha+b\cos\alpha=\sqrt{a^2+b^2}\,\sin(\alpha+\varphi)$，其中 $\tan\varphi=\dfrac{b}{a}$。

**正弦定理**：$\dfrac{a}{\sin A}=\dfrac{b}{\sin B}=\dfrac{c}{\sin C}=2R$（$R$ 为外接圆半径）。

**余弦定理**：$a^2=b^2+c^2-2bc\cos A$，等价地 $\cos A=\dfrac{b^2+c^2-a^2}{2bc}$。

**与解析几何的接口**：直线上两点 $P_1(x_1,y_1)$、$P_2(x_2,y_2)$，倾角 $\alpha$ 与斜率 $k=\tan\alpha$，
$$|P_1P_2|=\frac{|x_1-x_2|}{\cos\alpha}=\sqrt{1+k^2}\,|x_1-x_2|.$$
这就是"弦长公式"的来源：把倾斜角换成斜率，长度就变成横坐标差的一次式。`
  },
  {
    no: '02',
    level: 'senior',
    subject: '解析几何',
    title: '直线',
    tags: ['直线方程', '点到直线距离', '定点', '到角公式'],
    summary: '六种方程形式的适用边界、距离公式、含参直线过定点的三种求法、两直线位置关系。',
    body: String.raw`**六种方程形式及其"不能表示什么"**：

| 形式 | 方程 | 局限 |
|---|---|---|
| 点斜式 | $y-y_0=k(x-x_0)$ | 不能表示竖直线 |
| 斜截式 | $y=kx+b$ | 不能表示竖直线 |
| 两点式 | $\dfrac{y-y_1}{y_2-y_1}=\dfrac{x-x_1}{x_2-x_1}$ | 不能表示竖直线与水平线 |
| 截距式 | $\dfrac{x}{a}+\dfrac{y}{b}=1$ | 不能表示过原点或与坐标轴平行的直线 |
| 一般式 | $Ax+By+C=0$ | 全部直线（$A,B$ 不同时为 0） |
| 横截式 | $x=my+t$ | 全部直线（可表示竖直线，但不便表示水平线） |

**选型总原则**：按"定点在哪个坐标轴上"决定把哪个变量当作函数。定点在 $x$ 轴上、直线可能竖直时，设 $x=my+t$；定点在 $y$ 轴上、直线可能水平时，设 $y=kx+b$。选错形式就会出现"漏掉一条直线"的分类讨论漏洞。

**点到直线的距离**：
$$d=\frac{|Ax_0+By_0+C|}{\sqrt{A^2+B^2}}.$$

**两平行线间的距离**（$A,B$ 已化成相同）：
$$d=\frac{|C_1-C_2|}{\sqrt{A^2+B^2}}.$$

**到定直线距离为定值的轨迹**：两条平行线 $l\parallel l_0$，分布在 $l_0$ 两侧，距离均为 $d$。

**含参直线过定点的三种求法**：

1. 整理成 $a\,f(x,y)+g(x,y)=0$，令 $f=g=0$ 解出定点；
2. 取两个特殊参数值求两条直线，其交点即定点，再代回验证；
3. 化为点斜式 $y-y_0=k(x-x_0)$，直接读出 $(x_0,y_0)$。

**两直线的位置关系**（$l_1:A_1x+B_1y+C_1=0$，$l_2:A_2x+B_2y+C_2=0$）：

- 平行：$A_1B_2=A_2B_1$ 且 $B_1C_2\neq B_2C_1$；
- 垂直：$A_1A_2+B_1B_2=0$（斜率形式 $k_1k_2=-1$）；
- 重合：三组系数成比例。

**到角与夹角**：$l_1$ 到 $l_2$ 的角 $\theta$ 满足
$$\tan\theta=\frac{k_2-k_1}{1+k_1k_2};$$
夹角取 $\arctan\left|\dfrac{k_2-k_1}{1+k_1k_2}\right|$（不区分方向）。当 $1+k_1k_2=0$ 时 $\theta=90^\circ$，这正是垂直条件。`
  },
  {
    no: '03',
    level: 'senior',
    subject: '解析几何',
    title: '圆',
    tags: ['圆的方程', '位置关系', '弦长', '切点弦', '阿波罗尼斯圆', '米勒圆'],
    summary: '圆的四种方程、与直线/圆的位置关系、弦长与垂径、切点弦，以及阿氏圆与米勒圆两个模型。',
    body: String.raw`**圆的四种方程**：

- 标准式：$(x-a)^2+(y-b)^2=r^2$，圆心 $(a,b)$，半径 $r$；
- 一般式：$x^2+y^2+Dx+Ey+F=0$，圆心 $\left(-\frac D2,-\frac E2\right)$，半径 $r=\frac12\sqrt{D^2+E^2-4F}$（需 $D^2+E^2-4F>0$）；
- 直径式：$(x-x_1)(x-x_2)+(y-y_1)(y-y_2)=0$（以 $P_1P_2$ 为直径）；
- 参数式：$x=a+r\cos\theta,\ y=b+r\sin\theta$。

**点与圆的位置关系**：比较 $|PC|$ 与 $r$，或代入一般式看符号。

**直线与圆：两套判据**

![assets/figures/line-circle.svg](直线与圆的三种位置关系)

- 代数法：联立后看判别式 $\Delta$ 的符号（相交 $\Delta>0$，相切 $\Delta=0$，相离 $\Delta<0$）；
- 几何法：比较圆心到直线的距离 $d$ 与 $r$（$d<r$ 相交，$d=r$ 相切，$d>r$ 相离）。

几何法更快，代数法更通用（含参数时常用）。**求弦长一定优先用几何法**。

**弦长公式（两个版本等价）**

![assets/figures/chord.svg](垂径定理：半径、弦心距、半弦构成直角三角形)

$$|AB|=2\sqrt{r^2-d^2}\qquad\Longleftrightarrow\qquad |AB|=\sqrt{1+k^2}\,|x_1-x_2|.$$
左边是几何法（垂径定理），右边是联立法（韦达定理）。两式恒等，是"几何—代数"互译的典型例子。

**中点弦**：圆心与弦中点的连线垂直于弦（垂径定理的坐标版）。已知中点 $M$ 求弦所在直线，直接用 $k_{OM}\cdot k=-1$。

**过圆外一点的切线与切点弦**：设 $P(x_0,y_0)$ 在圆 $x^2+y^2=r^2$ 外，则两切点连线（切点弦）的方程为
$$x_0x+y_0y=r^2.$$
这个式子形式与切线方程相同，区别只在 $P$ 在圆外还是在圆上。

**圆上点到直线的最值**：$d_{\max}=d+r$，$d_{\min}=d-r$（$d$ 为圆心到直线的距离）。

**两圆的位置关系**：比较 $d=|O_1O_2|$ 与 $r_1+r_2$、$|r_1-r_2|$：外离、外切、相交、内切、内含。**公共弦方程**即两圆方程相减（消去二次项）。

**阿波罗尼斯圆**

![assets/figures/apollonius.svg](到两定点距离之比为定值的点的轨迹)

到两定点 $A,B$ 距离之比为常数 $k\ne1$ 的点 $P$ 的轨迹是一个圆（阿氏圆）：
$$\left|PA\right|=k\left|PB\right|.$$
- 当 $k=1$ 时轨迹退化为线段 $AB$ 的**垂直平分线**（一条直线），这是最易遗漏的情形；
- 结论应记成"一条直线与一族圆"，而不是"一族圆"；
- 圆心在直线 $AB$ 上，$A,B$ 互为一对反演点。

**米勒圆（最大张角）**：在定直线 $l$ 上找一点 $P$，使对定线段 $AB$ 的张角 $\angle APB$ 最大。等价于过 $A,B$ 的圆与 $l$ 相切，切点即为所求——圆越小张角越大，"相切"是临界情形。`
  },
  {
    no: '04',
    level: 'senior',
    subject: '解析几何',
    title: '椭圆',
    tags: ['椭圆定义', '焦半径', '离心率', '蒙日圆', '内准圆', '焦点三角形'],
    summary: '椭圆的四大等价定义、焦半径与离心率、焦点三角形面积、蒙日圆与内准圆。',
    body: String.raw`**标准方程**（$a>b>0$）：$\dfrac{x^2}{a^2}+\dfrac{y^2}{b^2}=1$，焦点 $(\pm c,0)$，$c^2=a^2-b^2$，离心率 $e=\dfrac ca\in(0,1)$。

**定义一（距离和）**

![assets/figures/ellipse.svg](到两焦点距离之和为定值)

$$\left|PF_1\right|+\left|PF_2\right|=2a\qquad(2a>2c).$$
这是求椭圆方程的基本形式，也是"和"的模型。

**定义二（焦点—准线）与焦半径**

![assets/figures/ellipse-directrix.svg](到焦点与到准线的距离之比为 e)

$$\frac{\left|PF\right|}{\left|PH\right|}=e,\qquad \text{准线 } x=\pm\frac{a^2}{c},$$
由此得焦半径公式
$$\left|PF_1\right|=a+ex_0,\qquad \left|PF_2\right|=a-ex_0.$$
焦半径是"坐标的线性函数"，凡涉及焦点弦、焦点三角形的最值问题都用它。

**定义三（顶点连线斜率积）**：椭圆上一点与左右顶点 $A_1(-a,0)$、$A_2(a,0)$ 连线的斜率之积为定值
$$k_1k_2=-\frac{b^2}{a^2}.$$
反过来，$k_1k_2$ 为负常数即为椭圆（为正则是双曲线）。

**定义四（圆的压缩）**：把圆 $x^2+y^2=a^2$ 沿 $y$ 方向压缩 $\lambda=\dfrac ba$ 倍得到椭圆，故
$$x=a\cos\theta,\qquad y=b\sin\theta,$$
压缩比 $\lambda=\sqrt{1-e^2}$；$\lambda=1$ 时退化为圆，说明圆是椭圆的特例。

**焦点三角形**：$P$ 在椭圆上，$\angle F_1PF_2=\theta$，则
$$S_{\triangle F_1PF_2}=b^2\tan\frac{\theta}{2}.$$

**蒙日圆（外准圆）**

![assets/figures/monge.svg](两条互相垂直的切线的交点轨迹)

从 $P$ 向椭圆引两条切线，若两切线互相垂直，则 $P$ 的轨迹为
$$x^2+y^2=a^2+b^2,\qquad R=\sqrt{a^2+b^2}.$$

**内准圆（对中心张直角的弦）**：椭圆的弦 $AB$ 若满足 $OA\perp OB$，则 $AB$ 恒与定圆
$$x^2+y^2=\frac{a^2b^2}{a^2+b^2}$$
相切。蒙日圆在"外面"（切线的交点），内准圆在"里面"（弦的包络）。`
  },
  {
    no: '05',
    level: 'senior',
    subject: '解析几何',
    title: '双曲线',
    tags: ['双曲线定义', '渐近线', '离心率', '内准圆', '焦点三角形'],
    summary: '双曲线的定义与标准方程、渐近线、焦半径、焦点三角形面积，以及带存在条件的内准圆。',
    body: String.raw`**标准方程**：$\dfrac{x^2}{a^2}-\dfrac{y^2}{b^2}=1$，焦点 $(\pm c,0)$，$c^2=a^2+b^2$（与椭圆相反！），$e=\dfrac ca>1$。

**定义（距离之差）**

![assets/figures/hyperbola.svg](到两焦点距离之差的绝对值为定值)

$$\bigl|\left|PF_1\right|-\left|PF_2\right|\bigr|=2a\qquad(0<2a<2c).$$

**渐近线**：$\dfrac{x^2}{a^2}-\dfrac{y^2}{b^2}=0$，即
$$y=\pm\frac ba x.$$
等轴双曲线 $a=b$ 时渐近线 $y=\pm x$ 互相垂直，$e=\sqrt2$。

**焦半径**：$\left|PF_1\right|=ex_0+a$，$\left|PF_2\right|=ex_0-a$（注意与椭圆的"$a\pm ex_0$"符号结构不同）。

**焦点三角形**：$\angle F_1PF_2=\theta$ 时
$$S_{\triangle F_1PF_2}=b^2\cot\frac{\theta}{2}.$$
（椭圆是 $\tan$，双曲线是 $\cot$，这是两者最简明的对偶。）

**定值模型**：$P$ 在双曲线上，过 $P$ 作两条渐近线的平行线，与渐近线交于 $Q,R$，则
$$\left|PQ\right|\cdot\left|PR\right|=\frac{c^2}{4},\qquad S_{OQPR}=\frac{ab}{2}.$$
两个量都只依赖 $a,b$，与 $P$ 的位置无关。

**内准圆（存在条件是 $b>a$）**：弦 $AB$ 满足 $OA\perp OB$ 时，$AB$ 与定圆
$$x^2+y^2=\frac{a^2b^2}{b^2-a^2},\qquad r=\frac{ab}{\sqrt{b^2-a^2}}$$
相切。三点须知：

- $b>a$（即 $e>\sqrt2$）时才存在，此时 $r>a$，圆会与双曲线相交，并不藏在曲线内部；
- $b=a$（$e=\sqrt2$）时 $r\to+\infty$，退化为不存在有限的圆；
- $b<a$ 时两条互相垂直的射线不可能同时与曲线相交，弦不存在。

判据的来源：射线 $OA$ 与曲线有交点的条件是 $|\tan\theta|<\dfrac ba$，而 $OB\perp OA$ 要求 $|\tan\theta|>\dfrac ab$，两者同时成立需 $\dfrac ab<\dfrac ba$，即 $b>a$。`
  },
  {
    no: '06',
    level: 'senior',
    subject: '解析几何',
    title: '抛物线',
    tags: ['抛物线定义', '焦半径', '焦点弦', '通径'],
    summary: '抛物线的定义与四种标准形式、焦点弦的六个定值结论。',
    body: String.raw`**定义（到焦点与到准线等距）**

![assets/figures/parabola.svg](到焦点与到准线的距离相等)

$$\left|PF\right|=\left|PH\right|=x_0+\frac p2\qquad\left(y^2=2px,\ p>0\right).$$

**四种标准形式**（顶点在原点、对称轴为坐标轴）：

| 方程 | 焦点 | 准线 | 开口 |
|---|---|---|---|
| $y^2=2px$ | $\left(\frac p2,0\right)$ | $x=-\frac p2$ | 向右 |
| $y^2=-2px$ | $\left(-\frac p2,0\right)$ | $x=\frac p2$ | 向左 |
| $x^2=2py$ | $\left(0,\frac p2\right)$ | $y=-\frac p2$ | 向上 |
| $x^2=-2py$ | $\left(0,-\frac p2\right)$ | $y=\frac p2$ | 向下 |

**通径**：过焦点且垂直于对称轴的弦，长度为 $2p$，是过焦点的**最短**弦。

**焦点弦六个定值结论**（$y^2=2px$，$AB$ 过焦点 $F$，$A(x_1,y_1)$、$B(x_2,y_2)$）：

1. $y_1y_2=-p^2$；
2. $x_1x_2=\dfrac{p^2}{4}$；
3. $\left|AB\right|=x_1+x_2+p=\dfrac{2p}{\sin^2\alpha}$（$\alpha$ 为倾斜角）；
4. $\dfrac{1}{\left|AF\right|}+\dfrac{1}{\left|BF\right|}=\dfrac{2}{p}$；
5. 以 $AB$ 为直径的圆与准线相切；
6. 设 $M$ 为 $AB$ 中点，则 $M$ 到准线的距离 $=\dfrac{\left|AB\right|}{2}$。

**为什么设 $x=my+t$**：抛物线 $y^2=2px$ 中 $y$ 是一次的，用 $x=my+t$ 可以避免讨论斜率不存在，并使联立后得到关于 $y$ 的二次方程，韦达定理直接给出 $y_1+y_2$、$y_1y_2$。`
  },
  {
    no: '07',
    level: 'senior',
    subject: '解析几何',
    title: '曲线系与联立套路',
    tags: ['曲线系', '联立', '韦达定理', '设而不求'],
    summary: '把"过交点"的问题变成参数问题，以及直线与圆锥曲线联立的标准四步。',
    body: String.raw`**曲线系**：若一族曲线都经过 $F_1=0$ 与 $F_2=0$ 的公共点，则可用
$$F_1(x,y)+\lambda F_2(x,y)=0$$
一次写完这族曲线。参数 $\lambda$ 变动，曲线变动，但公共点不动。

**作用**：避免解交点。凡"过已知曲线交点"的问题，设出曲线系，再用"过某点""曲线类型""某系数为零"等条件定 $\lambda$，不必真的解方程组（往往解不出）。

**三种常用曲线系**：

- 直线系：过定点的全部直线 $a(x-x_0)+b(y-y_0)=0$（含竖直线）；
- 圆系：$C_1+\lambda C_2=0$ 过两圆交点。$\lambda=-1$ 时消去二次项，得到公共弦（根轴）方程；
- 二次曲线系：过两条圆锥曲线四个交点的所有二次曲线。

**直线与圆锥曲线联立的四步**：

1. **设线**：过 $x$ 轴上的点设 $x=my+t$（可含竖直线）；过 $y$ 轴上的点设 $y=kx+b$。
2. **联立消元**：代入曲线方程，得到一元二次方程，写下 $\Delta>0$ 的条件。
3. **韦达定理**：写出两根和与积，**不要解出根**。
4. **翻译目标**：把"垂直""长度""面积""中点"等条件用 $\Delta$、$x_1+x_2$、$x_1x_2$ 表示。

**设而不求的核心**：多数题目要的只是 $x_1+x_2$、$x_1x_2$ 的某个组合，根本身没有意义；一旦试图求根，计算量会爆炸。

**四个高频翻译**：

- 垂直：$\vec{PA}\cdot\vec{PB}=0$；
- 弦长：$\left|AB\right|=\sqrt{1+k^2}\left|x_1-x_2\right|$；
- 中点：$x_M=\dfrac{x_1+x_2}{2}$；
- 面积：$S=\dfrac12\left|AB\right|\cdot d$（$d$ 为第三点到直线的距离）。`
  },
];

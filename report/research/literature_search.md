# 相似研究检索与综述证据

**检索执行日期**：2026-11-29
**检索人**：explorer（子代理），服务于《给定流场下方形障碍物绕流的稳态对流传热》报告
**当前算例**：二维通道 $L/H=4$（0.12 m / 0.03 m），方形障碍 $B/H=1/3$，$Re_B=20$（以入口平均速度 0.03 m/s、边长 0.01 m 定义），$Pr\approx0.696$，障碍四壁恒温 $T_w=310$ K，入口 300 K，上下壁绝热，速度场给定、仅解能量方程，$\overline{Nu}_B\approx3.0504$
**交付范围**：本目录仅供综述与引文使用，未修改 `report/main.tex` 与 `code/`。

---

## 1. 检索策略

### 1.1 数据库与接口

| 层级 | 来源 | 用途 | 本次可用性 |
|---|---|---|---|
| T1 | Crossref REST（`api.crossref.org/works`，`query.bibliographic`、`works/{DOI}`） | 权威元数据（作者、刊名、卷期页、年、DOI） | 可用；短时 429 限流，重试成功 |
| T1 | OpenAlex（`api.openalex.org/works`，`search=`、`filter=title.search:`） | 发现、摘要重建、被引量 | 可用且稳定 |
| T2 | Sciverse MCP（`search_metadata` + DOI 精确过滤，`semantic_search`） | 摘要补全、主题检索、字段核对 | 元数据/摘要可用；`read_content` 对 Dhiman 2005 返回 502 |
| T2 | Exa 网页检索 | 定位出版商/机构摘要页、开放 PDF，核对摘要原文 | 可用 |
| — | academic-search MCP（`search_papers`） | 原计划 T1 并发检索 | **不可用**：本运行环境未挂载该 MCP |
| — | Semantic Scholar Graph API | 摘要补充 | **失败**：连接被重置（ECONNRESET） |
| — | `doi.org` 解析（HEAD） | DOI 落地页连通性 | **失败**：连接被重置；改用 Crossref `works/{DOI}` 判定 DOI 存在性 |

### 1.2 实际检索式（逐条记录）

Crossref `query.bibliographic`：
1. `Sharma Eswaran square cylinder heat`
2. `heat and fluid flow across a square cylinder two-dimensional laminar regime`
3. `flow and heat transfer across a confined square cylinder steady flow regime Peclet number`
4. `low-Reynolds-number flow around a square cylinder at incidence Sohankar`
5. `accurate computations laminar flow past a square cylinder lattice Boltzmann finite volume`

OpenAlex `search=`：
6. `stable and accurate convective modelling procedure quadratic upstream interpolation Leonard`
7. `skew upstream differencing schemes problems involving fluid flow Raithby`
8. `numerical false diffusion first-order upwind finite volume assessment grid refinement forced convection`

OpenAlex `filter=title.search:`：
9. `quadratic upstream interpolation`
10. `skew upstream differencing`
11. `flow around a square cylinder at incidence`
12. `blockage ratio square cylinder heat transfer`
13. `uniform reporting of grid refinement studies`
14. `procedure for estimation and reporting of uncertainty due to discretization`
15. `blockage ratio on the flow in a channel with a built-in square cylinder`
16. `confined square cylinder forced convection`

Sciverse：
17. `confined square cylinder channel forced convection heat transfer blockage ratio laminar steady`（元数据检索）
18. `effect of blockage ratio on laminar forced convection heat transfer from a heated square cylinder confined in a channel constant wall temperature low Reynolds`
19. `doi EQ 10.1016/j.ijheatmasstransfer.2005.04.033`（精确回填摘要）
20. `doi EQ 10.1007/s00466-003-0496-2`、`doi EQ 10.1615/heattransres.2015005128`

Exa（摘要原文核对）：
21. `Dhiman Chhabra Eswaran 2005 confined square cylinder steady flow regime Peclet number abstract blockage ratio Reynolds range`
22. `Breuer Bernsdorf Zeiser Durst 2000 accurate computations laminar flow past square cylinder lattice Boltzmann finite volume abstract blockage`
23. `Sohankar Norberg Davidson 1998 low Reynolds number flow square cylinder incidence abstract blockage 5% 16% Strouhal outlet boundary condition`
24. `Leonard 1979 "stable and accurate convective modelling procedure" QUICK abstract false diffusion`

### 1.3 筛选标准

**纳入**（须同时满足）：
- 研究对象为**方形截面**障碍/柱体绕流换热，或为直接支撑本题离散与验证决策的数值方法原始文献；
- 处于**稳态/低雷诺数层流**区间，或虽为方法文献但被本题直接引用（迎风数值扩散、格式阶数、网格收敛）；
- 有**通道约束（阻塞比）**或**恒温壁**至少一项与本题同构；方法类可放宽；
- 元数据可由 Crossref/OpenAlex/出版商二次核验，且有可引用的摘要或正文证据。

**排除**：
- 高雷诺数湍流、三维、圆柱（非方形）主体、非牛顿/纳米流体、多柱阵列等几何或物性不可比者；
- 仅"引用过该主题"但内容不支撑本题论断的综述；
- 无法核验元数据的条目（含网络流传但查无 DOI 的版本）。

---

## 2. 候选、纳入与排除

### 2.1 纳入（9 篇：5 篇物理相似 + 4 篇数值方法）

| # | 文献 | 类型 | 纳入理由 |
|---|---|---|---|
| 1 | Sharma & Eswaran 2004 | 物理 | 方形柱低 Re 稳态/周期性层流换热，$Pr=0.7$，恒温与恒热流两种壁条件，给出 $Nu$–$Re$ 关联式 |
| 2 | Dhiman, Chhabra & Eswaran 2005 | 物理 | **最贴近**：通道约束方形柱、稳态、$Re$ 1–45、$Pr$ 0.7–4000、$\beta=1/8,1/6,1/4$、恒温/恒热流、逐面局部 $Nu$ |
| 3 | Aboueian-Jahromi, Hossein Nezhad & Behzadmehr 2015 | 物理 | 通道约束方形柱、$Re$ 1–40、$Pr$ 0.7–100、$\beta$ 系列、恒温/恒热流，专门讨论阻塞比与 $Pr$ |
| 4 | Sohankar, Norberg & Davidson 1998 | 物理（流动） | 方形柱低 Re 通道约束的基准研究；定义 $\beta$、系统比较出口边界条件、给出单元雷诺数建议 |
| 5 | Breuer, Bernsdorf, Zeiser & Durst 2000 | 物理（流动/验证） | 方形柱通道流（$\beta=1/8$）双方法交叉验证 + 多套网格，是"网格分辨率影响"的可引用证据 |
| 6 | Leonard 1979 | 方法 | QUICK 格式原始文献，一阶迎风数值扩散的标准替代方案 |
| 7 | Raithby 1976 | 方法 | 斜迎风（skew upstream）差分，针对斜向流动的数值扩散 |
| 8 | Roache 1994 | 方法 | 网格收敛指数（GCI）与网格加密报告规范，支撑"单一网格不能宣称网格无关" |
| 9 | Patankar 1980 | 方法（专著） | 有限体积法与数值扩散/假扩散的教科书依据 |

### 2.2 主要排除项与理由

| 候选 | 标识 | 排除理由 |
|---|---|---|
| Turki, Abbassi & Ben Nasrallah 2003，*Comput. Mech.* 33(1):22–29 | 10.1007/s00466-003-0496-2 | 仅流动、无换热；$Re$ 62–300 且关注涡脱落临界，与 $Re_B=20$ 的稳态能量问题不同层 |
| Dhiman, Chhabra & Eswaran 2007，*J. Non-Newton. Fluid Mech.* 148:141–150 | 10.1016/j.jnnfm.2007.04.010 | 幂律非牛顿流体，物性模型与本题常物性空气不符 |
| Dhiman, Chhabra & Eswaran 2010，*Numer. Heat Transf. A* 67 | 10.1080/10407782.2010.516696 | 幂律流体、$Re$ 60–160；虽有 $\beta=1/4,1/2$ 的阻塞比结论，但物性与 Re 区间均偏离 |
| "Forced-convection heat transfer from tandem square cylinders…" 2009，*Int. J. Numer. Methods Fluids* | 10.1002/fld.1909 | 串列双柱，尾迹干涉主导，单柱结论不可移植 |
| Sanyal & Dhiman 2016，*J. Comput. Appl. Mech.* 11(2):197–209 | 10.32973/jcam.2016.013 | 并排双柱，几何不可比 |
| Kanna 等 2015/2018 偏移双柱共轭换热 | 10.1002/htj.21200；10.1504/ijcaet.2018.088835 | 三维、共轭导热、双柱；本题明确不做固体导热 |
| Celik 等 2008，*J. Fluids Eng.* 130:078001 | 10.1115/1.2960953 | 与 Roache 1994 功能重复，只保留一篇以免堆砌 |
| Erturk & Gokcol 2018，*IJMET* 9(13) | 无 DOI（会议/期刊自出版） | 仅流动、高 Re，且无法通过 Crossref 核验 |
| Sharma & Eswaran 混合对流（ aiding/opposing buoyancy）系列 | — | 本次未取得可核验标识，且浮升力与本题"忽略浮升力"假设冲突，不纳入 |

---

## 3. 纳入文献证据卡

> 证据层级说明：**E1** = 出版商/数据库摘要原文；**E2** = 已获取全文（PDF/HTML）并读到相关段落；**E3** = 仅题录元数据（题名、刊名、卷期页、DOI）已核验，未读到摘要或正文。凡 E3，本文件不转述其数值结论。

### 3.1 Sharma & Eswaran (2004)

- **作者**：Atul Sharma; Vinayak Eswaran
- **题名**：Heat and fluid flow across a square cylinder in the two-dimensional laminar flow regime
- **出处**：*Numerical Heat Transfer, Part A: Applications*, 2004, **45**(3): 247–269
- **DOI**：10.1080/10407780490278562
- **检索来源**：OpenAlex（`search=` 第 2 式）；Crossref `works/{DOI}` 二次核验
- **访问日期**：2026-11-29
- **证据层级**：E1（摘要）
- **可核实证据**：摘要载明研究对象为"isolated square cylinder in cross flow"，覆盖稳态与周期性层流二维区间，$Re=1$–160、$Pr=0.7$；讨论涡脱落对等温线形态与换热的影响；对**均匀热流**与**恒壁温**两种边界分别给出 $Nu$–$Re$ 关联式。第三方文献（Tezel, Yapıcı & Uludağ 2018，*Period. Polytech. Chem. Eng.*，DOI 10.3311/ppch.12377）在综述中记该文阻塞比为 $B=1/20$，可作为"近似无约束"的旁证，但属二次来源。
- **几何与工况**：单方柱，横向绕流，阻塞比约 1/20（二次来源）；$Re$ 1–160（自由来流尺度）；$Pr=0.7$；恒温与恒热流两套边界；有限体积法求解 N–S + 能量方程。
- **与本题可比点**：$Pr$ 几乎相同（0.7 对 0.696）；恒温壁选项与本题一致；$Re=20$ 落在其区间内；其"等温线随尾迹演化"的讨论可直接支撑本题热尾迹的定性解释；其四壁/周向平均 $Nu$ 的定义方式与本题"总面积平均"同类。
- **不可直接比较原因**：阻塞比 1/20 远小于本题 1/3，通道加速效应与回流强度不同；该文求解流场（含非定常涡脱落），本题速度场固定且处于稳态；$Re$ 以来流尺度定义，与本题"入口平均速度 × 边长"不同；故其关联式数值不可搬到本题。

### 3.2 Dhiman, Chhabra & Eswaran (2005)

- **作者**：Amit Dhiman; R. P. Chhabra; Vinayak Eswaran
- **题名**：Flow and heat transfer across a confined square cylinder in the steady flow regime: Effect of Peclet number
- **出处**：*International Journal of Heat and Mass Transfer*, 2005, **48**(21–22): 4598–4614
- **DOI**：10.1016/j.ijheatmasstransfer.2005.04.033
- **检索来源**：OpenAlex（第 3 式）；Crossref `works/{DOI}`；Sciverse DOI 精确过滤（补充摘要与关键词）
- **访问日期**：2026-11-29
- **证据层级**：E1（摘要，经 OpenAlex 倒排索引重建，个别连接词有损；关键词字段完整）
- **可核实证据**：摘要给出条件区间 $1\le Re\le45$、$0.7\le Pr\le4000$（$Pe\le4000$）、$\beta=1/8,\,1/6,\,1/4$；研究对象为"isolated square cylinder in crossflow placed symmetrically in a planar slit"（对称置于平面通道）；在稳态区给出**恒壁温**与**恒热流**两种边界下的换热关联式；给出障碍各面的**局部努塞尔数**分布与代表性等温线，用以说明 $Pr$ 与阻塞比的作用。Sciverse 关键词证实包含 `blockage ratio`、`constant temperature`、`constant heat flux`、`low Reynolds number flow`。
- **几何与工况**：方柱对称置于平面通道，$\beta=B/H=1/8,1/6,1/4$；稳态二维；半显式有限体积法（同位网格）；求解动量与能量方程；$Pr$ 覆盖空气值。
- **与本题可比点**：物理构型最接近——通道约束 + 方形障碍 + 稳态 + 恒温壁 + 空气 $Pr$ + 逐面局部 $Nu$；其"局部 $Nu$ 分面给出"的做法正是本题四壁热流分解（西/东/下/上）的文献对应；其"$Nu$ 随 $Re$、$Pr$、$\beta$ 单调增"的趋势可用于定性校验本题量级方向。
- **不可直接比较原因**：(i) 最大阻塞比 1/4 < 本题 1/3；(ii) 摘要未载明 $Re$ 的特征速度尺度（通道约束类文献常取入口最大速度而非平均速度），因此其 $Re=20$ 与本题 $Re_B=20$ 未必同一工况；(iii) 该文求解流场，本题流场为给定输入，尾迹结构不受能量方程反馈；(iv) 未核对全文，故不引用其任何具体 $Nu$ 数值。

### 3.3 Aboueian-Jahromi, Hossein Nezhad & Behzadmehr (2015)

- **作者**：Jaber Aboueian-Jahromi; Alireza Hossein Nezhad; Amin Behzadmehr
- **题名**：Effects of blockage ratio and Prandtl number on steady flow and heat transfer around an inclined square cylinder
- **出处**：*Heat Transfer Research*, 2015, **46**(6): 541–562
- **DOI**：10.1615/HeatTransRes.2015005128
- **检索来源**：OpenAlex `filter=title.search:blockage ratio square cylinder heat transfer`；Crossref `works/{DOI}`；Sciverse DOI 精确过滤
- **访问日期**：2026-11-29
- **证据层级**：E1（摘要）
- **可核实证据**：摘要载明 $1\le Re\le40$、$0.7\le Pr\le100$、倾角 45°、$\beta=1/8,1/6,1/4$，恒壁温（CWT）与均匀热流（UHF）两种边界；结论层面指出：阻塞比增大使阻力系数增大、尾迹长度减小；平均 $Nu$ 随 $Pr$ 与 $Re$ 增大；**在低 $Re$、低 $Pr$ 时减小阻塞比反而提高平均 $Nu$**，而在较高 $Re$、$Pr$ 时趋势反转；并给出再循环长度、阻力、无量纲压降与平均 $Nu$ 的关联式。
- **几何与工况**：45° 倾斜方柱置于水平平面通道；$Re$ 1–40；$\beta=1/8,1/6,1/4$；稳态层流；CWT/UHF。
- **与本题可比点**：$Re$ 与 $Pr$ 区间覆盖本题（20 与 0.696）；阻塞比系列含 1/4，接近本题 1/3；其"低 $Re$、低 $Pr$ 下阻塞比对 $Nu$ 的影响并非单调"的结论，可用于提醒本文在解释自身 $Nu$ 量级时不要先归因于网格或阻塞比。
- **不可直接比较原因**：倾角 45° 使前驻点、分离点与四壁热流分配与 0° 方柱本质不同（本题西壁迎风、东壁背风的不对称热流分布即源于 0° 姿态）；其 $Nu$ 为整体平均，未分解到与本题同名的四个壁面；$Re$ 特征速度未在摘要中给出。

### 3.4 Sohankar, Norberg & Davidson (1998)

- **作者**：Ahmad Sohankar; Christoffer Norberg; Lars Davidson
- **题名**：Low-Reynolds-number flow around a square cylinder at incidence: study of blockage, onset of vortex shedding and outlet boundary condition
- **出处**：*International Journal for Numerical Methods in Fluids*, 1998, **26**(1): 39–56
- **DOI**：10.1002/(SICI)1097-0363(19980115)26:1<39::AID-FLD623>3.0.CO;2-P
- **检索来源**：OpenAlex `filter=title.search:flow around a square cylinder at incidence`；Crossref `works/{DOI}`；Exa 定位到作者自存 PDF
- **访问日期**：2026-11-29
- **证据层级**：E2（全文 PDF：`cfd-sweden.se/lada/postscript_files/Sohankar_num-fluids.pdf`）
- **可核实证据**（正文原句要点）：
  - 对流通量采用 **QUICK 三阶格式**，时间推进为二阶 Crank–Nicolson，SIMPLEC + 非交错网格；
  - 出口比较 Neumann（NBC）与对流 Sommerfeld（CBC）条件：$X_d$ 不足时 NBC 会显著污染近体流场（如 $Re=100$、$X_d$ 由 26 降到 10，RMS 升力变化 83%），CBC 可把所需下游长度降到约 10 倍边长，并建议 $X_d\ge15$；
  - 阻塞比由 5% 降至 2.5%，$Re=100$–200 时 $St$、平均阻力与 RMS 升力变化均小于 1.5%，基底吸力系数最大降 8%；
  - 明确建议**远场单元雷诺数应小于 30**；
  - 上下边界用对称（无摩擦）条件，入口均匀流，$Re=45$–200，涡脱落临界 $40<Re_{cr}<55$。
- **几何与工况**：单方柱，$\beta=5\%$（另做 2.5%）；上下为滑移对称边界（非绝热壁、非通道 Poiseuille 入口）；$Re$ 45–200 非定常；仅流动，无换热。
- **与本题可比点**：提供"阻塞比如何进入问题定义"（$\beta=B/H$）以及"出口条件会反过来影响近体解"这一现象的出处，可作为**是否值得做出口/域长敏感性检查**的动机；但该文并未针对本题构型给出域长阈值，本题也未做域长敏感性，故不能据此判定 $L/H=4$ 足够或不足。
- **关于"单元雷诺数 < 30"**：该判据针对的是该文的远场分辨率与非定常 $Re\ge45$ 构型，指标是单元雷诺数；本题报告的 $\max Pe_{cell}=1.92$ 是**佩克莱数**，二者虽同为无量纲量，但定义不同（$Pe_{cell}=Re_{cell}\cdot Pr$，即 $Re_{cell}=Pe_{cell}/Pr$），且构型与判据用途不同。因此本文**不**用该判据论证网格充分性，也不据此换算或新增任何判据数值，只在讨论"文献如何设定分辨率经验值"时提及。
- **不可直接比较原因**：无温度场，不能提供任何 $Nu$；$Re\ge45$ 已超出本题 $Re_B=20$，且属非定常涡脱落区；其入口为均匀流、上下为滑移面，与本题"入口定温 + 上下绝热 + 通道型速度剖面"不同；故只能作方法与趋势引用，不能作定量比对。

### 3.5 Breuer, Bernsdorf, Zeiser & Durst (2000)

- **作者**：M. Breuer; J. Bernsdorf; T. Zeiser; F. Durst
- **题名**：Accurate computations of the laminar flow past a square cylinder based on two different methods: lattice-Boltzmann and finite-volume
- **出处**：*International Journal of Heat and Fluid Flow*, 2000, **21**(2): 186–196
- **DOI**：10.1016/S0142-727X(99)00081-8
- **检索来源**：OpenAlex（第 5 式）；Crossref `works/{DOI}`；Exa 核对摘要与正文片段（ResearchGate/Academia 镜像）
- **访问日期**：2026-11-29
- **证据层级**：E1（摘要原文）+ 部分正文片段（网格表、图注描述）
- **可核实证据**：摘要载明"confined flow around a cylinder with square cross-section mounted inside a plane channel (**blockage ratio B = 1/8**)"；为把计算限制在二维，最大 $Re=300$，**$Re$ 基于入口最大速度与方柱边长**； lattice-BGK（D2Q9）与任意非正交贴体网格有限体积两套方法，均二阶精度；在**多套不同分辨率网格**上计算（每边 10–40 个节点，最小间距 0.1D–0.025D），比较速度剖面、阻力系数、再循环长度与 Strouhal 数，两法吻合良好。
- **几何与工况**：方柱置于平面通道，$\beta=1/8$；$Re\le300$（入口最大速度）；二维层流；无换热。
- **与本题可比点**：给出"每边 10–40 个节点"这一实际可用的分辨率参照——本题每边 16 个单元正落在该区间中段；其"两套独立方法 + 多套网格得到一致结果"的做法，可作为本题"单一网格不能宣称网格无关"的对照参照；其 $\beta=1/8$ 与 Dhiman 2005 的最小阻塞比一致，便于说明文献阻塞比普遍低于本题。
- **不可直接比较原因**：无能量方程与 $Nu$；$Re$ 用入口**最大**速度定义，与本题入口**平均**速度定义相差约 1.5 倍（通道型剖面），不能把 $Re=20$ 与文中 $Re=20$ 视为同一工况；$\beta=1/8$ 远小于 1/3。

### 3.6 Leonard (1979)

- **作者**：B. P. Leonard
- **题名**：A stable and accurate convective modelling procedure based on quadratic upstream interpolation
- **出处**：*Computer Methods in Applied Mechanics and Engineering*, 1979, **19**(1): 59–98
- **DOI**：10.1016/0045-7825(79)90034-3
- **检索来源**：OpenAlex `filter=title.search:quadratic upstream interpolation`；Crossref `works/{DOI}`；Exa 核对题录与引用信息
- **访问日期**：2026-11-29
- **证据层级**：E3（题录已核验；全文未获取）
- **可核实内容**：题名与出处确认该文提出以二次上游插值构造面值的对流动量/能量离散（即 QUICK）；此为格式阶数与构造方式的原始出处。**本文件不转述该文的具体算例数值与误差量级**，因其摘要与正文本次均未读到。
- **与本题可比点/用途**：本题对流项为一阶迎风；引用该文说明"存在以三点二次插值提高对流精度、同时保持稳定的经典替代方案"，并据此把"高阶有界格式对比"列为后续工作。
- **不可直接比较原因**：该文为格式构造与一维/二维模型问题的方法文献，不含方柱通道换热算例，无法与本题 $Nu$ 对照；引用时只应落在"格式类别与阶数"层面。

### 3.7 Raithby (1976)

- **作者**：G. D. Raithby
- **题名**：Skew upstream differencing schemes for problems involving fluid flow
- **出处**：*Computer Methods in Applied Mechanics and Engineering*, 1976, **9**(2): 153–164
- **DOI**：10.1016/0045-7825(76)90058-X
- **检索来源**：OpenAlex `filter=title.search:skew upstream differencing`；Crossref `works/{DOI}`；Exa 检索未获开放全文
- **访问日期**：2026-11-29
- **证据层级**：E3
- **可核实内容**：题录确认该文提出"斜迎风"（skew upstream）差分族，用于处理流动方向与网格线斜交时的对流离散。**未读到摘要/正文，故不引用其误差数值或具体结论。**
- **与本题可比点/用途**：本题一阶迎风在**斜向流动**（绕流分离区、尾迹两侧）产生与网格斜交方向相关的额外数值扩散；该文是"数值扩散具有方向依赖、需上游多维插值"的经典出处。引用仅用于说明机理，不用于定量。
- **不可直接比较原因**：方法文献，无本题构型算例。

### 3.8 Roache (1994)

- **作者**：Patrick J. Roache
- **题名**：Perspective: A Method for Uniform Reporting of Grid Refinement Studies
- **出处**：*Journal of Fluids Engineering*, 1994, **116**(3): 405–413
- **DOI**：10.1115/1.2910291
- **检索来源**：OpenAlex `filter=title.search:uniform reporting of grid refinement studies`；Crossref `works/{DOI}`（摘要完整）
- **访问日期**：2026-11-29
- **证据层级**：E1（摘要）
- **可核实证据**：摘要载明提出**网格收敛指数（GCI）**，用于统一报告 CFD 网格加密研究；GCI 由广义 Richardson 外推导出的网格误差估计量构造，建议无论是否实际做 Richardson 外推都应报告，并给出用于粗网格解的另一种形式。
- **与本题可比点/用途**：本题只有一套 $48\times192$ 网格，正文已明确"不能宣称网格无关"；该文提供标准表述与报告格式（至少三套系统加密网格 + GCI），可把"不足"写成"缺少什么、应如何补"。
- **不可直接比较原因**：规范类文献，不含方柱换热数据；本题当前数据不足以计算 GCI（无三套网格），引用时只能作为方法要求，不能给出具体不确定度。

### 3.9 Patankar (1980)

- **作者**：Suhas V. Patankar
- **题名**：Numerical Heat Transfer and Fluid Flow
- **出处**：Hemisphere Publishing Corporation, New York, 1980（CRC Press 2018 重印本）。出版地依任务书原参考文献条目统一为 New York；该书在不同版本与数据库中另有 Washington, DC 等写法，**本次未对外部书目作核验，不作"已核验出版地"的表述**。
- **DOI**：10.1201/9781482234213（对应 CRC 重印本；1980 年原版无独立 DOI）
- **检索来源**：OpenAlex `filter=title.search:Numerical Heat Transfer and Fluid Flow`；Crossref `works/{DOI}`
- **访问日期**：2026-11-29
- **证据层级**：E3（作者、书名、出版社、年份、DOI 经 OpenAlex/Crossref 核验；**出版地不作外部核验**，按任务书原条目取 New York，见上条注释；章节内容未逐页核对）
- **可核实内容**：书目信息（作者、书名、出版社、重印年、DOI）确认。该书的有限体积法框架与"假扩散/数值扩散"讨论是本题离散写法的通用依据；**本次未逐页核对具体页码与公式编号**，故正文引用时应避免给出未经核对的章节号。
- **与本题可比点/用途**：支撑"控制容积积分 + 面通量守恒 + 迎风/中心差分组合"的整体框架。一阶迎风的等效扩散与 $|u|\Delta x/2$ 同量级这一点，本报告由一维截断误差自行给出，不依赖该书的页码定位。
- **不可直接比较原因**：教科书，无本题算例；且引用版本（1980 原版 / 2018 重印）需在参考文献中说明，以免年份与 DOI 不一致。

---

## 4. 按主题综合

### 4.1 低雷诺数通道绕流换热：文献覆盖到哪里

已核验的物理文献在参数空间上呈现清晰分层。**无约束/弱约束**一端以 Sharma & Eswaran (2004) 为代表：$Re$ 1–160、$Pr=0.7$、恒温与恒热流并列，关注涡脱落如何改写等温线与周向 $Nu$。**通道约束**一端由 Dhiman 等 (2005) 与 Aboueian-Jahromi 等 (2015) 覆盖：前者 $\beta$ 到 1/4、$Re$ 到 45、$Pr$ 到 4000，逐面给局部 $Nu$；后者 $\beta$ 同为 1/8–1/4、$Re$ 1–40、$Pr$ 0.7–100，但柱体倾斜 45°。三者摘要层面的结论一致地指向三条趋势：平均 $Nu$ 随 $Re$ 与 $Pr$ 增大；阻塞比增大会提高阻力并缩短再循环区（Aboueian-Jahromi 等的表述）；**阻塞比对 $Nu$ 的作用方向依赖 $Re$ 与 $Pr$**——后者明确指出低 $Re$、低 $Pr$ 时减小阻塞比反可提高平均 $Nu$，高 $Re$、高 $Pr$ 时趋势反转。这些结论来自各自的构型与定义，属于趋势证据，不是可移植的数值。

这一点对本题尤其重要：本题 $\beta=1/3$ **高于**所有已核验文献的最大阻塞比（1/4），$Re_B=20$ 位于低端，$Pr=0.696$ 位于低端。按上述趋势，本题处于"阻塞比高 + $Re$ 低 + $Pr$ 低"的角区，文献中没有同参数点的 $Nu$ 可直接取用；文献能提供的是**趋势方向与定义约定**，不是数值标尺。

流动侧的两篇基准文献针对的是本题未展开的另外两件事。Sohankar 等 (1998) 报告了出口条件与下游域长度会影响近体解这一现象，其价值在于提示"出口处理值得单独检查"，而不在于给出本题应取多长的 $L/H$；本题只有 $L/H=4$ 一套域长、未做域长敏感性，因此该文既不足以支持"本题出口已足够"，也不足以断言"本题域长不足"。Breuer 等 (2000) 在阻塞比 1/8 的方柱通道流上，用两套独立离散、多套网格得到一致结果，其每边 10–40 节点的分辨率区间与本题每边 16 单元处于同一量级；这只能说明本题网格落在一个工程上常见的档位，不能替代本题自己的网格收敛检验。

### 4.2 阻塞比与边界定义：为什么不能直接搬用文献 $Nu$

已核验文献在三个定义上彼此不同，任一处不同都会改变 $Nu$ 的数值：

1. **长度尺度**：均以方柱边长 $B$（或 $D$）为特征长度，这一点与本题一致。
2. **速度尺度**：Breuer 等 (2000) 明确用**入口最大速度**；Sohankar 等 (1998) 用均匀来流速度；Dhiman 等 (2005) 与 Aboueian-Jahromi 等 (2015) 的摘要未载明，需查正文。本题用**入口平均速度**。对通道型抛物线剖面，最大速度约为平均速度的 1.5 倍，同一"$Re=20$"可能对应完全不同的实际流量。
3. **温差基准与平均方式**：文献常用 $T_w-T_{in}$（或 $T_w-T_\infty$），本题亦取 $T_w-T_{in}=10$ K，但本题以**四壁总面积 $4B$** 而非单一面归一，且未采用当地主流温度或对数平均温差。若文献用壁面与当地主流温度之差，则 $h$ 与 $Nu$ 反映的是另一套定义。因此本文 $h$ 与文献 $h$ 只存在"定义不同、不可直接换算"的关系，**不预设谁高谁低**：差异的方向取决于文献所用基准温度与面积归一方式，须逐篇核对后才能判断。

因此本报告的立场应是：**文献 $Nu$ 只能作趋势与量级参照，不能作数值校验**；任何把本文 $\overline{Nu}_B\approx3.0504$ 与文献值并列成"误差百分比"的写法都应避免，除非先统一 $Re$ 的速度尺度、$\beta$、温差基准与平均方式（四壁总面积平均 vs 各面算术平均）。

### 4.3 一阶迎风、数值扩散与网格

方法侧的证据链是：一阶迎风以**单侧**面值构造对流通量，截断误差为 $\mathcal{O}(\Delta x)$，在流动与网格斜交时表现为各向异性的假扩散（Patankar 1980 的框架性讨论；Raithby 1976 针对斜向流动提出斜迎风族）。需要注意，一阶迎风的有界性并非无条件成立：它依赖离散系数全为正、矩阵为 M 矩阵等条件；本题虽按逐面累加构造对角元以获得较好的对角占优形式，但定温壁面与出口的处理会改变系数结构，因此不能笼统断言解必有界、也不会出现非物理极值。QUICK 以三点二次上游插值构造面值，是提高对流项精度的经典思路（Leonard 1979，题录级证据，本文件不转述其算例结论）；**高阶格式通常需另行检查有界性**，本题未做这一检查，因此不应把"改用高阶格式"预设为只有好处。Roache (1994) 则把"网格够不够"从定性判断变成可报告的量（GCI），并要求至少三套系统加密网格。

对本题的直接含义有三条：
- 本题 $\max Pe_{cell}=1.92$ 只说明单元面上的对流/扩散比不高，对稳定性有利；它**不能**替代网格收敛检验，也不宜与文献中不同定义、不同构型的"单元雷诺数"判据直接比较（见 §3.4）。
- 本题能量残差 $\sim10^{-14}$（相对）与矩阵残差 $\sim10^{-16}$ 只证明"离散方程被正确求解、离散通量闭合"，**不证明**截断误差小；Roache 的 GCI 需要三套网格，本题缺此条件。
- Breuer 等"每边 10–40 节点"与本题"每边 16 单元"同量级，只说明本题网格处于工程常见档位；它与正文"单一网格不能宣称网格无关"的表述一致，无需上调或下调措辞。

---

## 5. 可直接纳入中文报告的综述素材（一段，非逐篇罗列）

> 通道内方形障碍的低雷诺数绕流换热已有较多研究，但可参照的结论集中在构型与趋势层面。小阻塞比（约 1/20）条件下，方柱在恒壁温与均匀热流两种边界下均建立了努塞尔数与雷诺数的关联，并讨论了涡脱落对等温线与周向换热的影响；阻塞比增至 1/8–1/4 后，研究给出逐面局部努塞尔数与佩克莱数的关系，指出平均努塞尔数随雷诺数、普朗特数增大，而阻塞比的作用方向取决于二者。本文阻塞比 1/3 高于上述上限，$Re_B$ 与 $Pr$ 又处低端，故文献只提供趋势与定义约定，而非可直接对表的数值。
>
> 定义差异不可忽略：上述工作的雷诺数特征速度有取入口最大速度者，也有取均匀来流者，温差基准与面积归一亦不同；本文以入口平均速度、四壁总面积与入口温差定义 $\overline{Nu}_B$。特征速度可相差约 1.5 倍，两套努塞尔数因此不可换算，更不宜并列作误差百分比。
>
> 数值方面，一阶迎风以单侧面值构造通量，截断误差为一阶，在流动与网格斜交时引入各向异性数值扩散，其有界性还依赖正系数与 M 矩阵条件。斜迎风差分与 QUICK 分别从方向修正和插值阶数削弱该误差，高阶格式则需另行检查有界性。网格收敛通常以至少三套加密网格报告收敛指数，或以两套独立离散互验；本文只有单套 $48\times192$ 网格与单一格式，只能报告离散守恒，不能报告网格收敛。
>
> 因此本文定位为：在冻结流场上求解稳态能量方程，以壁面热流积分与全域能量收支两条独立通道互校，给出该工况下的 $\overline{Nu}_B$ 与四壁热流分布；文献承担趋势判断、定义约定与方法学参照的作用，本文数值不被文献验证。

（正文约 660 字，可直接置于"绪论"或"结果讨论"之前的文献综述小节；引用键见 `references.bib`。）

---

## 6. 研究空白与本题定位

1. **参数角区缺同构算例**：本次纳入文献的阻塞比上限为 1/4，低于本题 1/3；$Re_B=20$ 与 $Pr=0.696$ 又同处各自区间的低端。就这 9 篇样本而言，未检索到"高阻塞比 + 低 $Re$ + 空气 $Pr$ + 恒温四壁"同时成立的算例，故本题结果不能由文献验证，只能由文献的趋势与定义约定来框定。这一判断受检索范围限制，不排除其他数据库或未收录文献中存在同构算例。
2. **冻结流场与热边界的相容性**：本次纳入的换热研究均联立求解动量与能量方程，$Nu$ 是全耦合解的输出；本题速度场由外部给定并冻结，仅解能量方程。在可得的摘要与正文片段中，未见对这些给定场是否满足热边界相容性（例如壁面法向速度、出口回流）的讨论，因此该问题在本文中应作为**方法局限显式声明**，而不是作为"文献空白"来主张。
3. **壁面热流与全域收支的并列报告**：纳入文献多报告 $Nu$、局部热流或等温线；在可得的摘要层面，未见同时给出"四壁积分热量 = 进出口对流之差 + 入口扩散"这类闭合审计。本文把壁面通量与全域收支两条独立通道并列报告，属于方法学上的补充；但仅凭有限样本，不能推断该做法在整个领域缺位。
4. **网格与格式敏感性未量化**：Breuer (2000) 与 Roache (1994) 提供了"多网格 + 双方法"与收敛指数报告的规范，本题只有单套 $48\times192$ 网格与单一的一阶迎风格式，因此**无法判定** $\overline{Nu}_B$ 与网格收敛值相差多少、偏向哪一侧。需要说明：本项目的同网格中心差分对照（内部计算结果，非文献结论）显示，更换对流格式后 $\overline{Nu}_B$ 的变化方向可能与"数值扩散必然压低 $Nu$"的直觉相反，故此处不预设误差符号，只承认"存在未知偏差"。
5. **可推进的具体工作**：(i) 在相同冻结流场上做 2–3 套系统加密（如每边 8/16/32 单元）并报告收敛指数；(ii) 以一阶迎风为基线，加入中心差分或二阶/QUICK 类格式并比较四壁热流分解，量化格式对西壁（迎风）与东壁（背风）的不同影响，同时检查有界性；(iii) 做一次出口位置或出口条件的敏感性检查，以判断 $L/H=4$ 的影响量级；(iv) 若允许，放松"冻结流场"假设做一次耦合对照，估计半解耦误差的量级。

---

## 7. 使用约束（写入报告时请遵守）

- **禁止**把本文 $\overline{Nu}_B$ 与任何文献 $Nu$ 并列做误差百分比，除非同时统一：$Re$ 的速度尺度、$\beta$、$\Delta T$ 基准、平均方式（四壁总面积平均 vs 各面算术平均）。
- 引用 Dhiman 等 (2005) 与 Aboueian-Jahromi 等 (2015) 时，若要写 "$Re$ 定义与本文一致/不一致"，须先查其正文；本文件已标明该信息在摘要层面**不可得**。
- Leonard (1979)、Raithby (1976)、Patankar (1980) 仅有题录级证据（E3），引用时限定在"格式类别、机理、框架"层面，不得转述其算例数值，也不得把"QUICK 会过冲"写成该文的结论。
- **不得**以 Sohankar 等 (1998) 的"单元雷诺数 < 30"判定本题网格是否充分：其判据针对不同构型、指标为单元雷诺数，本题只报告单元佩克莱数，两者不可直接比较；本文未做网格收敛与域长敏感性，任何"网格已足够/域长不足"的表述都超出证据。
- **不得**由本次 9 篇样本推断"整个领域不做全域收支审计"或"文献普遍不报告隔离能量方程"；只能写"本次检索纳入的研究多为联立求解、未在可得摘要中同时报告"。
- 讨论数值扩散对 $\overline{Nu}_B$ 的影响时**不预设方向**：应写"使结果偏离网格收敛值"，除非另有格式对照证据支持具体符号。
- 所有条目的 DOI 均经 Crossref `works/{DOI}` 核验存在；`doi.org` 本次网络不可达，落地页未逐一打开，故"可访问全文"仅对 Sohankar 等 (1998) 成立。

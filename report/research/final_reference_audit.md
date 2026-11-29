# 最终参考文献审计（final reference audit）

**审计对象**：`report/main.tex`（最终 34980 字节 / 18:27:34 版）+ 其 `\input{sections/literature_review.tex}`（17:48 版）
**版本说明**：审计期间 `main.tex` 曾被保存过一次（34740 → 34980 字节，同一分钟），故在收尾时重新核对了 `\cite` 集合与 12 条 `\bibitem` 顺序，**结果未变**；本文件记录的是最终版本的状态。
**审计日期**：2026-11-29
**性质**：只读审计。未修改 `main.tex`、`references.bib`，未提交 git。
**基准**：`report/research/references.bib` 与 `report/research/verification.md` 中已核验的 Crossref/OpenAlex 记录（不重复批量检索；仅在有字段疑问处回查 Crossref）。

**结论计数：verified 12 / check 3 / needs fix 0**（needs fix 指会导致引文错误、编号错乱或证据越界的阻断项；余下 check 为 C2–C3、C5，属形式统一或证据强度层面；C1、C4 已核销）。

说明：12 条中 9 条新条目按 Crossref/OpenAlex 记录核验字段；3 条教材（#1、#7、#12）属「保留项」，判定依据是**在稿且三条格式自洽**，本次未对其版次作外部书目核验（任务要求亦为「保留且格式一致」）。

---

## 1. 编号与引用完整性

`\begin{thebibliography}{99}` 采用手写 `\bibitem`，编号 = 列表顺序。正文首引顺序（`literature_review.tex` 经 `main.tex:127` 在主文第 1 处 `\cite` 之后展开）为：

| 序 | 键 | 首引位置 |
|---|---|---|
| 1 | `yang2006heat` | `main.tex:122` |
| 2 | `sharma2004square` | `sections/literature_review.tex:1` |
| 3 | `dhiman2005confined` | `sections/literature_review.tex:1` |
| 4 | `aboueian2015blockage` | `sections/literature_review.tex:1` |
| 5 | `sohankar1998low` | `sections/literature_review.tex:3` |
| 6 | `breuer2000accurate` | `sections/literature_review.tex:3` |
| 7 | `tao2001numerical` | `sections/literature_review.tex:5` |
| 8 | `patankar1980numerical` | `sections/literature_review.tex:5` |
| 9 | `raithby1976skew` | `sections/literature_review.tex:5` |
| 10 | `leonard1979quick` | `sections/literature_review.tex:5` |
| 11 | `roache1994gci` | `sections/literature_review.tex:5` |
| 12 | `incropera2011fundamentals` | `main.tex:363` |

核对结果：
- **12 条全部被引用**，无"列而不引"条目（此前仅查 `main.tex` 会误判 5 条物理文献未引用，因它们在 `sections/literature_review.tex` 中；该文件由 `main.tex:127` 引入，位置在 `main.tex:122` 之后、其余 `\cite` 之前）。
- **bibliography 列表顺序与首引顺序逐项一致**（第 1–12 位完全对应），故顺序编码正确，无需重排。
- 全部 `\cite` 键均能在 `\bibitem` 中找到，无未定义引用；`\begin{thebibliography}{99}` 的标签宽度对 12 条足够。
- **编译证据**：`main.log`（与 `main.pdf` 同一时刻 18:27）中无 `Citation ... undefined`、无 `There were undefined references`、无 `Overfull`，输出 16 页；仅有两条无害的 xeCJK 字体重定义警告。这与"12 条全部解析、编号 1–12 连续"相互印证。

---

## 2. 逐条简表

| # | 键 | 类型 | 著录字段核对 | 与 `references.bib` | 判定 |
|---|---|---|---|---|---|
| 1 | `yang2006heat` | 中文教材 | 杨世铭, 陶文铨. 传热学[M]. 第4版. 北京: 高等教育出版社, 2006 | 不在 bib（bib 只收 9 篇新条目） | ✅ verified（保留项） |
| 2 | `sharma2004square` | 期刊 | *Numer. Heat Transf. A* **45**(3):247–269, 2004；DOI `10.1080/10407780490278562` | 作者/年卷期页/DOI 全一致 | ✅ verified |
| 3 | `dhiman2005confined` | 期刊 | *Int. J. Heat Mass Transf.* **48**(21-22):**4598–4614**, 2005；DOI `10.1016/j.ijheatmasstransfer.2005.04.033` | 一致；**页码 4598–4614 正确**（非 4594–4608） | ✅ verified |
| 4 | `aboueian2015blockage` | 期刊 | *Heat Transfer Research* **46**(6):541–562, 2015；DOI `10.1615/HeatTransRes.2015005128` | 一致；作者 `ABOUEIAN-JAHROMI J, HOSSEIN NEZHAD A, BEHZADMEHR A` 与 Crossref 全称一致 | ✅ verified |
| 5 | `sohankar1998low` | 期刊 | *Int. J. Numer. Methods Fluids* **26**(1):39–56, 1998；长 DOI | 与 Crossref 记录**逐字符相同**（见 §3.2） | ✅ verified |
| 6 | `breuer2000accurate` | 期刊 | *Int. J. Heat **and Fluid** Flow* **21**(2):186–196, 2000；DOI `10.1016/S0142-727X(99)00081-8` | 一致；**刊名正确，未误作 Computers & Fluids** | ✅ verified |
| 7 | `tao2001numerical` | 中文教材 | 陶文铨. 数值传热学[M]. 第2版. 西安: 西安交通大学出版社, 2001 | 不在 bib | ✅ verified（保留项） |
| 8 | `patankar1980numerical` | 英文专著 | PATANKAR S V. *Numerical Heat Transfer and Fluid Flow*[M]. New York: Hemisphere Publishing Corporation, 1980；**无 DOI** | 作者/题名/年/出版社/出版地一致（出版地依任务书原条目统一为 New York） | ✅ verified（原 C1 已核销） |
| 9 | `raithby1976skew` | 期刊 | *Comput. Methods Appl. Mech. Eng.* **9**(2):153–164, 1976；DOI `10.1016/0045-7825(76)90058-X` | 一致 | ✅ verified |
| 10 | `leonard1979quick` | 期刊 | *Comput. Methods Appl. Mech. Eng.* **19**(1):59–98, 1979；DOI `10.1016/0045-7825(79)90034-**3**` | 一致；**末位 -3 正确**（-2 不存在） | ✅ verified |
| 11 | `roache1994gci` | 期刊 | *J. Fluids Eng.* **116**(3):405–413, 1994；DOI `10.1115/1.2910291` | 一致 | ✅ verified |
| 12 | `incropera2011fundamentals` | 英文教材 | INCROPERA F P, DEWITT D P, BERGMAN T L, et al. *Fundamentals of Heat and Mass Transfer*[M]. 7th ed. Hoboken: Wiley, 2011 | 不在 bib | ✅ verified（保留项） |

**教材三条（#1、#7、#12）格式一致性**：中文两条均为"责任者. 题名[M]. 版次. 出版地: 出版社, 年."，英文一条为"责任者(et al.). 题名[M]. 版次 ed. 出版地: 出版社, 年."；版次表述分别用"第4版/第2版"与"7th ed."，符合中英文各自的 GB/T 与习惯写法，**三条之间无内部矛盾**。均无 DOI——教材无 DOI 属正常，且三条处理一致。

---

## 3. 重点字段专项核对

### 3.1 Leonard 末位与 Dhiman 页码
- `main.tex:468`：`10.1016/0045-7825(79)90034-3` → 与 Crossref `works/10.1016/0045-7825(79)90034-3`（*CMAME* 19(1):59–98）一致；`-2` 版本在 OpenAlex 返回 404，未被误用。
- `main.tex:461`：`2005, 48(21-22): 4598-4614` → 与 Crossref 页码 4598/4614 一致。

### 3.2 Sohankar 长 DOI 完整性
`main.tex:463` 中为：

```
https://doi.org/10.1002/(SICI)1097-0363(19980115)26:1<39::AID-FLD623>3.0.CO;2-P
```

与 Crossref 归一化记录 `10.1002/(sici)1097-0363(19980115)26:1<39::aid-fld623>3.0.co;2-p` **逐字符一致**（仅大小写差异，DOI 解析不区分大小写）。分段核对：`(SICI)` ✓、`1097-0363` ✓、`(19980115)` ✓、`26:1` ✓、`<39` ✓、`::AID-FLD623` ✓、`>3.0.CO;2-P` ✓——**未截断、未丢失 `::`、未丢失 `;2-P`**。
LaTeX 安全性：该串不含 `# % & _ $ { } ~ ^ \` 等需要转义的字符，`<`、`>`、`;`、`(`、`)` 在 `\url{}` 内均为字面量。**已用实际编译日志核销**：`main.log`（18:27）中无 `Overfull`、无 `Citation ... undefined`、无 `There were undefined references`，共 16 页正常输出，说明该长 DOI 未造成断行溢出或引用丢失。

### 3.3 Breuer 刊名
`main.tex:464` 为 *International Journal of Heat and Fluid Flow* 21(2):186–196——**正确**。这是本批最易出错的字段（常见误引为 *Computers & Fluids*），当前无误。

### 3.4 Patankar 版本
- `main.tex:466` 只有一条，著录 1980 年 Hemisphere 原版，**未附 DOI**，因此**不存在与 2018 CRC 重印 DOI 混用的问题** ✓。
- `references.bib` 的 `patankar1980numerical` 带 `doi = {10.1201/9781482234213}` 并以 `note` 说明该 DOI 指向重印本。两份文件的处理**不同但不冲突**：main.tex 走"原版无 DOI"，bib 走"原版 + 重印 DOI + 注记"。若日后统一为 bib 版本，必须保留 `note`，否则会出现"1980 年 + 2018 DOI"的年份/DOI 冲突。见 C2（C1 已核销）。

### 3.5 与 `references.bib` 的 DOI 集合比对
从 `main.tex` 提取 8 个 DOI、从 `references.bib` 提取 9 个 DOI 做集合差：main.tex 的 8 个全部命中 bib；bib 多出的唯一一个是 `10.1201/9781482234213`（Patankar 重印本），而 main.tex 有意不用——**符合第 3 项要求**。

---

## 4. 正文引用是否超出证据

| 位置 | 被引 | 论断 | 判定 |
|---|---|---|---|
| `literature_review.tex:1` | sharma | 小阻塞比方柱研究覆盖恒温/恒热流、讨论等温线与整体换热 | ✅ 与摘要一致（"尾迹演化"属轻度改写，摘要原文为涡脱落对等温线的影响） |
| `literature_review.tex:1` | dhiman, aboueian | 通道约束给出分面局部换热；平均 Nu 随 Re、Pr 增大；倾斜方柱的阻塞比作用方向随 Re、Pr 改变 | ✅ 与两篇摘要一致（趋势由 aboueian 摘要明确支撑） |
| `literature_review.tex:3` | sohankar, breuer | 文献 Re 有均匀来流/入口最大速度两种定义，亦有摘要未说明者 | ✅ 两篇的定义均已核验；"未说明"指 dhiman/aboueian，属本文自身观察 |
| `literature_review.tex:3` | — | 本题 Nu 只作趋势与定义对照，不算误差百分比 | ✅ 明确设限，符合要求 |
| `literature_review.tex:5` | raithby, leonard | 斜迎风修正方向性误差；QUICK 以二次上游插值提高精度；**高阶格式仍需另行检查有界性**（未归于该两文） | ✅ 停在"格式类别"层面，未转述 E3 文献的数值结论 |
| `literature_review.tex:5` | roache | "网格收敛指数需要至少三套系统加密网格" | ⚠️ check（C3）：核验到的摘要只写 GCI 的构造与报告建议，未逐字写"三套" |
| `literature_review.tex:5` | sohankar | 单元雷诺数建议与本题单元面佩克莱数定义不同；出口研究只作域长敏感性动机，不据此判定 L/H=4 | ✅ 完全符合"不得直接比较 cell Re 与 cell Pe" |
| `literature_review.tex:7` | — | 可得摘要中未见同类四壁积分+全域审计，但不构成领域空白判断 | ✅ 已加限定语 |
| `main.tex:387` | — | Nu 不能与不同 Re/特征长度/温差基准的研究直接比较，不计算文献误差百分比 | ✅ 与综述段一致 |
| `main.tex:445` | raithby, leonard | Q′ 与 Nu_B "偏离网格收敛值，但现有结果不能确定偏差方向" | ✅ 不预设符号 |
| `main.tex:149` | — | "与采用来流速度或入口最大速度的文献定义应加以区分" | ⚠️ check（C5）：该句未加 `\cite`，虽综述段已引，但孤立看是无出处断言 |

**未发现**：本文 Nu 与文献 Nu 的并列比较、误差百分比、以 cell Re 判据判定网格充分性、或把领域空白写成定论。

---

## 5. 必须修改项

**无阻断性必须修改项（needs fix = 0）。** 12 条引文可正常编译、编号正确、关键字段（Leonard `-3`、Dhiman 4598–4614、Breuer 刊名、Sohankar 长 DOI、Patankar 不混用 2018 DOI）全部无误。

---

## 6. 建议修改项（check，非阻断，按优先级）

| 编号 | 事项 | 现状 | 建议 |
|---|---|---|---|
| **C1** | ~~Patankar 出版地不一致~~ | **已核销**：依任务书原参考文献条目统一为 `New York: Hemisphere Publishing Corporation`；`references.bib` 的 `address` 已改为 `New York`，`publisher` 同步为 `Hemisphere Publishing Corporation`，`main.tex` 保持原值不变 | 无需处理。已记录：出版地在该书版本与数据库记录中存在差异（另有 Washington, DC 写法），**不宣称外部核验**；bib 的 `note` 与 `verification.md` 均已留痕 |
| **C2** | Patankar 无 DOI 与其余 8 条新条目形式不齐 | 8 条有 `DOI: \url{}`，Patankar 无 | **建议保持现状**：1980 原版无 DOI，补 2018 重印 DOI 会与"只保留原版"冲突。若必须统一形式，应在条目内明写"（2018 年 CRC 重印本，DOI: …）"而非只挂 DOI |
| **C3** | "至少三套系统加密网格"的证据强度 | 该表述是网格收敛研究的通行要求，但核验到的 Roache 摘要未逐字写"三套" | 可保留（属方法学常识），或改为"按网格收敛研究的方法报告离散不确定度，并以足够套数的系统加密网格支撑"；若保留，引用仍指向 Roache 1994，不算误引 |
| **C4** | ~~最终 PDF 未复验~~ | **已核销**：`main.pdf` 18:27:57 晚于 `main.tex` 18:27:34，`main.log` 无 `Overfull`、无未定义引用，16 页正常输出 | 无需处理。仅建议编译后目视扫一眼参考文献页，确认长 DOI 断行可读（日志层面已无溢出） |
| **C5** | `main.tex:149` 关于文献 Re 定义的句子无引用 | "与采用来流速度或入口最大速度的文献定义应加以区分" | 可在句末补 `\cite{sohankar1998low,breuer2000accurate}`；不补也可接受（综述段第 3 段已给出同样论断并附引用） |

**其他（与引文无关，供清理）**：`report/sections/` 下残留 `indent.log`、`literature_review.bak0`、`literature_review.bak1`（latexindent 产物，时间戳 17:42–17:48）。按项目约定应清理，不属于本次审计的引文问题，故未处理。

---

## 7. 与 `verification.md` 的一致性

- `verification.md` 记录的 9 条 DOI 与 `references.bib` 一一对应；本次比对确认 `main.tex` 使用的 8 个 DOI 全部落在该集合内。
- `verification.md` §2 列出的 5 条"引用陷阱"中，本轮检查的 4 条（Breuer 刊名、Leonard 末位、Dhiman 页码、Aboueian 姓氏）在 `main.tex` 中**均已正确落地**；第 5 条（Patankar 年份/DOI 混用）在 `main.tex` 中未发生。
- 证据层级约束（Leonard/Raithby/Patankar 为 E3）在正文中**得到遵守**：`main.tex:445` 与综述段均只写"格式类别/方向修正/类别方法"，未出现其算例数值或"QUICK 会过冲"一类归属。

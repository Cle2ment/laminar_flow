# 引文核验记录（citation verification）

**核验日期**：2026-11-29
**方法**：按 nature-academic-search 的 T1→T2 路由，先以 Crossref `works/{DOI}` 取权威题录，再以 OpenAlex `works/https://doi.org/{DOI}` 与 Sciverse `search_metadata`（DOI 精确过滤）交叉核对卷期页、作者与摘要。凡三处不一致即记为 mismatch。
**结论速览**：9 条纳入文献全部 `verified`（题录层面）；0 条 `not_found`；3 条属于"题录正确但常见引用方式有误"的 `mismatch`（记录于 §2，已在 `references.bib` 中采用正确值）。

---

## 1. 逐条判定

| # | 引用键 | 判定 | DOI | 核验依据（可复核 URL） |
|---|---|---|---|---|
| 1 | `sharma2004square` | ✅ verified | 10.1080/10407780490278562 | `https://api.crossref.org/works/10.1080/10407780490278562`：题名、Sharma/Eswaran、*Numer. Heat Transf. A* **45**(3):247–269、2004 全一致；OpenAlex 同 |
| 2 | `dhiman2005confined` | ✅ verified | 10.1016/j.ijheatmasstransfer.2005.04.033 | `https://api.crossref.org/works/10.1016/j.ijheatmasstransfer.2005.04.033`：Dhiman/Chhabra/Eswaran、*Int. J. Heat Mass Transf.* **48**(21–22):**4598–4614**、2005；OpenAlex 与 Sciverse 同（Sciverse 记 48/21，页码 4598–4614） |
| 3 | `aboueian2015blockage` | ✅ verified | 10.1615/HeatTransRes.2015005128 | Crossref 返回作者 `Aboueian-Jahromi, Jaber; Hossein Nezhad, Alireza; Behzadmehr, Amin`，*Heat Transfer Research* **46**(6):541–562、2015；Sciverse 摘要与题名一致 |
| 4 | `sohankar1998low` | ✅ verified | 10.1002/(SICI)1097-0363(19980115)26:1<39::AID-FLD623>3.0.CO;2-P | Crossref 返回 *Int. J. Numer. Methods Fluids* **26**(1):39–56、1998；Exa 命中作者自存 PDF（`cfd-sweden.se/lada/postscript_files/Sohankar_num-fluids.pdf`），页眉与页码 "VOL. 26: 39–56 (1998)" 与题录一致 |
| 5 | `breuer2000accurate` | ✅ verified | 10.1016/S0142-727X(99)00081-8 | Crossref：*Int. J. Heat **and Fluid** Flow* **21**(2):186–196、2000；FAU CRIS 机构页（`cris.fau.de/publications/119688624/`）记同一卷页；见 §2 的第 1 条更正 |
| 6 | `leonard1979quick` | ✅ verified | 10.1016/0045-7825(79)90034-3 | Crossref：*Comput. Methods Appl. Mech. Eng.* **19**(1):59–98、1979；见 §2 的第 2 条更正 |
| 7 | `raithby1976skew` | ✅ verified | 10.1016/0045-7825(76)90058-X | Crossref：*Comput. Methods Appl. Mech. Eng.* **9**(2):153–164、1976；OpenAlex `title.search:skew upstream differencing` 唯一命中 |
| 8 | `roache1994gci` | ✅ verified | 10.1115/1.2910291 | Crossref：*J. Fluids Eng.* **116**(3):405–413、1994，摘要原文（GCI、广义 Richardson 外推）可读 |
| 9 | `patankar1980numerical` | ⚠️ verified（版本需注意） | 10.1201/9781482234213 | Crossref 该 DOI 对应 **CRC Press 2018 重印本**（作者 Patankar, Suhas V.，题名 *Numerical Heat Transfer and Fluid Flow*）。1980 年 Hemisphere 原版无独立 DOI；`references.bib` 已用 `year=1980` + `note` 说明 DOI 指向重印本 |

**统计**：verified 9 / mismatch 0（题录层面）/ not_found 0 / manual_needed 0。
**另注**：§2 记录的是"元数据本身正确、但流行引用方式会写错"的情形，不计入 mismatch 统计，因为它们不影响 `references.bib` 的最终字段。
**版本注记（2026-11-29 修订）**：`patankar1980numerical` 的 `address` 由 `Washington, DC` 改为 `New York`，`publisher` 写作 `Hemisphere Publishing Corporation`，**依任务书原参考文献条目统一**，与 `main.tex` 保持一致。出版地在该书的版本与数据库记录中存在差异，本次不宣称已作外部核验；`note` 字段已记录这一取舍。

---

## 2. 引用陷阱（必须避免的写法）

1. **Breuer 等 (2000) 的期刊**：常被误引为 *Computers \& Fluids*。核验结果为 **International Journal of Heat and Fluid Flow 21(2):186–196**。本次检索最初也按 *Computers \& Fluids* 检索，Crossref/OpenAlex 均无命中，改按题名检索才定位到正确期刊——这说明该误引相当普遍。
2. **Leonard (1979) 的 DOI 末位**：正确为 `...90034-**3**`。`...90034-2` 在 OpenAlex 返回 404，Crossref 无此记录；若按后者写入 bib，将产生一个看似合法、实际指向其他条目的 DOI。
3. **Dhiman 等 (2005) 的页码**：正确为 **4598–4614**，不是常见的 4594–4608。Crossref 与 OpenAlex 两处独立给出 4598/4614。
4. **Aboueian 的姓氏**：Crossref 记为 `Aboueian-Jahromi`，部分数据库（OpenAlex 显示名）简写为 `Aboueian`。`references.bib` 采用 Crossref 全称，检索时两种写法都需尝试。
5. **Patankar 的年份与 DOI**：1980 年原版与 2018 年 CRC 重印本共用内容但 DOI 属于重印本。若在正文写"Patankar, 1980"却在 bib 中给出 2018 的 DOI 而不加说明，会被引文检查判为 year/DOI 冲突。已在 `note` 字段显式说明。
6. **Patankar 的出版地**：该书在不同版本与数据库中分别著录为 New York 与 Washington, DC（Hemisphere Publishing Corporation 的发行体系差异）。**处置：依任务书原参考文献条目统一为 `New York: Hemisphere Publishing Corporation`，`references.bib` 的 `address` 已同步为 `New York`；出版地存在版本/数据库差异，本次不宣称对外部书目作过核验。**

---

## 3. 证据层级与"不得外推"清单

| 引用键 | 读到的东西 | 未读到的东西 | 因此**不得**写入报告的内容 |
|---|---|---|---|
| `sharma2004square` | 摘要；第三方对其 $\beta=1/20$ 的记述 | 全文、关联式系数、具体 $Nu$ | 其 $Nu$ 数值、关联式系数、"$Re=20$ 时 $Nu$ 约为…" |
| `dhiman2005confined` | 摘要（OpenAlex 重建，个别连接词有损）+ 关键词字段 | 全文、$Re$ 的特征速度定义、具体 $Nu$ 表 | 其 $Re$ 定义与本文"一致"的断言；任何 $Nu$ 数值 |
| `aboueian2015blockage` | 完整摘要 | 全文、$Re$ 特征速度、分面 $Nu$ | 其在 $Re=20$ 的具体 $Nu$；把 45° 结论当作 0° 结论 |
| `sohankar1998low` | 全文 PDF（摘要 + 出口 BC 段 + 阻塞比段 + 结论段） | —（流动类，无换热） | 任何 $Nu$；把 $Re\ge45$ 的非定常结论套到 $Re=20$ 稳态 |
| `breuer2000accurate` | 摘要 + 网格表/图注片段 | 完整数据表 | 任何 $Nu$；其阻力/St 数值 |
| `leonard1979quick` | 仅题录 | 摘要、正文、算例 | 该文的具体误差量级、算例数值；只能写"提出 QUICK/二次上游插值" |
| `raithby1976skew` | 仅题录 | 摘要、正文 | 该文的误差数值；只能写"提出斜迎风差分族，处理流动与网格斜交" |
| `roache1994gci` | 摘要（GCI 定义与用途） | 正文公式与算例 | 具体 GCI 公式形式与推荐安全因子数值 |
| `patankar1980numerical` | 仅题录 | 章节内容 | 具体章节号、公式编号、"第 5 章指出…"这类未核对表述 |

---

## 4. 工具与网络故障（影响范围已评估）

| 工具/端点 | 现象 | 对结论的影响 | 处置 |
|---|---|---|---|
| academic-search MCP（`search_papers` 等） | 本运行环境未挂载，工具目录中不存在 | 无法使用原计划的 PubMed/Crossref/arXiv 并发检索 | 改用 Crossref + OpenAlex REST 直连（同为 T1），并以 Sciverse/Exa 补摘要 |
| Semantic Scholar Graph API | `ECONNRESET`（socket 被关闭），4 个 DOI 全部失败 | 少一个摘要来源 | 由 Sciverse/Exa 补齐；未降低核验标准 |
| `doi.org` HEAD 解析 | 9 个 DOI 全部 `ECONNRESET` | 无法逐一确认落地页可打开 | 改用 `api.crossref.org/works/{DOI}` 判定 DOI 存在性（权威且可复核）；"全文可访问"仅对 Sohankar 1998 成立 |
| Crossref `query.bibliographic` 批量检索 | 首次返回 **429**（限流） | 批量发现受阻 | 改为单 DOI 端点 + OpenAlex 发现；重试后成功 |
| Crossref `works/10.1016/0045-7825(76)90058-X` | 偶发 429 | 单条延迟 | 重试成功，两处来源一致 |
| Sciverse `read_content`（Dhiman 2005） | `502 FETCH_FAILED`（biz_code 12736） | 无法读全文，无法确认其 $Re$ 速度尺度 | 已在 §3 明确列为"未读到"，并在 `literature_search.md` 中把该点写成不可比原因之一 |
| Exa 对 Leonard 1979 / Raithby 1976 | 只能取到题录与二手描述（Wikipedia、教学 PDF） | 无一手摘要 | 降级为 E3，明确禁止转述数值结论 |

---

## 5. 未决项（供主代理决定是否继续）

1. **Dhiman 等 (2005) 的 $Re$ 速度尺度**未确认。若要写"本文 $Re_B=20$ 与其 $Re=20$ 属同一工况"，必须先取得全文（ScienceDirect 或机构库）。当前结论是"不可比"，这是不越出摘要证据的处理。
2. **Sharma & Eswaran (2004) 的阻塞比 1/20** 来自 Tezel 等 (2018) 的二次记述，未在原摘要中读到。若报告要写具体阻塞比，建议改为"近似无约束（小阻塞比）"或补查原文。
3. **Patankar 的章节号**未核对。若正文需要"第 5 章"这类定位，需实际翻书或取 CRC 重印本目录。
4. **未纳入近年综述**：本次检索未发现"确实相关且可核验"的近年（2020 年后）方柱通道换热综述；强行加入会违反"不凑数"原则，故空缺并在 `literature_search.md` 中说明。
5. **Celik 等 (2008) GCI 替代规范**已核验存在（10.1115/1.2960953）但未纳入，因与 Roache (1994) 功能重复；若审阅者偏好 ASME 版本，可直接替换 `roache1994gci`。

---

## 6. 表述边界修订记录（第 2 版，2026-11-29）

按主代理审阅意见，对 `literature_search.md` 做了 7 处"削弱结论强度"的修改，题录与引文未改动：

| # | 位置 | 原表述 | 现表述 |
|---|---|---|---|
| 1 | §3.4、§4.3、§7 | 用 Sohankar 的"单元雷诺数 < 30"佐证本题 $\max Pe_{cell}=1.92$ 网格不紧张 | 明确二者指标与构型不同（$Pe_{cell}=Re_{cell}\cdot Pr$，换算值仅作说明），本文不据此判定网格充分性 |
| 2 | §4.2 第 3 条 | 本题 $h$ 的定义"偏保守（偏低）" | 仅说明采用入口温差与四壁总面积平均，与当地主流温差定义不可直接换算，不预设高低 |
| 3 | §6 第 2、3 条 | "文献中几乎不被单独报告""同时审计缺位" | 改为"本次检索纳入的研究多联立求解""在可得摘要中未见同时报告"，并注明不得由有限样本推断整个领域 |
| 4 | §6 第 4 条 | "数值扩散把 $Nu$ 压到了这个值" | "无法判定与网格收敛值相差多少、偏向哪一侧"，并记录同网格中心差分对照显示方向可能相反 |
| 5 | §4.3、§5 | 一阶迎风"保证有界"；QUICK"会引入过冲/欠冲"归于 Leonard | 有界性改为"依赖正系数/M 矩阵条件，并非无条件成立"；QUICK 只写"提高对流项精度的经典思路"，高阶格式的有界性列为需另行检查 |
| 6 | §3.4、§4.1 | Sohankar 的出口/域长结论隐含判定本题域长 | 仅作为"是否值得做出口/域长敏感性检查"的动机；明确本题未做该敏感性，不能判定 $L/H=4$ 足够或不足 |
| 7 | §5、§6 | 综述段逐篇罗列、约 480 字；研究空白含全领域断言 | 综述段按"物理构型→定义差异→数值离散/验证→本文定位"重写，约 640 字；研究空白全部改为有界表述 |

修订后 `references.bib` 与 DOI 判定均未受影响（9 条、9 个 DOI，仍全部经 Crossref 核验）。

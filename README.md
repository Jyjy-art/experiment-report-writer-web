# 实验报告助手 · Experiment Report Writer（网页版）

把 [`Jyjy-art/experiment-report-writer`](https://github.com/Jyjy-art/experiment-report-writer) 这个 Skill 搬到浏览器里：上传原始实验数据，在本地完成数据审计、描述统计与假设检验、图表与规范图注，并按实验报告结构生成可编辑的 Word 草稿、质量检查清单与交付包。

纯前端、零依赖、无需构建，所有计算都在浏览器内完成，数据不会上传到任何服务器。

## 功能

1. **导入数据**：拖拽 / 选择 CSV、TSV、XLSX，或从 Excel、WPS 复制单元格后直接粘贴；内置 3 个示例（独立两组、配对前后、三组 ANOVA）。
2. **数据字典与审计**：指定分组变量、观测指标（可填单位）、是否配对；审计缺失单元格、完全重复行、无法解析的数值与 IQR 离群标记（`Q1 − 1.5×IQR ~ Q3 + 1.5×IQR`，只标记、不删除）。
3. **统计与图表**：描述统计表；独立样本 Welch t 检验、配对样本 t 检验、单因素方差分析（含 η²）与 Cohen's d / d_z；箱线图叠加个体散点及规范图注（条件、变量、n、统计量、误差线定义、单位）。
4. **报告草稿**：左侧分节编辑、右侧 A4 实时预览，自动生成摘要、数据处理、结果、讨论、结论、质量检查等段落，手动章节保留「材料未提供」占位高亮，草稿自动保存在浏览器本地。
5. **质量检查与导出**：34 项检查清单分 5 组，部分条目自动核验，可手动标记 通过 / 已修正 / 材料不足，待确认；一键导出 `实验报告.docx`、`实验报告.md`、`analysis_summary.json`、`data_audit.csv`、`quality_check.md`、`figures/*.png` 或整个交付包 zip。

## 使用方式

- **直接打开**：下载本仓库后双击 `index.html` 即可使用（现代 Chrome / Edge / Firefox / Safari）。
- **在线访问**：在仓库 Settings → Pages 中选择 `main` 分支根目录发布，即可获得在线地址。
- **本地预览**：`python -m http.server 8000`，然后访问 `http://localhost:8000`。

## 与 Skill 的一致性

- 统计口径对照原仓库 `scripts/analyze_experiment.py`：三个内置示例的检验统计量、自由度、p 值、效应量与审计结果在 6 位小数内一致。
- 报告结构与图注、质量检查条目参照 `assets/experiment-report-template.md` 与 `references/*.md`。
- 导出的 `.docx` 为原生 Word 文档（标题 / 正文 / 图表题样式、三线表、内嵌 2× PNG 图、页脚页码），可继续编辑。
- 工具只生成草稿，不替代实验设计判断与教师评分标准，也不伪造缺失数据。

## 目录结构

```
index.html                 页面骨架（5 步工作流、弹窗、提示）
assets/css/styles.css      全部样式（含响应式与打印样式）
assets/js/data.js          CSV / TSV / XLSX 解析、类型推断、变量角色建议、内置示例
assets/js/stats.js         数据审计、描述统计、Welch t / 配对 t / ANOVA、p 值与效应量
assets/js/charts.js        SVG 箱线图 / 直方图、图注生成、SVG → PNG
assets/js/report.js        报告草稿生成与结构化文档块
assets/js/docx.js          DOCX（OOXML + stored ZIP + CRC32）与 Markdown 导出
assets/js/app.js           状态管理、本地持久化、五步界面渲染与导出打包
```

## 技术说明

- 无第三方库、无网络请求：t / F 分布 p 值由不完全 Beta 函数自实现，XLSX 通过浏览器原生 `DecompressionStream` 解压解析，图表为手写 SVG。
- 工作区（数据集、草稿、检查清单）保存在浏览器 `localStorage`，刷新后恢复；「清空当前工作区」可重置。
- 原始文件只读，不会被修改或覆盖；缺失值不做插补。

## 致谢

工作流、报告结构、统计口径与质量检查清单来自 [Jyjy-art/experiment-report-writer](https://github.com/Jyjy-art/experiment-report-writer)。

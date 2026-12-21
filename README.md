# SciFig · 让科研绘图更简单

本仓库现以 `scifig` 为统一入口，支持科研数据图、参考论文图的版式学习、SVG/Blender 机制图重构及混合多面板图。SciFig 是 Scientific Figures 的缩写。仓库地址：https://github.com/zhangliang2714-ui/scifig 。

## 视频演示

| [科研机制图重构 · 27 秒](docs/videos/SciFig-Blender.mp4) | [科研组图编辑 · 24 秒](docs/videos/SciFig-Studio-3.2.mp4) |
| :--- | :--- |
| [![从 AI 草图到论文插图](docs/videos/SciFig-Blender.jpg)](docs/videos/SciFig-Blender.mp4) | [![SciFig Studio 离线编辑器](docs/videos/SciFig-Studio-3.2.jpg)](docs/videos/SciFig-Studio-3.2.mp4) |
| 以锂离子电池放电为例，用 Blender 重建三维结构，再用 SVG 添加可编辑标注。[下载 MP4](https://github.com/zhangliang2714-ui/scifig/raw/refs/heads/main/docs/videos/SciFig-Blender.mp4) | 以模拟数据演示图表联动、九宫格对齐、批量调整宽高和保存工程。[下载 MP4](https://github.com/zhangliang2714-ui/scifig/raw/refs/heads/main/docs/videos/SciFig-Studio-3.2.mp4) |

```text
使用 $scifig 根据这些数据绘图，或先测量参考图再重构版式。
```

安装时将仓库目录命名为 `scifig`，放入 Codex 的 skills 目录。已有旧版安装请更新入口名称。原机制图功能保留在 `modules/scientific-schematic-reconstruction/`，其余模块负责数据分析与选图、出版级绘图和本地数据图工具。

## SciFig Studio 3.2 离线编辑器

[下载 HTML 编辑器](https://github.com/zhangliang2714-ui/scifig/raw/refs/heads/main/modules/research-figure-studio/SciFig-Studio.html) · [使用说明与示例](modules/research-figure-studio/README.md)

下载后用 Chrome 打开。支持九宫格组图、双击编辑、批量缩放、一键对齐、Excel / CSV 数据绘图和曲线取点。保留坐标轴分组的旧 Matplotlib SVG 也可以调整宽高。没有绑定原始数据的 SVG 只能直接编辑现有图形和文字。

## VESTA 批量出图

用一份样式统一 CIF 晶体结构图和三维差分电荷密度等值面图。提供参考图、已有 VESTA 场景或手动参数，确认一个样品的预览后批量导出 PNG 和可编辑场景。

- Windows 选择 `--backend windows`，VESTA 启动时可能短暂闪屏。
- Linux／WSL 选择 `--backend linux`，使用 Xvfb 虚拟显示器。Linux 实际出图仍待验证。

[架构图、安装与命令示例](modules/vesta-batch/README.md)

## 2026-10-23 更新

- 默认只保留小图面板编号，不添加 “Independent samples”等顶部描述性标题；保留坐标、单位、图例及必要统计说明。
- 间距按渲染后的文字边界校准；九宫格尺寸作为参考案例，不是固定模板。
- 参考图先完整裁切再测量，统一原图坐标系；区分绘图区、完整面板、字形高度和字体字号。
- 修正先前 B/D/E/F 图框宽高比测量错误，记录来源与近似范围。
- 模拟数据预览与导出均带 `DEMO · SYNTHETIC DATA` 水印，保留随机种子及误差定义。
- 导出后检查文字裁切、内部重叠、数学字体、灰度可辨性和水印位置。

详细规则见 [用户确认的绘图规范](references/user-figure-conventions.md)，参考图测量见 [修正后的测量记录](references/zotero-figure-study/reference-measurements-2026-10-22.md)。各内部模块保留上游来源说明；移动目录本身不保证在宿主技能列表中隐藏嵌套 `SKILL.md`。

## 原机制图工作流

`scientific-schematic-reconstruction` 是一个将 AI 生成图片、参考图片或已有科研示意图，拆解并使用 Blender、SVG 和 Python 等工具进行科学化重构的 Codex Skill。它把不可编辑、结构不严谨或比例不适合项目书的 AI 图片，转换为可解释、可编辑、可复现的科研机制图。

## 适用场景

- 根据参考图片或 SVG 重构科研机制图；
- 将 AI 生成的科研图片拆解为可重构的结构、流程和图形资产；
- 使用 Blender 补充晶粒、纤维、节点、烧结颈和第二相等三维模型；
- 将复杂总图拆分为多个科学语义区域；
- 判断哪些区域适合 SVG，哪些区域需要 Blender 三维建模；
- 重构纤维、晶粒、配位网络、局域有序、第二相、孔隙、界面和裂纹等结构；
- 将独立模型或数据图嵌入项目书总图；
- 统一中文项目书中的字体、字号、线宽、颜色和版式；
- 优化过宽的数据图，处理分面、共享坐标轴和断轴布局。

## 基本使用

安装后，可以直接在 Codex 中调用：

```text
使用 $scifig 重构这张科研机制图。
```

典型任务是：提供一张 AI 生成的科研图片，要求 Skill 先分析图片中的科学区域，判断哪些部分用 SVG 重画、哪些部分用 Blender 建模，再将各部分重新组合成项目书风格的可编辑 SVG。

也可以直接描述任务，例如：

```text
请先拆分这张图，判断哪些区域用 SVG、哪些区域用 Blender 建模，先做线框再逐区嵌入。
```

## 推荐工作流程

1. 明确图的核心科学结论和阅读顺序；
2. 将总图切分为语义区域并标出目标尺寸；
3. 建立线框、标题、箭头和图片占位框；
4. 判断每个区域使用 SVG、Python、Blender 或已有实验图片；
5. 先单独制作和预览三维模型，再嵌入总图；
6. 统一字体、颜色、线宽、视角和比例；
7. 在最终使用尺寸下检查科学含义、可读性和文件完整性。

## 工具分工

- **SVG**：文字、箭头、流程框、二维网络、简单纤维、界面和图例；
- **Python**：有明确数据、坐标轴或断轴需求的定量图；
- **Blender**：晶粒密排、纤维交叉、烧结颈、第二相颗粒和具有体积遮挡关系的结构；
- **透明 PNG**：Blender 模型的渲染资产；
- **已有图片**：显微照片和实验装置图，仅进行必要的全局裁切和版式调整。

## 输入材料

建议提供：

- 参考图片或 SVG；
- 项目书正文或图注；
- 每个区域想表达的科学含义；
- 最终画布和嵌入位置；
- 中文字体、字号和颜色偏好；
- 必须保留或必须修改的区域。

## 输出内容

通常包括：

- 可编辑的总图 SVG；
- 必要的独立 SVG 或透明背景 3D 资产；
- 最终尺寸 PNG 预览；
- 可复现的生成或嵌入脚本；
- 关键结构修改和仍需确认的科学假设说明。

## 重要原则

- 先切分和规划，再精细绘制；
- 不直接非等比压缩含有文字、坐标轴或晶格的图；
- 局域有序、第二相、晶界孔隙和缺陷必须使用不同的视觉表达；
- 配位网络要体现中心、配体和桥联关系，不能用随机线团替代；
- 多晶结构应搭接或密排，孔隙应位于晶界或三叉结；
- 每个模型先单独预览，确认后再嵌入总图；
- 默认不覆盖原文件，每轮修改保留新版本。

详细流程见 [`references/workflow.md`](references/workflow.md)，失误复盘与验收标准见 [`references/qa-and-pitfalls.md`](references/qa-and-pitfalls.md)。

三维重构的参数化建模、相机匹配、确定性随机和参考图叠加对照见 [`references/blender-reconstruction.md`](references/blender-reconstruction.md)。

储氢材料机制图的 Blender + SVG 案例经验见 [`references/mg-h2-blender-case-2026-10-30.md`](references/mg-h2-blender-case-2026-10-30.md)，其中记录了 Alloy 密度控制、统一金属材质、主图与底部面板分工，以及版本 QA 方法。

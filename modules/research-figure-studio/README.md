# SciFig Studio 3.2

[下载离线编辑器](https://github.com/zhangliang2714-ui/scifig/raw/refs/heads/main/modules/research-figure-studio/SciFig-Studio.html) · [下载九宫格模拟数据示例](https://github.com/zhangliang2714-ui/scifig/raw/refs/heads/main/modules/research-figure-studio/examples/MgH2-project.svg)

将 HTML 保存到本地，用 Chrome 打开即可。无需安装 Node.js 或启动服务。点「打开工程」选择自己信任的 SVG、SciFig HTML 或示例文件。示例使用合成数据，仅供试用。

## 编辑与排版

- 双击子图进入单图模式，按 Esc 返回。单击可编辑文字。双击有数据绑定的图表可修改数据表、曲线、坐标和图例。
- 点「框选」后拖过子图中心，或按 Shift 加选。Ctrl + A 全选子图。拖右边改宽，拖底边改高，拖右下角同时调整。按 Shift 或选「锁定比例」可等比缩放。
- 单图尺寸用毫米，多选用百分比。选择「逐个缩放」可固定每张图的左上角。选择「整体缩放」可同步调整间距。每次应用后以新尺寸为 100%。
- 「一键优化」按行列整理可识别的图表。多选时仅处理选中的图表。请检查图例、长标签和特殊布局，Ctrl + Z 可撤销。
- Matplotlib SVG 保留轴分组时，可单独改轴框比例。「画布尺寸」默认同步缩放整图，含共享标题和图例。只改边界可能裁切内容。带标尺的照片应保持等比。

## 保存与数据来源

「保存可编辑副本」生成独立 HTML。「工程 SVG」保留数据绑定。「投稿 SVG」去除空白占位和绑定数据。分享前另行检查元数据和嵌入图片。旧版 HTML 需要通过新版的「打开工程」导入，或用下方的 upgrade 命令生成新副本。

没有原始数据表的旧 SVG 可编辑现有矢量对象。转曲文字和位图无法直接按文字编辑。图像取点的结果是估读值，需核对坐标标定、缺失段和重叠曲线。

## 从源文件构建

在本目录使用 Node.js 运行命令。选择未占用的输出路径，已有文件不会被覆盖。

```sh
node studio.cjs grid Grid.html
node studio.cjs compose examples/MgH2-project.svg Example.html
node studio.cjs data output
node studio.cjs upgrade saved.html upgraded
```

[组图格式](reconstruction.md) · [数据工程格式](portable.md) · [技能入口](SKILL.md)

## 回归测试

安装 Chrome 和 Playwright 后，在本目录运行以下命令。测试在系统临时目录生成独立样例，使用离线浏览器检查单图、批量操作、排版、导出、保存重开和 Matplotlib 风格轴框的比例。

```sh
npm install --no-save --package-lock=false playwright
node tests/run.cjs
```

## 第三方组件

构建器使用本地 [D3 7.9.0](web31/vendor/d3/LICENSE) 和 [SheetJS 0.18.5](web31/vendor/xlsx/LICENSE)。[kit.js](web31/kit.js) 内含 SciDigitizer、SVG.js 和 svgpath 的许可声明。发布的 HTML 已嵌入这些依赖。

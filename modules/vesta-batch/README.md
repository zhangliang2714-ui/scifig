# SciFig · VESTA 批量出图

为同一批晶体结构或差分电荷密度场复用视角、模型、元素色和输出设置。支持 CIF、CUBE 和 VESTA 3.5 场景。每个样品输出 PNG 和可编辑的 VESTA 场景，每批输出一份 JSON 清单。

## 架构图

```mermaid
flowchart TD
    A["用户指定视角、模型与配色"] --> D["项目样式 JSON"]
    B["参考图与代表样品"] --> C["助手拟合样式，用户确认预览"]
    C --> D
    E["已定样的 VESTA 场景"] -->|"提取相机与显示参数"| D
    D --> F["SciFig 批处理入口"]
    G["输入 CIF、差分电荷密度 CUBE 或 VESTA 场景"] --> F
    F --> H{"用户选择后端"}
    H -->|"windows"| W["Windows VESTA<br/>桌面 OpenGL，可能短暂闪屏"]
    H -->|"linux"| L["Linux 或 WSL VESTA<br/>Xvfb 虚拟显示器"]
    W --> I["逐样品应用共享样式并导出"]
    L --> I
    I --> J["PNG · 可编辑 VESTA · 批次清单"]
    I -. "首次仅渲染一份样品" .-> C
```

## 选择后端

| 选项 | 运行位置 | 窗口行为 |
| --- | --- | --- |
| `--backend windows` | Windows PowerShell，Python 3.9+ 与 VESTA 3.5 | 请求最小化和屏幕外位置。VESTA 启动仍可能闪屏，需要已登录的图形会话。 |
| `--backend linux` | Linux 或 WSL shell，Python 3.9+、Linux VESTA 3.5、Xvfb 和 Xauth | 由 Xvfb 提供独立的 X11 显示器，使用软件 OpenGL。适合要求后台无弹窗的批次。 |

每次渲染需要显式选择后端。Linux 路线失败时会返回错误。窗口尺寸参数用于 Windows，Linux 使用虚拟显示器和应用初始设置。最终像素尺寸见清单。同一批对比图使用同一个后端与 VESTA 版本。

验证状态：Windows 已用实际 CIF 和差分电荷密度数据导出 PNG。WSL 上已验证 Xvfb 可启动独立显示器，Linux VESTA 的实际出图仍待验证。

## 安装与运行

从 [VESTA 官网](https://jp-minerals.org/vesta/en/download.html) 安装对应系统的 3.5 版。运行时用 `--vesta-exe` 或 `VESTA_EXE` 指定可执行文件，也可放入 PATH。Debian／Ubuntu 安装虚拟显示依赖：

```bash
sudo apt-get install xvfb xauth libglu1-mesa
```

在模块目录执行。Windows 示例：

```powershell
python vesta_batch.py extract-style approved.vesta project-style.json
python vesta_batch.py render one.cif --backend windows --style project-style.json --output preview --preview --vesta-exe "C:\Apps\VESTA\VESTA.exe"
```

Linux／WSL 示例：

```bash
python3 vesta_batch.py render ./structures --backend linux --style project-style.json --output figures --vesta-exe /opt/scifig-vesta/VESTA
python3 vesta_batch.py render a.cube b.cube --backend linux --mode difference --style project-style.json --output cdd --vesta-exe /opt/scifig-vesta/VESTA
```

从 WSL 处理 Windows 本地文件时，使用 `/mnt/c/…` 或 `/mnt/d/…` 路径。目录输入处理直属文件。使用新输出目录，并保留场景引用的原始体积文件。

差分场需要在样式中明确指定单位、正负等值面的共同绝对阈值、颜色和不透明度。可从 [样式示例](style-example.json) 开始，具体定样步骤见 [SciFig 工作流](workflow.md)。

## 作为技能安装

将含 `SKILL.md` 的技能目录放到 Codex 的 `~/.codex/skills/` 或 DeepSeek Harness 的 `~/.dsh/skills/` 后，在会话中调用 `scifig`。VESTA 程序及系统依赖独立安装。

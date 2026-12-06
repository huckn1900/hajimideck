# HAJIMIDECK 工程路线图

GitHub Pages 的 HTML 匹配公开仓库的 `main` 提交 `dc55bcb`。Cloudflare Pages 的 HTML 在统一换行符后也与该提交相同。本轮的本地工作基线是 `971a541`，它包含之前的机柜列表优化。街机修复使用 `codex/arcade-stability`，PPC 研究从同一基线分出 `codex/ppc-wasm-jit`。两套 Pages 的稳定发布继续使用各自现有分支和部署方式。

## 源码审查

| 范围 | 实际入口和核对结果 |
| --- | --- |
| L.A. Machineguns | `index.html` 的 `LIB` 指向 `cores/model3_play_o3/`，声明 `gun: "pointer"` 和 424×384 的画布。选关说明写的是方向键和 START，关内才用鼠标瞄准与射击。引擎经 `jamma.js` 传入 MAME 参数，`feedPointer()` 把网页坐标写入 SDL3 的坐标状态。上游 Model 3 的 `set_raw()` 使用 656×424 总时序、496×384 可见区。上游游戏项使用通用 `model3` 输入表，ADC 补丁实现需要对应的发布源才能逐行复核。 |
| Crisis Zone | `index.html` 指向 `namcos22_cz_autoinc`，当前 BIOS 和分片 ROM 由 `jamma.js` 载入。画布、保留 WebGL drawing buffer、rAF 门控分别位于 `pinCanvas()`、`launch()`、`retunePacing()`。真实模拟时钟来自 `emscripten_sim_time`，音频队列和补样独立计数。页面长说明记载的自检、选关与旧停顿结果和 README 的 0.22× 不是同一构建数据。上游 0.289 的 `crszone_state::crszone()` 配置 `BUSCLOCK * 6`，游戏项带有图形不完整和未完成标志。 |
| PPC | Model 3 发布 WASM 的类型字符串包含 `MAME_NOASM`、`drcbe_c` 和 `drcuml_block::abort_compilation`。上游 `ppcdrc.cpp` 的 `execute_run()` 已经处理 UML 执行、缺块编译和缓存重置，`code_compile_block()` 已有编译失败后刷新重试路径。研究起点是测清便携 C 后端的时间占比，再比较生成 WASM 的执行路径。没有找到与发布核心对应的完整 C++ 补丁、构建参数与可重建清单。 |
| Gunblade NY | `index.html` 选择 `model2_m2b_sharc3_lg_noaud_o3`。Model 2B 的 ADSP-21062 路径和 Model 3 的 PPC 不同。单独的 CPU ÷2 候选产物未见于公开树。 |
| 光枪与移动端 | `index.html` 的 DOM 监听、`feedPointer()`、`aimAt()`、`buildTouchPad()` 同时服务多个 MAME 机柜。Dolphin 的 Wii Remote 输入在 `dolphin/src/deck-bridge.js` 和 `dolphin/src/input*.js`，应保持独立。MAME 的真实指针输入通过 SDL3 状态和设备轮询，iOS 问题还需实体设备验证。 |
| 诊断 | `jamma.js` 的 `onAbort` 和标准输出回调覆盖装载阶段，`index.html` 的 `stallReason()` 读取核心导出的错误文本。设备 tag 和 demangle 需要保留在 MAME 异常捕获端，页面只能记录导出可见内容。 |
| 存档与游戏文件 | MAME 的 `jamma.js` 通过 `cwrap` 调用即时存档，当前没有浏览器持久化调用。Dolphin 的 `core-host.js` 调用 slot，`upstream-worker-adapter.js` 已有返回即时存档文件和加载字节的接口。Wii 光盘选择在 `pickDisc()`，工作线程负责挂载。MAME 当前从 URL 取 ZIP 或分片。 |
| 部署 | `_headers` 使用了错误的 `Cross-Origin-Embedding-Policy` 拼写。 `coi-sw.js` 实际发出正确的 `Cross-Origin-Embedder-Policy` 并仅处理同源 GET。公开 Git 树对象按未压缩文件字节合计约 908 MiB，包含已跟踪的 ROM 和核心。部署核验应以两端浏览器结果和上传工件为准。 |

已排除的实验包括 PPC ÷6、`PPCDRC_FASTEST_OPTIONS`、`-video none`、重复下调画质和对 Crisis Zone 重试已证实无效的 frameskip。用户提供的倍率保留为历史数据。新结果按核心、浏览器和场景另记。

## P0 至 P3

| 阶段 | 文件与依赖 | 风险 | 测试和验收 |
| --- | --- | --- | --- |
| 当前街机修复 | L.A. Machineguns 的启动配置、控制说明和输入定位在 `index.html`。Crisis Zone 从同一个页面的核心路由、调度器时钟、呈现和音频采样分别核对。每项使用独立提交。 | 中。共享分辨率或输入代码可能影响其他机柜。 | L.A. 从冷启动到选关，再用可信输入进入真实关卡，验证光枪点击与键盘备用操作。Crisis Zone 分自检、选关、关内测量，区分慢速、停时钟、画面闪烁和音频欠载。对照东京战争验证共享路径。 |
| P0 PPC WASM JIT 可行性 | 独立分支 `codex/ppc-wasm-jit`。上游 `src/devices/cpu/powerpc/ppcdrc.cpp`、UML 后端、jamma 的 `scripts/build-core.ts`。先获得冻结的发布补丁、构建命令和可重建工件。候选通过 `?abcore=` 显式加载。 | 高。状态同步、页内存访问、设备副作用、异常、计时及缓存失效。 | 单块对拍校验寄存器、CR/XER、内存和周期。先处理整数分支和受限 RAM 访问，遇到 MMIO、异常或未覆盖指令退出到 C 后端。缓存键包含模式、PC、翻译上下文与代码代数，验证重置、重映射、自修改代码和读档。随后对 von2 同场景冷启动与预热各跑三轮，Gunblade NY 作回归控制。比较实际呈现、模拟倍率、编译停顿、缓存和运行稳定性。收益需高于重复测量波动并通过时序、碰撞、输入和音频检查。 |
| P0 独立对照 Gunblade ÷2 | Model 2B 的 driver 和构建记录，单独实验分支、单独核心 ID，依赖原候选 diff 和可重建基线。 | 高。设备时序、命中判定与定时器。 | 同一关卡对照首次加载、两分钟关内和至少 30 分钟稳定性。记录 FPS、模拟倍率、碰撞、输入与关卡通过。达标后才评估是否升级默认。 |
| P1 iOS 光枪 | Keyboard、Gamepad、Mouse、Touch、Lightgun 输入适配模块，`index.html` 的安装点，MAME 的 SDL3 输入设备层。依赖可重建的 Web 核心。 | 高。重复事件、滑屏、坐标裁切、丢失 touch ID 或按钮释放。 | iPhone Safari 用实际触屏测四角、拖动、按住、取消、旋转和多点。Android Chrome 与桌面 Chrome 逐项回归。输入通过真实触摸事件和核心接口传递。 |
| P1 诊断 | `index.html`、`jamma.js`、MAME 主循环异常捕获、Dolphin bridge/worker 报告。 | 中。逐帧错误导致日志增长和额外布局。 | 有界记录并允许导出 JSON。字段包括时间、引擎、游戏、设备、异常类型、消息、栈、阶段和构建；缺失字段标记未知。注入启动错误、运行错误和 worker 退出验证来源及限额。 |
| P2 存档 | `jamma.js`、MAME 文件层和保存完成信号、`dolphin/src/core-host.js`、worker 存档接口与 IndexedDB 适配层。依赖准确的核心版本标识。 | 高。即时存档与原生存档冲突，跨核误载，关闭时丢写。 | Quick Save/Load、关闭重开、导出再导入、拒绝错误游戏与核心版本、低配额和中断写。独立覆盖原生存档和即时存档。 |
| P2 本地 ROM | `jamma.js` 文件入口，`index.html` 的文件选择和机柜状态。复用 Wii 的本地文件挂载，ROM 识别依赖每个核心的可接受文件及校验清单。 | 中。误识别、分片损坏、大文件内存压力。 | 测完整、缺件、错误版本、损坏、超大和撤销选择。用户文件本地挂载。公开包排除缺少分发授权的游戏文件。 |
| P3 素材 | 逐台核实 `art/`、`index.html` 的 `cabinetImg`、README 素材表。记录来源和使用权限。 | 低。照片识别和版权标注。 | Tokyo Wars、Aqua Jet、Time Crisis、Virtua Cop 优先；Wii 三台另核实可靠授权来源。缺失时显示缺少照片。 |
| 双平台维护 | `_headers`、`coi-sw.js`、`status.json`。稳定版与实验版分别校验。 | 中。隔离头、worker 控制时机、25 MiB 文件上限。 | 两个实际域名分别记录导航响应、SW、`crossOriginIsolated`、SharedArrayBuffer 和 WebGPU。保留缺失时的功能提示。验证 gzip 回退、预览目录及站点根路径，并检查版本和产物大小。 |

上游参考 · [Model 3 驱动](https://github.com/mamedev/mame/blob/mame0289/src/mame/sega/model3.cpp) · [System 23 驱动](https://github.com/mamedev/mame/blob/mame0289/src/mame/namco/namcos23.cpp) · [PPC DRC](https://github.com/mamedev/mame/blob/mame0289/src/devices/cpu/powerpc/ppcdrc.cpp) · [jamma 构建脚本](https://github.com/b-rucel/jamma/blob/d60618589ba7ffe3aeaabc3730cda4037e4086a3/scripts/build-core.ts)

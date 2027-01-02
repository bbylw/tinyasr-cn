## 它是什么

tinyasr 是一套轻量级设备端语音识别库，以及一组 INT4 量化 Zipformer 模型。它把有竞争力的多语言识别准确率压进约 30–38 MiB 的单模型体积里，覆盖 75 种语言与文字变体，目标是让手机、桌面应用和浏览器（WebAssembly）都能在本地完成转写。

它不依赖外部运行时。整个库是一份零第三方依赖的 Rust 代码，对外提供 Rust API、C 头文件（`tinyasr.h`、`tinylid.h`）以及编译到浏览器的 WebAssembly 版本。

> 一次识别只接受**一个**语言代码。tinyasr 不做自动语言猜测；如果不知道语言，先调用内置的 `tinylid` 选出一个代码，再开始识别。

## 核心数字

| 项目 | 数值 | 说明 |
| --- | --- | --- |
| 单模型下载体积 | 约 30–38 MiB | gzip 压缩后的 `.tzf.gz`，解压为未压缩 INT4 模型；英语专用模型 `en.tzf` 为 33.7 MiB |
| 英语专用模型 | 错误率约降 25% | 2027 年 1 月新增的版本 11 `en.tzf`（TZF8），覆盖 `en-US`、`en-CA`、`en-GB`、`en-AU` 四种口音 |
| 运行时内存 | 约 120 MiB | 模型加载后的常驻占用 |
| 语言覆盖 | 75 种语言与文字变体 | 含方言、简繁与假名等变体 |
| 手机速度 | 约 48× 实时 | Samsung Galaxy Z Fold7 |
| 桌面速度 | 约 155× 实时 | Apple M5 Pro，4 线程，全上下文第二遍 `beam=4` |
| 浏览器速度 | 约 65× 实时 | 单线程 WebAssembly，M5 Pro，Relaxed SIMD；Chrome 4 线程约 90×+ |
| 语种识别 | 78 种语言，约 4 MiB | `tinylid`，4-bit Whisper-tiny 编码器 |
| 长录音音频窗口 | 约 2–3 MiB | 整段文件转写时的滑动窗口常驻内存 |

## 两条识别路径

**流式会话（`Session` / `tinyasr_session_*`）** 面向麦克风与实时音频。流式 pass 用因果方式持续给出开放句，停顿处再用全上下文重解码整句，并借助模型自带的 end-of-turn 头判断说话人是否说完。

**整段转写（`Transcription` / `tinyasr_file_*`）** 面向已经录好的文件。它只做全上下文 pass，把音频切成适合句子的片段，按块返回词语与时间戳；无论录音多长，音频常驻内存都保持在约 2–3 MiB。

## 开箱即用的输出

- 标点与大小写：模型直接输出带标点的文本；TZF8 模型（如 `en.tzf`）还可以内嵌 `.tpnc` 标点与大小写模型，在 `tinypar` 分段之前自动应用。
- 词级时间戳：每个词带 `start` 与 `end`，单位为秒。
- 自动分段：加载约 700 KB 的 `tinypar` 模型后，长于 300 字符的文本会插入换行与段间空行。
- 语音活动检测：内置 Silero VAD，模型文件自带 end-of-turn 头。
- 上下文词偏置：通过 `title`、`description`、`caption` 为专有名词加权，默认分数 1.3。

## 跨平台与 SIMD

同一套 Rust 内核覆盖 ARM、x86_64 与 WebAssembly：

- ARM：NEON、`dotprod`、`i8mm`
- x86_64：AVX-512 VNNI、AVX-VNNI、AVX2、AVX
- WebAssembly：SIMD128、Relaxed SIMD

多线程通过库内置线程或宿主提供的并行池完成，线程数只影响速度，不改变输出结果——不同线程数下输出逐位一致。

## 从哪里开始

1. 按[应用接入指南](/docs/integration)完成应用侧接入：构建静态库、读取 `models.json` 清单、选择候选语言并消费识别事件。
2. 阅读[快速开始](/docs/quickstart)，构建静态库并完成第一段音频的转写。
3. 查看[模型与格式](/docs/models)，弄清 `.tzf`、`.gz`、Silero VAD、`tinypar` 与 `tinylid.bin` 的关系。
4. 需要实时字幕或语音输入，直接进入[流式会话](/docs/streaming)。
5. 处理播客、会议录音等长文件，阅读[整段转写](/docs/files)。
6. 想在网页里跑起来，查看 [WebAssembly](/docs/wasm) 并打开[浏览器实时演示](/demo/)。

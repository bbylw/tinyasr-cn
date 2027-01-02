## 速度：多快算实时

tinyasr 的核心指标是“实时倍速”：处理一段音频所花的时间如果只有音频时长的 1/48，就是 48× 实时。官方 README 给出的读数统计口径为**全上下文第二遍模式（`beam = 4`）**：

| 设备与场景 | 实时倍速 | 说明 |
| --- | --- | --- |
| Samsung Galaxy Z Fold7 | 约 48× | 手机端原生长上下文 |
| Apple M5 Pro，4 线程 | 约 155× | 原生完整流程 |
| Apple M5 Pro，WebAssembly 单线程 | 约 65× | Relaxed SIMD |
| Chrome，WebAssembly 4 线程 | 约 90×+ | 全上下文第二遍 `beam=4` |

完整基准页的 Speed 行给出更具体的测量值：Samsung Fold7 在完整 `beam=4`、6,233 条 clip 的评测中为 **38.7×**（RTF = 0.0259），Apple M5 Pro 4 线程为 **120×**。两组数字来自官方不同位置的统计口径与取舍，引用时请注明来源，不要混用。

换算成更容易直觉理解的说法：

- 手机上，1 小时的会议录音理论上不到 2 分钟就能转写完成；
- Apple M5 Pro 4 线程下，实时倍速远超麦克风输入速度，可以一边播放一边转写多路音频；
- 浏览器单线程已经足够支撑实时字幕，多线程进一步提速约 40%。

不同设备的核心数量、内存带宽会影响具体结果；线程数增加不会改变输出文本。

## 体积与内存

| 指标 | 数值 |
| --- | --- |
| 单个语音模型包（gzip） | 约 30–38 MiB，基准表中各模型实测 28.7–37.9 MiB |
| 运行时内存 | 约 120 MiB |
| 流式 / 文件转写的音频内存 | 约 2–3 MiB（不随时长增长） |
| `silero-vad` 配套模型 | 约 2 MiB（始终需要） |
| `tinylid` 语种模型 | 约 4 MiB（可选） |
| `tinypar` 段落模型 | 约 0.7 MiB（可选） |

模型清单 `models.json` 共 41 条：38 个语音模型与 3 个配套模型，全部由 HuggingFace 直链分发。作为对照，主流云端语音识别服务通常需要把整段录音上传到服务器；tinyasr 把模型直接放到设备上，同一时间只需要一份约 30–38 MiB 的语音模型。

## 完整基准：73 种语言，209 项，25 套系统

官方交互式完整基准把比较范围扩展到端侧、开源权重与云端 API 三类共 25 套系统，覆盖 73 种语言、209 项评测，**每项至多取 400 条 clip**。主指标为词错误率（WER），中文、日语、粤语、韩语、泰语、老挝语、缅甸语与高棉语 8 种语言使用字符错误率（CER）；**数值越低越好**。

| 项目 | 数值 |
| --- | --- |
| 语言 | 73 种 |
| 评测项 | 209 项 |
| 参与系统 | 25 套：端侧 9、开源权重 13、云端 API 3 |
| 每项样本 | 至多 400 条 clip |
| FLEURS | 69 项 |
| Common Voice 17 | 64 项 |
| Common Voice 27 | 23 项 |
| VoxPopuli | 16 项 |
| MLS | 7 项 |
| IndicVoices | 5 项 |
| 其余数据集 | 25 个数据集各 1 项（AISHELL-1、WenetSpeech Meet、JSUT、ReazonSpeech、VIVOS、LibriSpeech (other)、GOLOS (crowd)、RuLibriSpeech、AMI (IHM)、GramVaani、Kathbath、Casablanca (EG)、MGB-2、SADA22、LSVSC、Zeroth-Korean、Thai TVSpeech、BDDC、NCHLT、FT Speech、NPSC (Bokmål)、Samrómur、AsoSoft、Hebrew KAN、SASpeech） |

数据集中既有 FLEURS、Common Voice 27 这样的较新多语言集合，也有 AISHELL-1、WenetSpeech Meet、JSUT、ReazonSpeech、VIVOS、RuLibriSpeech、MGB-2 等针对单一语言的高质量测试集，用来补足长尾语言和真实场景。

### 25 套系统的全量均值

下表是每套系统在**自身覆盖到的全部评测项**上的 WER / CER 平均值，按分组与官方顺序排列。“评测项数”一列说明该均值覆盖了多少项，覆盖范围不同的系统不能直接横向排名。

| 系统 | 分组 | 体积 / 参数 | 平均 WER / CER（%） | 评测项数 |
| --- | --- | --- | --- | ---: |
| tinyasr | 端侧 | ~34 MB · ~60M | 12.10 / 5.25 | 209 |
| Google ML Kit | 端侧 | ~50 MB · ? | 16.35 / 9.60 | 80 |
| Apple Speech | 端侧 | ~182 MB · ? | 29.36 / 10.71 | 70 |
| Apple Dictation | 端侧 | ~540 MB · ? | 17.27 / 10.10 | 114 |
| Moonshine | 端侧 | ~120 MB · 27-61M | 17.96 / 11.53 | 31 |
| Whisper Tiny | 端侧 | 78 MB · 39M | 85.08 / 46.16 | 197 |
| Whisper Base | 端侧 | 148 MB · 74M | 68.50 / 37.31 | 197 |
| Whisper Small | 端侧 | 488 MB · 244M | 49.65 / 28.07 | 197 |
| OWSM v4 Base | 端侧 | 408 MB · 102M | 69.51 / 31.40 | 206 |
| Whisper Large v3 | 开源 | 3.1 GB · 1.55B | 31.91 / 17.26 | 197 |
| Whisper Turbo | 开源 | 1.6 GB · 809M | 35.24 / 20.98 | 197 |
| Cohere 2 | 开源 | 4.0 GB · 2.0B | 5.81 / 3.37 | 60 |
| Cohere 2 Nano | 开源 | 900 MB · 450M | 7.90 / 4.60 | 60 |
| Parakeet v3 | 开源 | 1.2 GB · 600M | 12.56 / 4.74 | 82 |
| omniASR 7B | 开源 | 29.1 GB · 7.0B | 14.19 / 5.59 | 209 |
| omniASR 300M | 开源 | 600 MB · 300M | 34.43 / 14.04 | 209 |
| Qwen3-ASR 1.7B | 开源 | 3.5 GB · 1.7B | 13.97 / 6.16 | 105 |
| Qwen3-ASR 0.6B | 开源 | 1.2 GB · 600M | 22.00 / 9.52 | 105 |
| GigaAM v2 | 开源 | 1.5 GB · 776M | 5.40 / 2.15 | 66 |
| OWSM v4 Small | 开源 | 1.5 GB · 370M | 54.51 / 23.66 | 206 |
| OWSM v4 Medium | 开源 | 3.9 GB · 1.02B | 47.09 / 21.71 | 206 |
| SenseVoice | 开源 | 470 MB · 234M | 10.39 / 8.77 | 20 |
| Google Chirp 3 | 云端 | API · Cloud | 11.74 / 6.23 | 193 |
| MAI Transcribe 2.5 | 云端 | API · Cloud | 8.09 / 3.44 | 184 |
| Voxtral Small 3 | 云端 | API · Cloud | 30.35 / 20.04 | 209 |

`?` 表示官方未给出参数量；`API · Cloud` 表示云端调用，没有本地下载体积。

tinyasr 在全部 209 项上的平均值为 **12.10 / 5.25**。把它与同项端侧竞品逐项比较（按主指标，数值更低者胜）：在 209 项中有 **164 项**低于所有同项端侧竞品，45 项高于最佳端侧竞品。分系统看共享评测项：对 Google ML Kit 有 74 项更低、6 项更高（共 80 项共享）；对 Apple Dictation 有 108 项更低、6 项更高（共 114 项）；对 Apple Speech 则略占上风，37 项更低、33 项更高（共 70 项）；对 Whisper Tiny 的 197 项共享评测全部更低。开源与云端系统在覆盖到的语言上通常更强，但体积与部署条件完全不同：Cohere 2 为 4.0 GB、omniASR 7B 为 29.1 GB、MAI Transcribe 2.5 需要调用云端 API，而 tinyasr 每个语言包约 34 MB。

### 中文与粤语

| 语言 | 数据集 | 评测项 | tinyasr | 最佳对手 | 对手均值 | 对手 ÷ tinyasr |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| 中文（简体） | FLEURS | 400 | 9.97 | MAI Transcribe 2.5 | 5.63 | 0.56× |
| 中文（简体） | Common Voice 17 | 400 | 13.11 | MAI Transcribe 2.5 | 5.26 | 0.40× |
| 中文（简体） | AISHELL-1 | 400 | 5.57 | Qwen3-ASR 1.7B | 2.26 | 0.41× |
| 中文（简体） | Common Voice 27 | 400 | 12.12 | MAI Transcribe 2.5 | 4.97 | 0.41× |
| 中文（简体） | WenetSpeech Meet | 400 | 13.75 | MAI Transcribe 2.5 | 6.10 | 0.44× |
| 粤语 | FLEURS | 400 | 11.06 | MAI Transcribe 2.5 | 4.78 | 0.43× |
| 粤语 | Common Voice 17 | 400 | 6.80 | Qwen3-ASR 1.7B | 5.20 | 0.76× |
中文 5 项测试覆盖 FLEURS、Common Voice 17、AISHELL-1、Common Voice 27 与 WenetSpeech Meet，粤语 2 项覆盖 FLEURS 与 Common Voice 17，均为 CER（表中直接列出数值）。解读这组读数时可以抓住四点：

- **端侧范围内领先明显。** 对 Google ML Kit 的 5 项中文测试，tinyasr 均大幅更低（例如 Common Voice 17 为 13.11 对 25.99，WenetSpeech Meet 为 13.75 对 43.42）；对 Apple Dictation 也在全部 5 项上更低。
- **与 Apple Speech 非常接近。** 5 项中文测试中 Apple Speech 均略低 0.63 至 3.34 个百分点（例如 FLEURS 9.2 对 9.97，AISHELL-1 4.6 对 5.57）；但在粤语 Common Voice 17 上，tinyasr 以 6.80 优于 Apple Speech 的 9.46。
- **开源与云端前沿模型仍更强。** MAI Transcribe 2.5 在 5 项中取得最低值（4.78 至 6.10）；AISHELL-1 与粤语 Common Voice 17 的最佳成绩来自 Qwen3-ASR 1.7B，分别为 2.26 与 5.20。它们的代价是云端调用或 GB 级下载体积。
- **对 Whisper 系列优势稳定。** 除中文 FLEURS（Whisper Large v3 为 7.88）与中文 Common Voice 17（12.50 对 13.11）外，其余 3 项中文与 2 项粤语测试 tinyasr 都更低；粤语 Common Voice 17 上 Whisper Large v3 为 28.79，tinyasr 为 6.80。

### 其他代表性语言的 tinyasr 读数

下表列出 11 种常用语言的 tinyasr 单项结果，格式为 WER / CER（%），日语为 CER；`—` 表示该语言没有对应数据集的评测项。

| 语言 | 代码 | FLEURS | Common Voice 17 | Common Voice 27 |
| --- | --- | --- | --- | --- |
| 英语 | `en` | 5.8 / 2.4 | 9.9 / 5.1 | 11.6 / 6.1 |
| 俄语 | `ru` | 5.1 / 1.4 | 7.6 / 2.1 | 6.2 / 1.4 |
| 印地语 | `hi` | 10.4 / 3.9 | 10.8 / 4.1 | — |
| 法语 | `fr` | 8.8 / 3.0 | 13.6 / 5.0 | — |
| 德语 | `de` | 7.7 / 2.1 | 9.4 / 2.9 | — |
| 西班牙语 | `es` | 5.7 / 2.0 | 8.9 / 3.3 | 8.9 / 3.6 |
| 日语 | `ja` | 7.7 | 15.1 | — |
| 韩语 | `ko` | 5.5 | 5.1 | — |
| 阿拉伯语 | `ar` | 5.0 / 2.0 | 6.2 / 1.8 | — |
| 越南语 | `vi` | 6.8 / 4.0 | 6.2 / 2.9 | 7.0 / 3.4 |
| 乌克兰语 | `uk` | 6.5 / 1.8 | 8.6 / 2.0 | 9.1 / 2.1 |
从这些读数可以看到，tinyasr 在俄语、德语、西班牙语、韩语、阿拉伯语与印尼语等语言上把 FLEURS 的 WER 控制在 5 至 9 附近；英语、法语和日语在 Common Voice 的域外口音与噪声条件下明显更难。不同数据集之间不可直接比较：Common Voice 27 是比 17 更新、更难的版本，同一模型常出现 1 至 4 个百分点的回落属于正常现象。

### 怎样理解这些数字

- **只在同一语言、同一数据集内比较。** FLEURS 是朗读语料，Common Voice 是众包口音，AISHELL-1 是安静环境下的中文朗读；同一个模型在不同数据集上相差 5 个百分点并不代表模型变差。
- **先看覆盖率再看均值。** 只有 tinyasr、omniASR 7B、omniASR 300M 与 Voxtral Small 3 覆盖全部 209 项；Cohere 2、Cohere 2 Nano 只测了 60 项，GigaAM v2 只测了 66 项且以俄语为主，SenseVoice 只测了 20 项。它们在少量亚洲或俄语任务上的均值很低，不能与覆盖 209 项的系统直接对比。
- **区分 WER 与 CER。** 中文、日语、粤语、韩语、泰语、老挝语、缅甸语与高棉语没有天然词边界，统一使用 CER；跨语言的“平均 WER”只作粗略概览。
- **把体积算进去。** tinyasr 约 34 MB 的包体积比 Whisper Tiny 的 78 MB 还小，不到 Cohere 2 的百分之一、omniASR 7B 的千分之一；端侧可部署性与云端上限是两个不同的优化目标。

### 复现与更多数据

官方完整基准页支持在全部 209 项之间切换 WER / CER、多选语言、按三类系统筛选，并提供误差与下载体积的散点图：

**https://dkaraush.github.io/tinyasr/benchmark.html**

首页的[基准实验室](/#benchmarks)提供同一份数据的交互式散点图、逐项底稿与筛选，适合按语言、数据集或指定对手快速查阅。原始结果与评测脚本均在官方代码库中，可以按相同数据集与分片复现。

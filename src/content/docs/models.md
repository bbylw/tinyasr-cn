## 模型清单与版本规则

全部可下载文件的清单位于 HuggingFace：

**https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models.json**

清单当前为 v11，共 41 条：38 个语音模型（新增 33.7 MiB 的英语专用模型 `en.tzf`），以及 `silero-vad`、`tinylid`、`tinypar` 三个配套模型。每条记录形如：

```json
{ "languages": ["hi", "hi-Deva", "mr", "mr-Deva", "ur"], "model": "https://…/hi-mr-ur.tzf.gz", "version": 10 }
```

- `languages`：该文件面向的语言代码，默认变体排在最前；`tinylid`、`tinypar`、`silero-vad` 不是语言代码，而是配套模型。
- `model`：gzip 压缩文件的直链，解压后再加载。
- `version`：使用该文件所需的最低 `tinyasr_version()`。

**版本规则**：对每个基础语言（第一个 `-` 或 `_` 之前的部分，忽略大小写），取 `version` 不高于当前库版本的最高条目；同一版本有多个条目时，优先列出该语言更多变体的条目，并忽略其它模型里的裸基础代码。更高版本完全忽略，不展示、不下载也不加载。必须按基础语言解析而不是按文件解析，因为新版本可能拆分语言或扩展地区 / 文字变体。配套模型遵循同一规则；比较代码时忽略大小写，并把 `_` 视为 `-`（库对 `sr-Latn` 报告的是 `sr_latn`）。

客户端应缓存整份清单并在每次启动时重新解析，约每天或应用更新后再拉取；更新时保留旧文件直到新文件就绪，加载失败则删除并重新下载。模型文件由 HuggingFace 分发，官方计划今后从代码树移除 `models/` 目录，避免克隆时拉取上 GB 的文件。完整流程见[应用接入指南](/docs/integration)。

## 文件清单

运行 tinyasr 需要识别模型与 VAD；段落模型和语种识别模型按需添加。

| 文件 | 是否必需 | 加载方式 | 作用 |
| --- | --- | --- | --- |
| `*.tzf` | 必需 | `tinyasr_load` / `tinyasr_load_file` | 未压缩 INT4 识别模型，内含 end-of-turn 头 |
| `*.tzf.gz` | 分发文件 | 宿主机解压为 `.tzf` | gzip 压缩的模型包，体积约 30–38 MiB |
| `silero_vad.onnx` | 必需（与模型一起加载） | 同上 | Silero VAD v5 或 v6，用于语音活动检测 |
| `tinypar.tpar` | 可选 | `tinyasr_set_para` / `tinyasr_set_para_file` | TPAR4 INT4 段落 / 换行模型，约 700 KB |
| `tinylid.bin` | 可选 | `tinylid_load` | 4-bit Whisper-tiny 语种识别模型，约 4 MiB |

模型文件以 gzip 压缩形式分发，库读取的是解压后的原始文件。若直接读取 `.tzf.gz`，`tinyasr_load` 会返回 NULL 并给出原因。清单里 `silero-vad` 始终需要，`tinylid` 与 `tinypar` 分别对应语种识别与长文本分段。

## .tzf 识别模型

`.tzf` 是未压缩的 INT4 模型文件，包含：

- Zipformer / Zapformer 声学编码器与 TDT + LSTM 解码器、joiner 权重；
- 模型支持的语言代码与书写规则；
- end-of-turn 检测头；
- 部分模型附带的 VAD 阈值（`vad_on` / `vad_off`）。

库当前版本为 11，能读取以下格式：


| 格式 | 说明 |
| --- | --- |
| TZF8 | 版本 11 引入的最新格式，可内嵌可选的 `.tpnc` 标点与大小写模型，在 `tinypar` 之前自动应用；英语专用模型 `en.tzf` 使用该格式 |
| TZF7 | 较新的模型格式，基于 `zapformer_v10` 因果编码器 |
| TZF6 | 按语言携带书写规则，例如中文按字计时、自带句末标点 `。？！` |
| TZF5 | 可把首个 token 块只分配给首个语言，适合没有英语的模型（如 `fr-de`） |
| TZF4 | 每个语言自带 decoder 向量，方言代码可以影响输出风格 |
| TZF3 | 在文件内声明自身支持的语言代码 |
| TZF1 / TZF2 | 版本 2 的早期模型文件 |

每次加载都会校验文件完整性、格式版本与 end-of-turn 头。校验失败时返回 NULL，并在 `err` 中写入原因，不会崩溃。

## 语言代码由模型决定

tinyasr 不内置一份固定的语言表；可用的语言代码来自模型文件本身。启动后可以查询：

```c
uint32_t n = tinyasr_lang_count(m);
for (uint32_t i = 0; i < n; i++) {
    printf("%s\n", tinyasr_lang(m, i));
}
```

会话创建时必须传入其中一个代码（大小写不敏感），或者传入该模型拥有变体的基础语言名，例如模型包含 `uz-Latn` 时传 `"uz"` 会落到第一个变体。**不支持**传入 NULL、空字符串或逗号分隔的多个语言；需要从多个语言中选一个时，先用 `tinylid_detect` 选出结果。

`zh.tzf` 是特殊案例：同一个中文模型可以接受 `zh-Hans` 与 `zh-Hant`，同一段普通话音频会分别输出简体与繁体文本。

## Silero VAD

tinyasr 使用 Silero VAD 做语音活动检测，读取 ONNX 格式的 v5 或 v6 文件。它有两个作用：

- 在流式会话中判断语音与静音，配合 end-of-turn 头决定句子何时提交；
- 在 `tinylid` 中过滤音乐、噪声与静默，只把真正的人声交给语种模型。

加载接口要求同时提供识别模型与 VAD 的字节：

```c
tinyasr_models *m = tinyasr_load(asr_bytes, asr_len, vad_bytes, vad_len, err, sizeof err);
```

## tinypar 段落模型

`tinypar.tpar` 是可选的 TPAR4 INT4 模型，约 700 KB。调用 `tinyasr_set_para` 或 `tinyasr_set_para_file` 后，流式会话与文件转写会在长文本中插入 `\n` 或 `\n\n`：

- 超过约 300 字符的文本会自动分段；
- 流式会话结束时若包含 `tinypar`，会额外产生一个 `replace` 事件，用完整的全上下文段落替换此前的所有提交词；
- 必须在加载模型之后、且没有任何存活的会话或文件时设置；存在存活会话或文件时调用会返回 0。

不加载 `tinypar` 时，长文本保持单段输出，其余能力不受影响。

## 模型包与语言组合

浏览器演示按语言组合打包模型，每个包约 30–38 MiB。常见分组包括：

| 模型文件 | 语言 |
| --- | --- |
| `zh.tzf.gz` | 中文（简体、繁体） |
| `en.tzf.gz` | 英语（美式、加式、英式、澳式，TZF8 v11） |
| `en-ru-uk.tzf.gz` | 俄语、乌克兰语（清单兼容保留 `en` 代码，英文优先用 `en.tzf`） |
| `en-es-it-pt.tzf.gz` | 西班牙语、意大利语、葡萄牙语 |
| `ja.tzf.gz` | 日语（标准、平假名、片假名） |
| `ko.tzf.gz` | 韩语 |
| `ar.tzf.gz` | 阿拉伯语（标准语与 11 种地区方言） |
| `hi-mr-ur.tzf.gz` | 印地语、马拉地语、乌尔都语 |

完整的 38 个语音模型包、98 个语言 / 文字代码可在首页的[模型图谱](/#models)中搜索、展开并获取 HuggingFace 下载链接与清单版本。

## 语种识别模型 tinylid

`tinylid.bin` 约 4 MiB，使用 4-bit Whisper-tiny 编码器，支持 78 种语言识别。它独立于识别模型，拥有自己的 C 接口 `include/tinylid.h`。`tinylid` 模型实例在加载后不可变，可以跨线程共享。

配合 `tinylid_set_vad` 与 `tinylid_speech`，可以先从音频中裁剪出纯人声，再交给 `tinylid_detect` 在候选语言列表里选出最可能的一种。详见[语种识别](/docs/lid)。

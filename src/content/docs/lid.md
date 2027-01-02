## 为什么需要独立语种识别

tinyasr 的识别接口一次只接受**一个**语言代码：传入 NULL、空字符串或 `"en,ru"` 这样的列表都会报错，库也不会替你猜测语言。当应用不知道用户会说什么语言时，正确的做法是先调用内置的 `tinylid` 选出一个代码，再用这个代码创建会话或文件对象。

`tinylid` 是库的一部分，与识别模型打包在同一个静态库中，使用独立头文件 `include/tinylid.h`。

## 模型与能力

- 模型文件：`tinylid.bin`，约 4 MiB；
- 网络结构：4-bit 量化 Whisper-tiny 编码器；
- 输出类别：78 种语言；
- 输出格式：每个语言一个概率，或通过 `tinylid_detect` 直接在候选列表里选出最可能的一个；
- 输入音频：单声道 float，采样率 1–768 kHz 均可（内部重采样到 16 kHz），只使用前 30 秒。

`tinylid` 模型实例加载后不可变，可以跨线程共享。除非调用 `tinylid_set_threads`，它本身不会启动额外线程。

## 加载模型

```c
TinylidModel *tinylid_load(const uint8_t *model, size_t len);
void tinylid_free(TinylidModel *m);
```

`tinylid_load` 会复制模型字节，调用后可以释放原始缓冲区。加载失败返回 NULL。加载后可以查询模型的输出类别：

```c
uint32_t n = tinylid_num_languages(lid);
for (uint32_t i = 0; i < n; i++) {
    printf("%s\n", tinylid_language(lid, i));
}
```

语言代码通常为 ISO 639-1（如 `uk`、`en`）；库尔德语的两个变体以 `ku-Sorani`、`ku-Kurmanji` 的形式出现；部分模型还可能带有一个 `nospeech` 类别。

## 只识别语音：VAD 门控

直接对整段录音做语种识别，音乐、噪声、掌声与静音都会干扰结果。推荐先给 `tinylid` 设置 Silero VAD：

```c
int32_t tinylid_set_vad(TinylidModel *m, const uint8_t *vad, size_t len);
int64_t tinylid_speech(const TinylidModel *m, const float *audio, size_t n, float *out);
```

`tinylid_set_vad` 接收与 `tinyasr_load` 相同的 `silero_vad.onnx` 字节（v5 或 v6），在加载模型之后、跨线程使用之前调用。之后 `tinylid_speech` 会把音频中真正的人声截取到 `out` 中：

- 音乐、噪声与静音被排除；
- 每段语音前后保留约 200 ms；
- 短于 250 ms 的语音片段被丢弃；
- 返回写入的样本数，除以 16000 即为纯语音的秒数；
- 处理开销约为手机上每秒音频 1.3 ms（大核、调用线程）；
- `out` 不能与 `audio` 内存重叠；`out` 为 NULL、未对齐或与输入重叠时返回 -1。

把 `out` 的前 `samples` 个样本交给 `tinylid_detect`，它听到的就是语言本身，而不是环境声。

## 选出语言：`tinylid_detect`

```c
int32_t tinylid_detect(
    const TinylidModel *m,
    const float *audio, size_t n,  // 16 kHz 单声道 float
    const char *candidates,         // "en,ru,uz-Cyrl"，NULL 或 "" 表示模型认识的全部语言
    char *lang_out, size_t lang_len, // 建议至少 32 字节
    float *p_out);                 // 可传 NULL
```

返回值约定：

| 返回值 | 含义 |
| --- | --- |
| `1` | 成功。`lang_out` 写入一个 NUL 结尾的语言代码，`p_out`（若非 NULL）写入它在候选中的概率 |
| `0` | 没有检出语音，或 `tinylid` 不认识候选列表里的任何语言 |
| `-1` | 参数错误：模型、音频或 `lang_out` 为 NULL，或者 `lang_out` 缓冲区不够大 |

补充说明：

- `candidates` 填写你实际能提供的所有模型的语言代码，以逗号分隔；传 NULL 或空字符串时会考虑模型认识的全部语言。
- 只有前 30 秒人声参与判断：对录音来说，开头一分钟通常已经足够；实时场景里说上几秒后再调一次即可。
- 即使说话的语言不在候选里，也会返回最像的候选，只是概率会很低，调用方应结合 `p` 判断是否可信。
- 多个写法听起来相同（如 `uz-Latn`、`uz-Cyrl`）时，返回列表中排在前面的那个，因此把用户书写习惯对应的代码排在前面。
- 返回的代码可以直接传给 `tinyasr_session_new` 或 `tinyasr_file_new`。

## 自动选择语言的完整流程

```c
// 1. 加载识别模型、VAD 与语种模型
tinyasr_models *m = tinyasr_load_file("zh.tzf", "silero_vad.onnx", err, sizeof err);
TinylidModel *lid = tinylid_load(lid_bytes, lid_len);
tinylid_set_vad(lid, vad_bytes, vad_len);

// 2. 截取人声
float *speech = malloc(n * sizeof(float));
int64_t speech_len = tinylid_speech(lid, pcm, n, speech);

// 3. 在候选语言里选一个
char lang[32];
float p = 0.0f;
int32_t found = tinylid_detect(
    lid, speech, (size_t)speech_len,
    "zh-Hans,zh-Hant,en,ja,ko", lang, sizeof lang, &p);
if (found != 1) {
    // 没有语音或无法判断：回退到默认语言
    snprintf(lang, sizeof lang, "zh-Hans");
}

// 4. 用选出的语言创建会话或文件
tinyasr_session *s = tinyasr_session_new(m, lang, NULL, 4, 0, err, sizeof err);
```

## 概率分布与候选限制

如果应用要把概率直接展示给用户，可以使用 `tinylid_predict`：

```c
int32_t tinylid_predict(
    const TinylidModel *m, const float *audio, size_t n,
    uint32_t sample_rate, int32_t exact, float *probs_out);
```

- `sample_rate` 可以是 1–768 kHz，内部重采样到 16 kHz；
- `exact = 1` 时把音频补齐到 30 秒，与训练时一致，最准确但耗时固定；`exact = 0` 只用真实音频长度，短片段更快、略不准确；
- 只使用前 30 秒；
- 音频也可以是任意采样率的原始音频，`tinylid` 会自行处理。

如果模型认识的语言多于你的应用能支持的语言，可以用 `tinylid_restrict` 把概率重新分配到允许的候选集合上：

```c
int32_t tinylid_restrict(const TinylidModel *m, const float *probs, const char *langs, float *out);
```

`langs` 是逗号分隔的列表。子标签如 `uz-Cyrl` 按基础语言 `uz` 看待；基础语言如 `ku` 会同时允许 `ku-Sorani` 与 `ku-Kurmanji`。不在列表内的语言会把概率让给它最接近的已列语言（例如只列 `ru` 时，乌克兰语会归入俄语）；若模型带 `other` 类，则可能归入 `other`。输出对允许集合与 `other` 求和为 1。

## 多线程与 WASM 辅助接口

- `tinylid_set_threads(m, threads)`：为 `tinylid_predict_parallel` 启用库内置线程，默认 1；
- `tinylid_set_parallel_for(m, parallel_for, user, threads)`：把并行步骤交给宿主线程池，与 `tinyasr_set_parallel_for` 使用同一组任务函数类型，一个线程池可以同时服务两者；
- `tinylid_predict_parallel(...)`：返回与 `tinylid_predict` 相同的结果；
- `tinylid_log_mel(m, audio, n, sample_rate, out)`：输出前 30 秒的 Whisper log-mel 特征，`out` 需要容纳 `80 * 3000` 个 float（mel 优先排列）；如果模型的 mel 数量不是 80、指针为 NULL 或采样率无效，返回 -1；
- WebAssembly 构建额外导出 `tinylid_alloc` 与 `tinylid_dealloc`，用于在 wasm 内存中分配 16 字节对齐的缓冲区，供 JS 宿主传入模型字节与音频。

## 浏览器里的自动语种识别

浏览器演示页把 `tinylid` 放在独立的 Worker 里运行，与识别 Worker 分开。录音或上传文件后，它先根据已经说出的语音推断语言，再选择对应的模型包下载与识别；在实时场景里，`tinylid` 会边说边识别，较早给出语言建议并允许用户手动更改。实现细节参见 [WebAssembly](/docs/wasm)。

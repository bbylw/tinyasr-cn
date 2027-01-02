## 适用场景

整段转写面向已经录好的音频：会议录音、播客、访谈、课程与任何长文件。它只做全上下文 pass，把音频按停顿切成适合句子的片段，再逐段返回词语与时间戳。

与流式会话相比：

- 不使用流式因果 pass，所有结果都来自全上下文解码，准确率更高；
- 通过约 2–3 MiB 的音频滑动窗口处理长录音，内存不随录音时长线性增长；
- 结果是一个迭代器：喂完一段音频，就能取走已经解码好的片段。

## 创建文件转写

```c
tinyasr_file *tinyasr_file_new(
    const tinyasr_models *m,
    const char *lang,     // 单个语言代码，例如 "zh-Hans"
    uint32_t beam,        // 全上下文 beam 宽度；0 使用默认值 4
    char *err, size_t err_len);

void tinyasr_file_set_context(
    tinyasr_file *f, const char *title, const char *description,
    const char *caption, float score);
```

`lang` 规则与流式会话相同：必须且只能是一个语言代码，不支持列表或自动猜测。需要自动选语言时，先调用 `tinylid_detect`。`beam = 0` 使用库默认值 4；设为 1 时退化为贪心解码，速度更快；设置上下文词偏置时也可以使用 `beam = 2`（贪心无法利用上下文）。

## 推入音频与取回结果

```c
tinyasr_file_push(f, pcm, n);        // 喂入 16 kHz 单声道 float32 PCM
for (;;) {
    const char *piece = tinyasr_file_next(f);
    if (piece == NULL) break;         // 当前没有可交付的片段
    handle_words(piece);              // JSON 数组：[{"text","start","end"}, ...]
}
tinyasr_file_finish(f);              // 声明音频结束
for (;;) {
    const char *piece = tinyasr_file_next(f);
    if (piece == NULL) break;         // 所有片段已取完
    handle_words(piece);
}
tinyasr_file_free(f);
```

关键约定：

- `tinyasr_file_push` 与 `tinyasr_file_finish` 没有返回值，它们只负责喂数据与标记结束。
- `tinyasr_file_next` 返回一个片段的最终词语，格式为 JSON 数组，每个词包含 `text`、`start`、`end`（秒）以及可选的 `join`。返回 NULL 表示当前还需要更多音频，或者结束之后所有片段都已交付。
- 返回的字符串归文件对象所有，在下一次调用 `tinyasr_file_next` 前有效。
- 不用等到所有音频都喂完才开始取结果：一边 `push`，一边用 `next` 排空已解码片段即可做流式进度展示。

## 一个完整循环

处理任意长度文件时，推荐按固定大小的音频块循环推入：

```c
const size_t CHUNK = 16000;  // 1 秒音频
for (size_t offset = 0; offset < total; offset += CHUNK) {
    size_t n = total - offset < CHUNK ? total - offset : CHUNK;
    tinyasr_file_push(f, pcm + offset, n);

    const char *piece;
    while ((piece = tinyasr_file_next(f)) != NULL) {
        append_transcript(piece);
    }
    report_progress(tinyasr_file_position(f), tinyasr_file_progress(f));
}

tinyasr_file_finish(f);
const char *piece;
while ((piece = tinyasr_file_next(f)) != NULL) {
    append_transcript(piece);
}
```

## 进度与位置

文件对象提供两个只读查询：

| 函数 | 返回值 | 说明 |
| --- | --- | --- |
| `tinyasr_file_progress(f)` | `0..1`，NULL 时返回 `-1` | 已解码位置占已推入音频的比例 |
| `tinyasr_file_position(f)` | 秒数，NULL 时返回 `-1` | 当前已解码到的音频位置 |

这两个值适合驱动进度条或时间指针。它们反映的是**已推入音频**的识别进度；在全部音频喂完并 `finish` 之前，进度不会假装到 100%。

## 上下文词偏置

与流式会话一致，文件模式也支持三栏上下文词偏置：

```c
tinyasr_file_set_context(
    f,
    "门诊病例讨论",
    "患者主诉与用药记录，关注阿莫西林与布洛芬",
    "心内科随访",
    1.3f);
```

传入 `score <= 0` 使用默认值 1.3；三项都传 NULL 或空字符串即清除偏置。设置应在开始推入音频前完成。

## 内存与性能

文件模式的内存上界来自滑动窗口：无论录音是 2 分钟还是 2 小时，音频常驻内存都保持在约 2–3 MiB，模型本身仍占约 120 MiB。时间轴上的片段会在停顿处切分，因此每个 `next` 返回的通常是一句或一小段话。

如果想进一步提速：

- 在加载模型后调用 `tinyasr_set_threads(m, N)`（推荐取设备性能核数量）；
- 或在移动端把调用线程绑定到大核，让内置线程继承其 CPU 亲和性；
- 或用 `tinyasr_set_parallel_for` 接入宿主已有线程池。

线程数只改变速度，不改变输出——任何线程数下结果逐位一致。详见[构建与调优](/docs/build)。

## 与流式会话如何选择

| 需求 | 推荐接口 |
| --- | --- |
| 麦克风实时字幕、边录边出字 | `tinyasr_session_*` |
| 录音笔、播客、会议记录、上传文件 | `tinyasr_file_*` |
| 既要实时又要高准确率 | 实时用会话，最终稿用文件模式再转一遍 |
| 不知道音频是什么语言 | 先 `tinylid_detect`，再创建会话或文件 |

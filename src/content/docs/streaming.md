## 适用场景

流式会话用于麦克风、实时字幕、语音输入与任何边录边转写的场景。它在说话过程中持续输出开放句，在停顿或句末对整句做全上下文重解码，并由 end-of-turn 头判断说话人是否真的说完。

一个会话绑定一个语言代码，识别期间不能切换；需要换语言时，结束当前会话并新建一个。

## 创建会话

```c
tinyasr_session *tinyasr_session_new(
    const tinyasr_models *m,
    const char *lang,              // 模型支持的单个语言代码，例如 "zh-Hans"
    double (*clock)(void),         // 单调时钟，单位秒；可传 NULL
    uint32_t beam,                 // 第二遍 beam 宽度；0 使用默认值 4，1 为贪心
    int low_cpu,                   // 低功耗模式开关
    char *err, size_t err_len);    // 失败时写入原因
```

参数要点：

- `lang` 必须且只能是一个语言代码（大小写不敏感）；NULL、空字符串、逗号分隔的列表或模型不支持的语言都会返回 NULL。
- `clock` 是可选的单调时钟回调。传入 NULL 时由库内部处理时间；需要自定义时间源时，返回单调递增的秒数。
- `beam` 控制停顿处全上下文重解码的宽度。默认值 4 准确率更高；设为 1 为贪心解码，速度最快。设置了上下文词偏置时也可以使用 `beam = 2`（贪心解码无法利用上下文）。流式阶段的文字始终是贪心输出。
- `low_cpu` 用于低功耗场景，1 表示启用。
- 模型可以同时服务多个会话；单个会话对象本身不是线程安全的，不要跨线程并发调用同一个对象。

## 推入音频与结束

```c
const char *events = tinyasr_session_push(s, pcm, n);
const char *final_events = tinyasr_session_finish(s);
```

- 音频格式固定为 16 kHz、单声道、float32、取值范围 `[-1, 1]`。
- `tinyasr_session_push` 每次接收一段 PCM 样本，返回 UTF-8 JSON 数组（事件列表，没有事件时为空数组 `[]`），字符串归会话所有，在下一次调用该会话前有效。
- 录音结束时调用 `tinyasr_session_finish`，它会提交剩余开放句、输出最后的 `eou`；若加载了 `tinypar`，还会返回一个 `replace` 事件。
- 结束后调用 `tinyasr_session_free` 释放会话。

```c
// 边录边转写
const char *events = tinyasr_session_push(s, chunk, chunk_samples);
render_events(events);  // 解析 JSON 数组并更新界面（可能为空数组）

// 录音结束
const char *tail = tinyasr_session_finish(s);
render_events(tail);
tinyasr_session_free(s);
```

## 事件流

每次调用返回一个 JSON 数组，数组元素可能是以下四类事件：

| 事件 | 含义 | 典型字段 |
| --- | --- | --- |
| `partial` | 尚未定型的开放句，每次替换上一份 partial | `open`（已稳定前缀）、`tail`（仍在变化的尾部） |
| `commit` | 已提交的最终词语，只追加不修改 | `words`：`text`、`start`、`end` |
| `replace` | 加载 `tinypar` 时在结束阶段出现，用完整段落替换所有已提交词 | `words`，可能含 `join` 标记与换行 |
| `eou` | 停顿处的 end-of-turn 判断 | `at`（秒）、`p`（概率，大于 0.5 表示一句话说完） |

一次 `push` 可能返回多个事件，例如同时提交上一句并开启新的开放句。界面应保存已提交词列表，并在收到新的 `partial` 时整体替换开放句，而不是把 `partial` 追加到最终文本中。

## 停顿重写与 end-of-turn

说话人停顿时，会话会做两件事：

1. 用全上下文窗口重新解码刚完成的句子，输出更准确的 `commit`；
2. 读取 end-of-turn 头，给出 `eou` 的 `at` 与 `p`。`p > 0.5` 说明这句话真的结束了；若结束时仍有开放句且 `p <= 0.5`，最后一个词会以 `...` 结尾，表示话被打断。

开放句在 `partial` 事件中实时刷新，因此用户几乎在开口的同时就能看到文字，而不必等整句结束。

## 上下文词偏置

通过 `tinyasr_session_set_context` 可以为会话提供一段上下文文本：

```c
tinyasr_session_set_context(
    s,
    "声学档案 · 第 12 期",                 // title：优先级最高
    "聊设备端语音识别与 Zipformer 架构",     // description
    "本期嘉宾来自 TinyASR 团队",            // caption
    1.3f);                                 // score <= 0 时使用默认值 1.3
```

标题、描述与说明会被转换成词偏置，让常见的一段式词自动过滤掉，专有名词获得更高的解码概率。传入三个 NULL 或空字符串即可清除偏置。适合播客名、产品名、人名与领域术语；无需重新训练模型。

## 资源释放与错误处理

- 所有接口都允许对象指针为 NULL，并安全地返回 NULL 或空操作。
- 会话创建失败时读取 `err`；常见原因包括语言代码不合法、模型为空或线程/并行池配置错误。
- `tinyasr_session_free` 之后不要再使用返回的事件字符串。
- 释放模型（`tinyasr_free`）前先释放其所有会话与文件对象。

## 低功耗与实时性

在手机上，实时性通常不是瓶颈：Samsung Galaxy Z Fold7 上全上下文第二遍模式可达约 48× 实时。若希望进一步降低功耗，可以使用 `low_cpu = 1`，或把 `beam` 设为 1 换取更低延迟；如果想要更高准确率，保持默认的 `beam = 4`。

浏览器演示现在使用默认的 `beam = 4`（`BEAM = 0`），原生端同样推荐默认的 `beam = 4`；只在极端资源受限时才考虑 `beam = 1`。

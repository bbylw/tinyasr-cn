## 把 tinyasr 接入你的应用

[tinyasr](https://github.com/dkaraush/tinyasr) 是一个带 C 接口的 Rust 库，以静态库形式构建。模型不在库里：应用需要自己下载所需的那几份。

全文按应用接入的五个步骤展开：构建库、取得模型、展示语言列表、选择要识别的语言、开始识别。

## 1. 构建 tinyasr 库

从 GitHub 取得源码：**https://github.com/dkaraush/tinyasr**。项目用 Rust 编写，需要先安装 [Rust](https://rustup.rs)，然后构建：

```bash
git clone https://github.com/dkaraush/tinyasr.git
cd tinyasr
cargo build --release --features c-api --target aarch64-linux-android
```

按应用要发布的每个平台选择对应的 Rust 目标（`aarch64-apple-ios`、`armv7-linux-androideabi` 等；用 `rustup target add` 添加）。链接 `target/<target>/release/libtinyasr.a`，并引入 [`tinyasr.h`](https://github.com/dkaraush/tinyasr/blob/main/include/tinyasr.h) 与 [`tinylid.h`](https://github.com/dkaraush/tinyasr/blob/main/include/tinylid.h)。Android 上通过一层很小的 JNI 桥接调用；浏览器端见 [`web/`](https://github.com/dkaraush/tinyasr/tree/main/web)。

## 2. 取得模型

全部可下载文件的清单位于：

**https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models.json**

```json
{ "languages": ["hi", "hi-Deva", "mr", "mr-Deva", "ur"], "model": "https://…/hi-mr-ur.tzf.gz", "version": 10 }
```

需要以下四类文件：

| 文件 | 用途 |
| --- | --- |
| 一个语音模型（约 30–38 MiB） | 它列出的语言 |
| `silero-vad`（约 2 MiB） | 始终需要：找出语音段 |
| `tinylid`（约 4 MiB） | 自动检测语种 |
| `tinypar`（约 0.7 MiB） | 把长文本切成段落（可选） |

- `languages`：这份文件面向的语言代码，默认变体排在最前。`tinylid`、`tinypar` 与 `silero-vad` 不是语言，而是配套模型。
- `model`：gzip 压缩文件的直链，加载前需要先解压。
- `version`：**允许使用这份文件的最低 `tinyasr_version()`。**

### 版本规则

> 对**每个基础语言**（第一个 `-` 或 `_` 之前的部分，忽略大小写），选择 `version` **不高于 `tinyasr_version()`** 的条目中版本最高的一个。如果同一版本有两个条目覆盖同一个基础语言，选择列出该基础语言**更多变体**的那一个，并忽略其它模型里的裸基础代码（例如 `uz-Latn, uz-Latin-Russian, uz-Cyrl` 胜过裸 `uz`，`en-US, en-CA, en-GB, en-AU` 胜过裸 `en`）。更高版本的条目完全忽略：不展示，也不下载或加载。

要按基础语言解析，而不是按文件解析，因为新版本可能把某种语言从语言包中拆出来，或把裸代码扩展为地区 / 文字变体：

```python
HELPERS = {"tinylid", "tinypar", "silero-vad"}

def base_key(code):
    c = code.replace("_", "-").lower()
    return c if c in HELPERS else c.split("-", 1)[0]

def resolve(entries, lib_version):        # lib_version = tinyasr_version()
    win = {}                              # 基础语言 -> (版本, 变体数, 代码列表, 条目)
    for e in entries:
        if e["version"] > lib_version:
            continue
        by_base = {}
        for code in e["languages"]:
            by_base.setdefault(base_key(code), []).append(code)
        for b, codes in by_base.items():
            rank = (e["version"], len(codes))
            if b not in win or rank > (win[b][0], win[b][1]):
                win[b] = (e["version"], len(codes), codes, e)   # 并列时先出现的条目优先
    return {code: e for _, _, codes, e in win.values() for code in codes}
```

示例：`en, ru, uk` 位于版本 10，随后新增了专用的 `en-US, en-CA, en-GB, en-AU` 模型，版本为 11。

| 应用的库版本 | `ru`、`uk` | 英语 |
| --- | --- | --- |
| 10 | v10 `en-ru-uk` | `en` 使用 v10 `en-ru-uk` |
| 11 | v10 `en-ru-uk` | `en-US, en-CA, en-GB, en-AU` 使用 v11 `en`（忽略 v10 中的裸 `en`） |

配套模型遵循同一规则（按名称精确匹配）。比较代码时忽略大小写，并把 `_` 视为 `-`（库对 `sr-Latn` 报告的是 `sr_latn`）。

### 下载与更新

- 缓存整份 `models.json`，每次启动都运行 `resolve()`，这样更新库之后无需重新拉取即可生效。约每天重新拉取一次，应用更新后再拉取一次。
- 每个解压后的文件都保存对应的 `model`（链接）与 `version`。如果 `resolve()` 给出不同的链接，说明有更新：旧文件继续使用，直到新文件就绪后再切换。仅在连接 Wi-Fi 时后台更新。
- 加载前确认保存的 `version` ≤ `tinyasr_version()`，以防应用被降级。
- 先解压到临时文件，再重命名。如果 `tinyasr_load` 返回错误，删除该文件并重新下载。
- 当没有任何语言代码解析到某个文件时，删除这个文件。

## 3. 展示语言列表

只从 `resolve()` 的结果构建语言列表，不要直接从原始文件构建：

1. **每种基础语言一行**：基础语言是第一个 `-` 或 `_` 之前的部分，例如 `uz-Latn`、`uz-Cyrl` 合并为一行“乌兹别克语”。跳过配套模型。
2. **顺序**：用户自己的语言优先（账号国家、应用、系统、键盘），其余按文件顺序。
3. **名称**：用系统在应用语言下的本地化名称，例如 `Locale.getDisplayLanguage`。
4. **变体**：如果一种基础语言有多个代码，在名称中显示当前变体，例如“乌兹别克语（拉丁）”，并提供切换到其他变体的菜单。按基础语言保存选择，默认使用第一个代码。
5. **变体标签**：有自有翻译就用自有翻译；否则用系统对文字（`Cyrl`）或地区（`EG`）的名称；再不然直接使用后缀（`Sorani`、`Gulf`、`Bokmål`）。`uz-Latin-Russian` 需要自有标签：“拉丁、俄语混写”。
6. **国旗**（可选）：优先用变体对应的地区（`ar-EG` 对应用埃及国旗），否则用该语言的主要国家。
7. **下载状态与体积属于文件，不属于语言行**：下载 `ru` 会同时带来 `en` 与 `uk`。

如果 `resolve()` 里没有任何语音模型，隐藏语音功能。

## 4. 选择要识别的语言

tinyasr 每次识别**只接受一个语言代码**。如果用户已经选过语言，就传保存的变体（例如 `uz-Cyrl`），并加载 `best[code]`。否则按下面的方法用 tinylid 自动检测。

### 限制候选范围

不要在全部语言里做检测：候选越少，误判越少。按可能性从高到低收集用户可能说的语言，并去重：

1. 已启用键盘的语言，当前键盘排在最前
2. 应用语言
3. 系统语言
4. 账号所在国家的主要语言
5. 用户手动下载的语言

只保留 `resolve()` 里存在的条目。不要因为两种语言共用同一个文件就把相邻语言也加进来：只用英语和俄语键盘的用户不该因此得到乌克兰语（`en-ru-uk`）。如果最后只剩一个候选，跳过检测。

这份列表针对用户自己的语音。面对别人的语音（语音消息、通话录音）时，键盘说明不了太多：知道聊天语言就用聊天语言，否则用全部已下载的语言。

### 检测

调用 `tinylid_detect` 时，每种基础语言只传一个代码作为 `candidates`（保存的变体或默认变体）。它返回其中一个代码，对应的 `best[code]` 就是要加载的文件。库尔德语传基础代码 `ku`：tinylid 能听出区别，并返回 `ku-Sorani` 或 `ku-Kurmanji`。它听不出文字系统和拼写，这些只能来自用户的选择。

### 不要相信开头几秒

只用开头几秒做检测**并不准确**，而且 tinylid 即使不确定也总会给出一个候选。因此：

- **保存上一次听写的语言**，并把它作为初始回退项。第一次使用时，用第一个候选。
- 只在 tinylid 足够确定时才切换。它听到的语音越少，要求的置信度越高。网页演示使用以下阈值：

  | 已听到的语音 | 1 秒 | 2 秒 | 5 秒及以上 |
  | --- | --- | --- | --- |
  | 最低概率 | 0.85 | 0.75 | 0.6 |

- 在累计 1、2、5、10 与 20 秒语音时再次检测：后面的判断更可靠，可能纠正前面的结果。切换语言后，用新语言把已录音频从头重新识别一遍。
- 录音结束时如果仍不确定，只在置信度不低于 0.4 时采用它的最佳猜测（网页演示同样如此）。低于 0.4 或没有语音时，保留回退语言。
- 只有 tinylid 足够确定或用户手动选过时，才把最终语言保存为下一次的回退项；否则一次误判会一直带到下一次听写。
- 界面上展示当前使用的语言，并允许用户一键更改。

## 5. 开始识别

音频始终是**单声道、16 kHz、取值范围在 [-1, 1] 的 float**。先完成转换。这些调用会阻塞，因此要放到后台线程执行。

### 加载模型

```c
char err[512];
tinyasr_models *m = tinyasr_load_file("en-ru-uk.tzf", "silero_vad.onnx", err, sizeof err);  // 解压后的文件
if (!m) { fprintf(stderr, "%s\n", err); return 1; }
tinyasr_set_para_file(m, "tinypar.tpar", err, sizeof err);  // 可选
tinyasr_set_threads(m, 4);                                  // 快速 CPU 核心的数量
```

多次识别之间保持模型常驻，它会占用约 120 MiB 内存。不再需要时调用 `tinyasr_free` 释放。`tinyasr.h` 说明了如何在 Android 与 Apple 设备上统计快速核心数量。

### 实时听写

```c
tinyasr_session *s = tinyasr_session_new(m, "en", NULL, 0, 0, err, sizeof err);  // 返回 NULL 时查看 err
while (recording) {
    size_t n = read_microphone(pcm);                        // 你的代码
    handle_events(tinyasr_session_push(s, pcm, n));
}
handle_events(tinyasr_session_finish(s));
tinyasr_session_free(s);
```

`push` 与 `finish` 返回 JSON 事件数组，在下一次调用该对象前有效：

| 事件 | 处理方式 |
| --- | --- |
| `commit` | 追加 `words`：它们已经是最终结果 |
| `partial` | 在最终词之后显示 `open` + `tail`，替换上一次的 partial |
| `replace` | 用 `words` 替换全文（启用 `tinypar` 时在结尾出现） |
| `eou` | `p` 大于 0.5 表示句子结束；否则说话人很可能还会继续 |

每个词的结构为 `{"text", "start", "end"}`，时间单位为秒。词与词之间加空格，除非某个词带有 `"join": true`。

要切换语言，新建一个会话，并把目前已经录下的音频重新推入。

### 录音与语音消息

```c
tinyasr_file *f = tinyasr_file_new(m, "en", 0, err, sizeof err);  // 返回 NULL 时查看 err
const char *words;
size_t n;
while ((n = read_audio(pcm)) > 0) {                         // 你的代码：任意分块大小
    tinyasr_file_push(f, pcm, n);
    while ((words = tinyasr_file_next(f))) handle_words(words);
}
tinyasr_file_finish(f);
while ((words = tinyasr_file_next(f))) handle_words(words);
tinyasr_file_free(f);
```

这种方式比实时文本更准确。`tinyasr_file_progress` 返回 0 到 1 的处理进度。

### 检测语种

```c
TinylidModel *lid = tinylid_load(lid_bytes, lid_len);       // 解压后的 tinylid.bin
tinylid_set_vad(lid, vad_bytes, vad_len);                   // 推荐：只听取语音段
char lang[32];
float p;
if (tinylid_detect(lid, pcm, n, "en,ru,uz-Cyrl", lang, sizeof lang, &p) != 1)
    strcpy(lang, fallback);                                 // 没有检测到语音
```

### 专名与生僻词

聊天标题与说明文字有助于识别专名。在推入音频之前，用 `tinyasr_session_set_context` 或 `tinyasr_file_set_context` 设置它们。

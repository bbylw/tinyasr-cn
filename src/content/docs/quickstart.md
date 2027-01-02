## 准备模型文件

模型不在库里，应用从 HuggingFace 的模型清单按需下载：

**https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models.json**

清单每条记录包含 `languages`、`model` 与 `version`：

```json
{ "languages": ["hi", "hi-Deva", "mr", "mr-Deva", "ur"], "model": "https://…/hi-mr-ur.tzf.gz", "version": 10 }
```

- `model` 是 gzip 压缩文件的直链，加载前需要先解压。
- `version` 是使用该文件所需的最低 `tinyasr_version()`。对每个基础语言（第一个 `-` 或 `_` 之前的部分，忽略大小写），取 `version` 不高于当前库版本的最高条目；同一版本出现多个条目时，优先列出该语言更多变体的那一个，并忽略其它模型里的裸基础代码。更高版本完全忽略；新版清单可能拆分或重组语言包，因此要按基础语言解析，而不是按文件解析。
- 清单共 41 条：38 个语音模型（约 30–38 MiB，其中英语专用模型 `en.tzf` 为 33.7 MiB、版本 11），以及 `silero-vad`（约 2 MiB，始终需要）、`tinylid`（约 4 MiB，语种识别）与 `tinypar`（约 0.7 MiB，长文本分段，可选）三个配套模型。
- 模型文件由 HuggingFace 分发；官方计划今后从代码树移除 `models/` 目录，避免克隆时拉取上 GB 的文件。

缓存整份清单，每次启动都重新解析，这样升级库后无需重新拉取即可生效；约每天或应用更新后再拉取一次。完整的下载、缓存、解压与版本回退流程见[应用接入指南](/docs/integration)。

以中文为例，下载后解压：

```sh
gunzip -c zh.tzf.gz > zh.tzf
gunzip -c silero_vad.onnx.gz > silero_vad.onnx
gunzip -c tinypar.tpar.gz > tinypar.tpar       # 可选：长文本自动分段
gunzip -c tinylid.bin.gz > tinylid.bin        # 可选：语种识别
```

`zh.tzf` 覆盖 `zh-Hans` 与 `zh-Hant`；其他模型包见[模型与格式](/docs/models)。`tinypar` 与 `tinylid` 都是可选件：不加载时依然可以完成转写与标点输出，只是没有自动分段或语种识别。`silero_vad.onnx` 则始终需要，与语音模型一起传入 `tinyasr_load_file`。

## 构建静态库

确认已安装 Rust 工具链后，在项目根目录执行：

```sh
cargo build --release --features c-api
```

构建产物位于 `target/release/libtinyasr.a`，配套头文件是 `include/tinyasr.h` 与 `include/tinylid.h`。`c-api` 特性负责导出 C ABI；只使用 Rust API 时无需开启。

如果不启用标准库（例如面向嵌入式目标），可以关闭默认的 `std` 特性：

```sh
cargo build --release --no-default-features
```

## 第一段转写：C 版本

下面的程序加载中文模型与 VAD，创建一个流式会话，推入一段 16 kHz 单声道 float32 音频，然后打印返回的事件 JSON：

```c
#include <stdio.h>
#include "tinyasr.h"

int main(void) {
    char err[256];

    tinyasr_models *m = tinyasr_load_file(
        "zh.tzf", "silero_vad.onnx", err, sizeof err);
    if (m == NULL) {
        fprintf(stderr, "load failed: %s\n", err);
        return 1;
    }

    // 可选：开启长文本分段
    tinyasr_set_para_file(m, "tinypar.tpar", err, sizeof err);

    // 一次识别只接受一个语言代码
    tinyasr_session *s = tinyasr_session_new(
        m, "zh-Hans", NULL, 4, 0, err, sizeof err);
    if (s == NULL) {
        fprintf(stderr, "session failed: %s\n", err);
        return 1;
    }

    // 16 kHz · 单声道 · float32 · 取值范围 [-1, 1]
    const char *events = tinyasr_session_push(s, pcm, pcm_len);
    puts(events);  // JSON 数组

    events = tinyasr_session_finish(s);
    puts(events);

    tinyasr_session_free(s);
    tinyasr_free(m);
    return 0;
}
```

`tinyasr_session_push` 与 `tinyasr_session_finish` 返回的是 UTF-8 JSON 数组，所有权属于会话对象，在下一次调用该对象前有效。事件类型与字段含义见[文本与时间戳](/docs/text)。

## 第一段转写：Rust 版本

Rust API 把模型加载、语种识别与两种转写方式封装为类型。以下示例先用 `tinylid` 选出模型支持的语言，再创建一个 `Session`：

```rust
use tinyasr::{Event, Files, Models, Session};

let read = |path: &str| std::fs::read(path).expect("read model file");
let (asr, vad) = (read("zh.tzf"), read("silero_vad.onnx"));

let models = Models::load(Files { asr: &asr, vad: &vad }).unwrap();

let tinylid_bytes = read("tinylid.bin");
let mut lid = tinyasr::lid::Model::from_bytes(&tinylid_bytes).unwrap();
lid.set_vad(&vad).unwrap();

let lang = lid
    .detect(&pcm, &models.langs())
    .map_or("zh-Hans".to_string(), |(code, _p)| code);

let mut session = Session::new(&models, &lang, Default::default()).unwrap();

for event in session.push(&pcm).into_iter().chain(session.finish()) {
    if let Event::Commit(words) = event {
        for word in words {
            println!("{:>5.2} – {:>5.2}  {}", word.start, word.end, word.text);
        }
    }
}
```

`models.langs()` 返回模型文件声明支持的语言代码。`lid.detect` 的第二个返回值是候选语言中的概率；没有检出语音时返回 `None`，示例里回退到 `zh-Hans`。

## 常见问题

**`tinyasr_load_file` 返回 NULL 怎么办？** 读取 `err` 缓冲区。文件损坏、模型版本与库不匹配、缺少 end-of-turn 头都会在这里给出原因；库不会崩溃。

**可以直接喂 MP3 或 WAV 文件吗？** 不可以。库只接受 16 kHz、单声道、float32、取值在 `[-1, 1]` 的 PCM。请在宿主侧完成解码、声道混合与重采样。

**如何提升速度？** 参见[构建与调优](/docs/build)。文件模式与流式模式都可以通过设置线程数或接入自定义并行池获得加速，结果保持逐位一致。

**下一步读什么？** 需要实时输入，读[流式会话](/docs/streaming)；需要处理已有录音，读[整段转写](/docs/files)；需要知道语言代码怎么选，读[语言与文字](/docs/languages)。

## 一份静态库，两个头文件

tinyasr 的 C 接口分为两个头文件，编译进同一个静态库 `libtinyasr.a`：

- `include/tinyasr.h`：模型加载、流式会话、整段文件转写；
- `include/tinylid.h`：语种识别。

使用前先构建带 `c-api` 特性的静态库：

```sh
cargo build --release --features c-api
```

然后在工程里引入头文件路径 `include/`，链接 `target/release/libtinyasr.a`。不需要链接任何第三方库；在 Apple 平台如需使用系统数学库，按常规加上 `-lm` 即可。

## 函数地图

### 模型与版本

| 函数 | 说明 |
| --- | --- |
| `tinyasr_version()` | 返回库与模型文件的版本号，当前为 11 |
| `tinyasr_load(asr, asr_len, vad, vad_len, err, err_len)` | 从内存字节加载识别模型与 VAD（字节会被复制） |
| `tinyasr_load_file(asr_path, vad_path, err, err_len)` | 从磁盘读取模型，逐个张量流式加载，不会同时持有文件缓冲与打包模型 |
| `tinyasr_set_para(m, para, para_len, err, err_len)` | 在模型加载后且没有存活会话或文件时加载 `tinypar` 段落模型，成功返回 1，失败返回 0（有存活会话或文件时也返回 0）；传 NULL 关闭分段 |
| `tinyasr_set_para_file(m, para_path, err, err_len)` | 从磁盘加载 `tinypar` |
| `tinyasr_free(m)` | 释放调用方句柄与库内线程；仍存活的会话或文件会保持底层权重直到释放，但 `tinyasr_lang()` 返回的指针仅在 free 前有效 |
| `tinyasr_chunk_ms(m)` | 模型建议的流式音频块大小（毫秒），NULL 返回 0 |
| `tinyasr_lang_count(m)` / `tinyasr_lang(m, i)` | 模型声明的语言代码列表 |
| `tinyasr_set_threads(m, n)` | 启用库内置的并行线程数 |
| `tinyasr_set_parallel_for(m, fn, user, n)` | 使用宿主提供的并行池 |

### 流式会话

| 函数 | 说明 |
| --- | --- |
| `tinyasr_session_new(m, lang, clock, beam, low_cpu, err, err_len)` | 创建会话；`lang` 必须且只能是单个语言代码；`beam` 默认 4，1 为贪心，设置上下文时也可用 2 |
| `tinyasr_session_push(s, pcm, n)` | 推入 16 kHz 单声道 float32 PCM，返回事件 JSON 数组 |
| `tinyasr_session_finish(s)` | 结束音频，返回最后的事件 JSON 数组 |
| `tinyasr_session_lang(s)` | 返回会话实际使用的语言代码 |
| `tinyasr_session_set_context(s, title, desc, caption, score)` | 设置上下文词偏置 |
| `tinyasr_session_free(s)` | 释放会话 |

### 整段文件

| 函数 | 说明 |
| --- | --- |
| `tinyasr_file_new(m, lang, beam, err, err_len)` | 创建文件转写对象；`beam` 规则与会话相同 |
| `tinyasr_file_set_context(f, title, desc, caption, score)` | 设置上下文词偏置 |
| `tinyasr_file_push(f, pcm, n)` | 推入音频块 |
| `tinyasr_file_finish(f)` | 标记音频结束 |
| `tinyasr_file_next(f)` | 取下一个片段（词语 JSON 数组），没有可交付内容时返回 NULL |
| `tinyasr_file_lang(f)` | 返回对象使用的语言代码 |
| `tinyasr_file_progress(f)` / `tinyasr_file_position(f)` | 已推入音频的识别比例 `0..1`；已解码秒数 |
| `tinyasr_file_free(f)` | 释放文件对象 |

### 语种识别

`include/tinylid.h` 对应 `tinylid_*` 函数族：`tinylid_load`、`tinylid_free`、`tinylid_num_languages`、`tinylid_language`、`tinylid_predict`、`tinylid_predict_parallel`、`tinylid_detect`、`tinylid_restrict`、`tinylid_set_vad`、`tinylid_speech`、`tinylid_log_mel`、`tinylid_set_threads`、`tinylid_set_parallel_for`。完整参数与返回值见[语种识别](/docs/lid)。

## 音频与字符串约定

- **音频**：16 kHz、单声道、float32，取值 `[-1, 1]`。库不做解码、重采样或降混，MP3、WAV 等容器格式需要在宿主侧处理。
- **语言**：大小写不敏感；一次识别只接受一个语言代码；NULL、空字符串或逗号列表都会让创建函数失败并在 `err` 中说明原因。
- **返回的字符串**：UTF-8 编码，由对应对象持有，在下一次调用该对象前有效。需要长期保存时请自行复制。
- **`err` 缓冲区**：加载或创建失败时写入 NUL 结尾的原因（超出长度截断）；`err` 本身可以传 NULL。

## NULL 安全与错误处理

所有接口都接受对象指针为 NULL，并按统一规则安全返回：

| 返回类型 | NULL 对象时的返回值 |
| --- | --- |
| 指针 | NULL |
| `tinyasr_chunk_ms` | 0 |
| `tinyasr_file_progress` / `tinyasr_file_position` | -1 |
| `tinylid_detect` / `tinylid_predict` / `tinylid_restrict` / `tinylid_speech` / `tinylid_log_mel` | -1 |
| 返回 1/0 的加载函数 | 0 |

这让失败的加载不需要单独分支：`tinyasr_load` 返回 NULL 后，后续调用自动变成空操作，直到你处理完 `err`。模型文件在加载时校验完整性与版本，损坏或版本不符只会返回 NULL 并给出原因，不会崩溃。

## 内存所有权

- `tinyasr_load` 与 `tinylid_load` 会复制传入的字节，调用返回后可以释放原始缓冲区。
- `tinyasr_load_file` 与 `tinyasr_set_para_file` 直接读磁盘，不会把压缩前的原始文件缓冲与打包模型同时留在内存里；`tinyasr_set_para` 需要在没有存活会话或文件时调用。
- 模型对象可以被多个会话与文件对象共享；建议先释放所有会话与文件，再调用 `tinyasr_free`。如果仍有存活的会话或文件，底层权重会保持到它们释放为止，但 `tinyasr_lang()` 返回的指针只在 `tinyasr_free` 之前有效。
- 单个会话、文件对象不是线程安全的，不要跨线程同时调用同一个对象。不同线程可以各自持有会话，共用同一份模型。

## 多线程与并行池

默认每次调用都在调用线程上执行。库的矩阵乘、注意力头、层内行块等较大步骤可以拆分到多个线程，而且**任意线程数下结果逐位一致**。

### 库内置线程

```c
tinyasr_set_threads(m, 4);
```

- `n` 表示总线程数，包含调用线程，因此库额外启动 `n - 1` 个线程；`0` 或 `1` 表示不启用；
- 线程在第一次并行步骤时由调用线程启动，并继承它的 CPU 亲和性；
- 内置线程同一时刻只执行一个并行步骤；另一个线程的会话此时会在自己的线程上完整执行（结果正确，只是不再拆分）；
- `tinyasr_free` 会结束这些线程；
- 应该在加载模型后、创建任何会话或文件对象之前设置。

实测：Snapdragon 8 Elite 的 2 个 prime 核心上约 1.5×；Apple M5 Pro 4 线程在文件模式下约 2×，流式模式约 1.7×。

### 线程数量怎么选

并行步骤要等待最慢的任务完成，所以**只使用最快的核心簇**往往比同时用小核更快。手机上的典型做法是只取大核数量，桌面端取性能核数量；不要超过物理性能核数量。

### Android：绑定大核

内置线程继承调用线程的 CPU 亲和性，因此先在将来调用 tinyasr 的线程上绑定大核，再设置线程数：

```c
#define _GNU_SOURCE
#include <sched.h>
#include <stdio.h>

static int pin_to_big_cores(void) {
    int cap[CPU_SETSIZE], n = 0, max = 0, big = 0;
    for (; n < CPU_SETSIZE; n++) {
        char path[64];
        snprintf(path, sizeof path, "/sys/devices/system/cpu/cpu%d/cpu_capacity", n);
        FILE *f = fopen(path, "r");
        if (f == NULL) break;
        if (fscanf(f, "%d", &cap[n]) != 1) cap[n] = 0;
        fclose(f);
        if (cap[n] > max) max = cap[n];
    }
    cpu_set_t set;
    CPU_ZERO(&set);
    for (int i = 0; i < n; i++)
        if (max > 0 && cap[i] * 10 >= max * 9) { CPU_SET(i, &set); big++; }
    if (big > 0) sched_setaffinity(0, sizeof set, &set);
    return big;
}

int big = pin_to_big_cores();
tinyasr_set_threads(m, big > 0 ? big : 1);
```

### Apple：GCD 并行池

在 iOS / macOS 上，把调用放在高 QoS 的线程或队列上，然后二选一：用 `sysctlbyname("hw.perflevel0.physicalcpu")` 取性能核数传给 `tinyasr_set_threads`，或直接接入 GCD：

```c
#include <dispatch/dispatch.h>

static void gcd_parallel_for(void *user, size_t n, tinyasr_task task, void *ctx) {
    dispatch_apply_f(n, DISPATCH_APPLY_AUTO, ctx, task);
}

tinyasr_set_parallel_for(m, gcd_parallel_for, NULL, P);
```

`dispatch_apply_f` 的任务签名与 `tinyasr_task` 完全一致。

### 自定义并行池

```c
typedef void (*tinyasr_task)(void *ctx, size_t i);
typedef void (*tinyasr_parallel_for)(void *user, size_t count, tinyasr_task task, void *ctx);
```

`parallel_for` 必须在返回前对 `[0, count)` 的每个索引调用一次 `task(ctx, i)`，可以来自任意线程、任意顺序、甚至同时执行；它本身可能被多个线程同时调用；`task` 内部不得回调 tinyasr。`n` 表示同时运行的任务数，过小的步骤仍留在调用线程执行。传入 NULL 恢复单线程。

## 构建与集成提示

- 使用 `c-api` 特性导出符号；只写 Rust 代码时不需要。
- 未启用 `std` 的构建（`--no-default-features`）仍提供 C 接口，但线程设置函数为空操作，始终单线程。
- `libtinyasr.a` 同时包含识别与 `tinylid`，只需链接一次。
- 头文件可直接用于 C 与 C++（内部包含 `extern "C"` 保护）。

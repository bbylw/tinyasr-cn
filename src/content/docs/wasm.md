## 四个 WebAssembly 构建

浏览器演示把 tinyasr 编译为 `wasm32-unknown-unknown`，每个文件约 1.1 MB（约 1.08–1.15 MB），同时包含识别与 `tinylid`。构建脚本位于 `web/build.sh`，产出两对文件：

| 文件 | 目标特性 | 线程模型 | 适用环境 |
| --- | --- | --- | --- |
| `tinyasr.wasm` | `simd128` | 单线程 | 所有支持 SIMD128 的浏览器 | 
| `tinyasr-relaxed.wasm` | `simd128` + `relaxed-simd` | 单线程 | 支持 Relaxed SIMD 的浏览器，结果相同、速度更快 |
| `tinyasr-mt.wasm` | `simd128` + `atomics` + `bulk-memory` + `mutable-globals` | 多线程，导入共享内存 | 跨源隔离（`crossOriginIsolated`）页面 |
| `tinyasr-mt-relaxed.wasm` | 同上 + `relaxed-simd` | 多线程，导入共享内存 | 同上，优先使用 |

页面加载时会用 `WebAssembly.validate` 探测浏览器是否支持 Relaxed SIMD：支持则取 `-relaxed` 版本，否则回退到普通版本；两者结果一致，只是 Relaxed SIMD 的 int8 点积更快。

多线程构建使用 nightly 工具链与 `-Z build-std=std,panic_abort`，并导出 `__wasm_init_tls`、`__tls_size`、`__tls_align`、`__stack_pointer`，每个 Worker 自行设置栈指针与 TLS。初始内存 64 MiB，上限 1 GiB，由宿主页面创建并作为共享内存导入。

## 构建命令

在项目根目录执行 `web/build.sh` 即可得到上述四个文件。核心命令如下：

```sh
RUSTFLAGS="-C target-feature=+simd128" \
  cargo build --release --target wasm32-unknown-unknown

RUSTFLAGS="-C target-feature=+simd128,+relaxed-simd" \
  cargo build --release --target wasm32-unknown-unknown --target-dir target/relaxed
```

多线程版本在此基础上增加：

```text
-C target-feature=+simd128,+atomics,+bulk-memory,+mutable-globals
-C link-arg=--shared-memory -C link-arg=--import-memory
-C link-arg=--initial-memory=67108864 -C link-arg=--max-memory=1073741824
-C link-arg=--export=__wasm_init_tls -C link-arg=--export=__tls_size
-C link-arg=--export=__tls_align -C link-arg=--export=__stack_pointer
```

并使用 `cargo +nightly build -Z build-std=std,panic_abort`。脚本设置了 `CARGO_PROFILE_RELEASE_TRIM_PATHS=all`，避免把本机路径写进发布文件。

## Worker 中的初始化流程

浏览器演示在 Web Worker 中运行识别，主线程保持界面流畅。初始化步骤：

1. 并行获取 `tinyasr.wasm`、`silero_vad.onnx.gz`、`tinypar.tpar.gz`，多线程时再获取 `tinyasr-mt.wasm`；
2. 用 `DecompressionStream("gzip")` 在浏览器内解压 VAD 与模型包；
3. 在 Worker 中实例化模块，并调用 `tinyasr_load` 传入识别模型与 VAD 字节；
4. 若提供 `tinypar`，调用 `tinyasr_set_para` 启用长文本分段；
5. 多线程时创建共享内存，实例化 `-mt` 模块，按需启用库内并行。

关键的 JS 胶水接口：

```js
// 分配模型、VAD 等字节缓冲区（16 字节对齐）
const ptr = exports.tinyasr_alloc(len);
new Uint8Array(memory.buffer, ptr, len).set(bytes);

const models = exports.tinyasr_load(asrPtr, asrLen, vadPtr, vadLen, errPtr, 256);
```

- `tinyasr_alloc` / `tinyasr_dealloc`：在 wasm 线性内存中分配与释放缓冲区；
- `tinyasr_clock`：向会话传入单调时钟回调；
- `tinyasr_web_parallel_for`：多线程构建中由 Worker 池执行的并行函数，通过 `tinyasr_set_parallel_for(m, ..., threads + 1)` 接入；
- `memory`：实例的线性内存，所有指针都是其中的字节偏移。

`tinylid` 使用独立的 Worker 与独立的 wasm 实例，同样只需 `tinylid_alloc` / `tinylid_dealloc` 与 `memory`。

## 模型与 Gzip 解压

模型以 `.tzf.gz` 分发，wasm 构建不包含解压器，由浏览器完成解压：

```js
async function gunzip(buf) {
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))
  ).arrayBuffer();
}
```

单个模型包约 30–38 MiB，解压后的 `.tzf` 交给 `tinyasr_load`。浏览器演示不会预先把所有模型下载到本地，而是按用户选择的语言按需拉取对应模型包。页面首次打开时只下载 wasm、VAD 与可选的 `tinypar`，合计约 3.5 MB；启用自动语种识别时还会按需加载约 4 MB 的 `tinylid.bin`。

## 会话与文件转写

创建会话时传入语言、时钟与 beam：

```js
const session = exports.tinyasr_session_new(
  models, langPtr, exports.tinyasr_clock(), BEAM, 0, errPtr, 256
);
const eventsPtr = exports.tinyasr_session_push(session, pcmPtr, pcmLen);
const events = JSON.parse(readUtf8(eventsPtr));
```

- 演示页使用库默认的 `beam = 4`（`BEAM = 0`）：新版把旧版的贪心设置改回默认值，准确率更高；
- 极端资源受限或需要最低延迟时可以显式设为 `BEAM = 1`（贪心）；原生端默认同样为 `beam = 4`；
- 实时输入同时支持麦克风与上传音频文件；文件模式使用 `tinyasr_file_*` 接口，并用 `tinyasr_file_progress` 驱动进度条；
- 一次识别只接受一个语言代码，不提供自动猜测。页面通过独立的 `tinylid` Worker 识别语种，自动模式会把推断出的语言映射到对应的模型包。

## 跨源隔离与共享内存

多线程构建需要 `SharedArrayBuffer`，而浏览器只在跨源隔离的页面上开放它。演示页会检查 `self.crossOriginIsolated` 与 `SharedArrayBuffer` 是否可用：

- 满足条件且设备有多个逻辑核心时，尝试加载 `tinyasr-mt` 版本并启用多线程；
- 不满足时自动回退到单线程构建，功能完全相同。

跨源隔离需要页面响应头提供：

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

在不能自定义响应头的静态托管上，单线程 WebAssembly 已经达到约 65× 实时（Apple M5 Pro、Relaxed SIMD 单线程）；支持隔离的部署上，Chrome 4 线程可达约 90× 以上。

## 打开实时演示

站内提供了一个可离线运行的浏览器演示，基于原生 wasm 构建与同一套模型：

- 页面地址：[实时演示](/demo/)；
- 支持麦克风实时转写与上传音频文件转写；
- 模型按需从官方地址下载，中文模型约 37 MB（35.5 MiB）；
- 可选开启长文本分段与语种识别。

首次加载需要下载 wasm、VAD 与所选模型，之后浏览器会利用缓存减少等待。

## 注意事项

- 音频格式仍为 16 kHz、单声道、float32；麦克风输入需要先做重采样与声道混合，浏览器可用 `AudioWorklet` 完成；
- 返回的事件或词数组字符串是 wasm 内存中的指针，需要在下一次调用前用 `TextDecoder` 读取并复制；
- 会话与文件对象要及时 `free`，否则 wasm 线性内存会持续增长；
- Safari 等浏览器对 WebAssembly 特性的支持不同，页面会自动选择可用的构建。

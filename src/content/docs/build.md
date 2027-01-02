## 工程配置

tinyasr 的 `Cargo.toml` 保持极简：

```toml
[package]
name = "tinyasr"
version = "0.1.0"
edition = "2024"
license = "Apache-2.0"

[lib]
crate-type = ["rlib", "staticlib"]

[features]
default = ["std"]
std = []
c-api = []

[dependencies]

[profile.release]
opt-level = 3
lto = "thin"
codegen-units = 1
panic = "abort"
```

要点：

- **零依赖**：`[dependencies]` 为空，不引入任何第三方 crate；
- **Rust 2024 edition**；
- 同时产出 `rlib`（给 Rust 调用方）与 `staticlib`（给 C 调用方）；
- `std` 默认开启，关闭后可用于 `no_std` + `alloc` 环境；
- `c-api` 只负责导出 C ABI 符号；
- 发布配置使用薄 LTO、单代码生成单元、`panic = "abort"`，以体积与稳定性优先。

## 构建命令

```sh
# 原生静态库 + C 头文件符号
cargo build --release --features c-api

# 仅 Rust 库
cargo build --release

# 无标准库（单线程、无内置线程池）
cargo build --release --no-default-features

# WebAssembly（详见 WebAssembly 章节）
sh web/build.sh
```

原生构建输出 `target/release/libtinyasr.a`。Rust 侧可以直接通过本地路径依赖使用，也可以把 `src/` 拷贝进任意 `no_std` 工程。

## SIMD 内核选择

库针对三类指令集提供专用内核，并在运行时选择可用的最快路径：

| 平台 | 可用指令集 |
| --- | --- |
| ARM | NEON、`dotprod`、`i8mm` |
| x86_64 | AVX-512 VNNI、AVX-VNNI、AVX2、AVX |
| WebAssembly | SIMD128、Relaxed SIMD |

INT4 权重以打包格式存储，矩阵乘在支持的平台上直接使用整数点积指令。同一输入在不同指令集、不同线程数下输出结果逐位一致——指令集与并行只影响速度。

### 编译目标建议

- Apple Silicon 上使用默认的 `aarch64-apple-darwin` 目标即可获得 NEON 与 `dotprod`、`i8mm` 的运行时检测；
- Android 建议按 ABI 构建（`arm64-v8a`、`x86_64`），由运行时检测 CPU 特性；
- 32 位 ARMv7 内核使用 NEON，而 Rust 的 `armv7` 目标默认关闭它：tinyasr 的 `.cargo/config.toml` 已为项目内构建开启；独立 crate 依赖 tinyasr 时需要做同样的配置，或在构建时设置 `RUSTFLAGS="-C target-feature=+neon"`；
- 如果确定部署设备的 CPU 支持，也可以使用 `-C target-cpu=native` 编译，但产物不具备跨设备可移植性。

## 线程与并行池

两种方式在[构建与调优](/docs/c-api)的线程部分有完整示例，这里给出调优建议：

1. **线程数取最快核心簇的数量**。并行步骤等待最慢任务，大小核混跑往往比只用大核更慢。
2. **在调用线程上先绑定大核，再设置线程数**。库内线程继承调用线程的 CPU 亲和性（Linux / Android）。
3. **Apple 平台**优先让调用发生在高 QoS 线程或队列；可以传 `hw.perflevel0.physicalcpu` 给 `tinyasr_set_threads`，或直接用 GCD 的 `dispatch_apply_f` 作为 `parallel_for`。
4. **库内线程是全局单并行步骤的**：同一模型同时有多个活跃会话时，另一个线程的会话在自己的线程上完整执行，不会等待。
5. **不改输出**：线程数与指令集不改变任何词的文本与时间戳，可以放心按设备调节。
6. **无 `std` 构建**下两个线程设置函数都是空操作，始终单线程。

## 运行内存

| 项目 | 大约占用 |
| --- | --- |
| 打包后的模型（`.tzf`） | 约 120 MiB |
| 流式会话 | 小段音频缓冲与解码状态 |
| 文件转写的滑动窗口 | 约 2–3 MiB 音频缓冲，不随录音时长增长 |
| `tinypar` 段落模型 | 约 700 KB |
| `tinylid` 语种模型 | 约 4 MiB |
| WebAssembly 初始线性内存 | 64 MiB，上限 1 GiB |

模型以 INT4 打包格式常驻内存；`tinyasr_load_file` 逐个张量读取并打包，避免在加载瞬间同时持有原始文件与打包模型两份数据。

## 语言代码与书写规则

- 每个模型文件声明自己的语言列表，启动后可用 `tinyasr_lang_count` 与 `tinyasr_lang` 查询；
- 语言代码大小写不敏感；
- 同时支持多种格式：TZF8、TZF7、TZF6、TZF5、TZF4、TZF3 以及版本 2 的 TZF1 / TZF2；其中 TZF8 可内嵌可选的 `.tpnc` 标点与大小写模型，并在 `tinypar` 之前自动应用；
- 不同格式的书写规则（逐字计时、句末标点、首 token 块归属、方言解码器）在加载时自动生效；
- 一次识别只接受一个语言代码；需要自动判断语言时使用 `tinylid`。

## 测试与静态检查

工程内自带单元测试（例如事件 JSON 的格式化与转义），改动后可以执行：

```sh
cargo test
cargo check --no-default-features
cargo build --release --features c-api
```

如果修改了 WebAssembly 相关代码，可以重新运行 `web/build.sh` 并用浏览器加载生成的 `.wasm` 文件验证；`web/index.html` 中内置了特性探测与回退逻辑，可以直接作为集成测试页面。

## 裁剪与部署建议

- 只需要文件转写时，可以完全不加载 `tinypar` 与 `tinylid`，减少模型下载体积；
- 只需要单一语言时，只分发对应的 `.tzf.gz`，无需打包全部 38 个模型包；
- 移动端建议把模型文件放在应用私有目录，首次启动时解压一次并复用；
- 桌面与浏览器端按需下载模型包，避免首屏加载 1 GB 以上的全量模型。

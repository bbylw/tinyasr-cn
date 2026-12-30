## 许可协议

tinyasr 库及其 `models/` 目录下的模型文件均采用 **Apache License 2.0** 许可。完整条款见项目根目录的 `LICENSE` 文件。

在遵守 Apache License 2.0 的前提下，你可以将 tinyasr 用于商业产品、闭源软件、 redistribution 与修改，但需要保留版权与许可声明，并在修改过的文件中注明变更。

## 训练数据与第三方组件

| 来源 | 许可 | 用途 |
| --- | --- | --- |
| [YODAS v3](https://huggingface.co/datasets/espnet/yodas3)（ESPnet） | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 模型训练的主要语料，由知识共享许可的 YouTube 音频构成 |
| [Silero VAD](https://github.com/snakers4/silero-vad) | MIT | 语音活动检测模型 `silero_vad.onnx` |

YODAS v3 是 Creative Commons 许可的 YouTube 音频语料，逐来源的署名信息见数据集卡片。tinyasr 模型主要在该语料上训练。

## 致谢

- **乌兹别克语模型**：与 [kotib.ai](https://kotib.ai/) 合作训练，对方参与了数据收集与基准测试。
- **语种识别**：`tinylid` 基于 Whisper-tiny 编码器做 4-bit 量化，用于 78 种语言的语音识别前置判断。
- **段落模型**：`tinypar` 为所有支持的语言提供换行与段落切分。

## 模型文件的再分发

- `.tzf`、`.tzf.gz`、`tinypar.tpar`、`tinylid.bin` 与库代码遵循相同的 Apache-2.0 许可；
- `silero_vad.onnx` 的使用与再分发需同时遵守 Silero VAD 的 MIT 许可；
- 若在应用内提供模型下载服务，建议在关于页面或许可页面中注明 Apache-2.0、YODAS v3（CC BY 3.0）与 Silero VAD（MIT）。

## 免责声明

软件按“现状”提供，不附带任何明示或暗示的担保。Apache License 2.0 的完整免责条款以 `LICENSE` 文件为准。

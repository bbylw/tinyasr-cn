## 统一的事件模型

流式会话的每一次 `push` 与 `finish`，都返回一个 UTF-8 JSON **数组**。数组中的元素是以下四类事件之一；文件模式的 `tinyasr_file_next` 则返回词语数组，不包裹事件类型。

```json
[
  {"type":"commit","words":[{"text":"把","start":0.20,"end":0.42,"join":true},{"text":"三十","start":0.42,"end":0.78,"join":true}]},
  {"type":"partial","open":[{"text":"三十兆的","start":0.42,"end":1.22,"join":true}],"tail":[{"text":"模型","start":1.22,"end":1.68,"join":true}]},
  {"type":"eou","at":1.68,"p":0.937}
]
```

数值精度固定：`start` / `end` / `at` 保留两位小数，`p` 保留三位小数。

## 词语对象

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| `text` | string | 词语文本，可能包含标点 |
| `start` | number | 起始时间（秒） |
| `end` | number | 结束时间（秒） |
| `join` | boolean，可选 | 为 `true` 时表示该词与前一个词之间不写空格，例如高棉语音节、中文字符 |

`join` 只在需要省略空格时出现；不出现等价于 `false`。拼接文本时应写成：

```js
function joinWords(words) {
  let out = "";
  for (const word of words) {
    if (out && !word.join) out += " ";
    out += word.text;
  }
  return out;
}
```

## 四类流式事件

### `commit`：已提交的最终词语

```json
{"type":"commit","words":[{"text":"设备。","start":3.02,"end":3.56,"join":true}]}
```

`commit` 只追加、不修改。收到后把这些词追加到最终文本末尾即可。会话在停顿处经过全上下文重解码后发出 `commit`，所以同一句话在开放句阶段的内容可能与此处不同。

### `partial`：尚未定型的开放句

```json
{"type":"partial","open":[...],"tail":[...]}
```

- `open` 是已经稳定的前缀词；
- `tail` 是仍在变化的尾部词；
- 新收到的 `partial` 会**整体替换**上一份 `partial`，不要追加。

界面通常把 `commit` 的词作为深色正文，把 `open` 与 `tail` 拼起来作为半透明的“正在输入”文本。

### `replace`：段落重建后的完整替换

只有加载了 `tinypar` 段落模型时才会出现：

```json
{"type":"replace","words":[{...},{"text":"模型","start":12.3,"end":12.8,"join":true}, {"text":"\n\n","start":13.0,"end":13.0,"join":true}]}
```

它在流式会话结束（`tinyasr_session_finish`）时返回，用基于完整上下文重新分段的所有词语替换此前的**全部** `commit` 内容。处理方式：丢弃目前的已提交词列表，改用 `replace.words` 重建文本。词语之间保留原有时间戳，`\n` 与 `\n\n` 以 `join: true` 的词出现。

### `eou`：句末判断

```json
{"type":"eou","at":3.10,"p":0.930}
```

- `at`：停顿发生的时间（秒）；
- `p`：end-of-turn 概率。`p > 0.5` 表示说话人这句话已经说完；`p <= 0.5` 表示只是句中停顿。

`tinyasr_session_finish` 也会在最后一个句子仍然开放时给出一个 `eou`；如果此时 `p <= 0.5`，说明话被截断，最后一个词会以 `...` 结尾。

## 标点与大小写

标点与大小写由模型直接输出，不需要后处理。不同语言有自己的规则：

- 中文模型（`zh.tzf`）使用 `。？！` 作为句末标点，每个字按计时单元输出；
- 中文、日文与高棉语等不使用空格分隔的语言，词语之间带有 `join: true`；
- 英文、俄文等语言在 `commit` 的词之间按普通空格拼接即可；版本 11 的 TZF8 模型（如 `en.tzf`）可以内嵌可选的 `.tpnc` 标点与大小写模型，在 `tinypar` 分段之前自动应用；
- 阿拉伯语模型为每个方言携带独立解码器，会保留代码混合与拉丁词。

## 长文本自动分段

加载 `tinypar`（约 700 KB）后，超过约 300 个 Unicode 字符的文本会自动插入换行：

- `\n` 表示换行；
- `\n\n` 表示段落边界；
- 只有当前段落至少包含 2 个句子且达到约 180 字符，才允许开启新段落，避免过度切分；
- 分段结果以 `join: true` 的词插入已提交文本，保留时间轴连续性。

`tinypar` 在模型加载后、且没有任何存活会话或文件时通过 `tinyasr_set_para` 或 `tinyasr_set_para_file` 设置（有存活会话或文件时返回 0）。它同时作用于流式会话与整段文件转写：流式会话结束时通过 `replace` 交付完整段落，文件转写则直接在词语流中插入换行词。

## 文件模式的词片

`tinyasr_file_next` 返回的是词数组，没有 `type` 包裹：

```json
[{"text":"把","start":0.20,"end":0.42,"join":true},{"text":"三十","start":0.42,"end":0.78,"join":true}]
```

每个片段通常对应一个停顿切分出来的句子或短段。返回 NULL 有两种情况：音频还不够、需要继续 `push`；或者已经 `finish` 且所有片段交付完毕。

## 拼接建议

1. 维护两个状态：`committedWords`（已提交）与 `partialWords`（开放句）。
2. 收到 `commit`：把 `words` 追加进 `committedWords`，清空 `partialWords`。
3. 收到 `partial`：用 `open` + `tail` 覆盖 `partialWords`。
4. 收到 `replace`：把 `committedWords` 整体替换为 `words`，清空 `partialWords`。
5. 收到 `eou`：只更新状态指示，不改文本；`p > 0.5` 可提示一句话结束。
6. 结束时记得调用 `tinyasr_session_free`；事件字符串在会话下一次调用后失效，需要保存的内容要及时复制。

import rawModels from "./models.json";

export type ModelRegion = "东亚" | "东南亚" | "南亚" | "中东·中亚" | "欧洲" | "其他";

export type ModelInfo = {
  file: string;
  name: string;
  langs: string[];
  mb: number;
  url: string;
  version: number;
  zhName: string;
  region: ModelRegion;
};

type RawModel = {
  file: string;
  name: string;
  langs: string[];
  mb: number;
  url: string;
  version: number;
};

const META: Record<string, { zhName: string; region: ModelRegion }> = {
  "en.tzf": { zhName: "英语（美 / 加 / 英 / 澳口音）", region: "欧洲" },
  "en-ru-uk.tzf": { zhName: "俄语 · 乌克兰语", region: "欧洲" },
  "en-es-it-pt.tzf": { zhName: "西班牙语 · 意大利语 · 葡萄牙语", region: "欧洲" },
  "uz.tzf": { zhName: "乌兹别克语（拉丁 / 西里尔）", region: "中东·中亚" },
  "fa.tzf": { zhName: "波斯语", region: "中东·中亚" },
  "en-km.tzf": { zhName: "高棉语（含英语外来词）", region: "东南亚" },
  "ar.tzf": { zhName: "阿拉伯语（标准语 + 11 种方言）", region: "中东·中亚" },
  "id-ms.tzf": { zhName: "印度尼西亚语 · 马来语", region: "东南亚" },
  "fr-de.tzf": { zhName: "法语 · 德语", region: "欧洲" },
  "zh.tzf": { zhName: "中文（简体 / 繁体）", region: "东亚" },
  "tr-az.tzf": { zhName: "土耳其语 · 阿塞拜疆语", region: "中东·中亚" },
  "hi-mr-ur.tzf": { zhName: "印地语 · 马拉地语 · 乌尔都语", region: "南亚" },
  "pl-cs-sk.tzf": { zhName: "波兰语 · 捷克语 · 斯洛伐克语", region: "欧洲" },
  "bg-sr-hr-bs-sl-mk.tzf": {
    zhName: "保加利亚语 · 塞尔维亚语 · 克罗地亚语 · 波斯尼亚语 · 斯洛文尼亚语 · 马其顿语",
    region: "欧洲",
  },
  "ko.tzf": { zhName: "韩语", region: "东亚" },
  "vi.tzf": { zhName: "越南语", region: "东南亚" },
  "nl-sv-no-da-is-af.tzf": {
    zhName: "荷兰语 · 瑞典语 · 挪威语 · 丹麦语 · 冰岛语 · 南非荷兰语",
    region: "欧洲",
  },
  "ja.tzf": { zhName: "日语（标准 / 平假名 / 片假名）", region: "东亚" },
  "he.tzf": { zhName: "希伯来语", region: "中东·中亚" },
  "kk-ky.tzf": { zhName: "哈萨克语 · 吉尔吉斯语", region: "中东·中亚" },
  "th-lo.tzf": { zhName: "泰语 · 老挝语", region: "东南亚" },
  "my.tzf": { zhName: "缅甸语", region: "东南亚" },
  "gu-bn-pa-si-or-as.tzf": {
    zhName: "古吉拉特语 · 旁遮普语 · 僧伽罗语 · 奥里亚语 · 阿萨姆语",
    region: "南亚",
  },
  "ta-te-kn-ml.tzf": { zhName: "泰米尔语 · 泰卢固语 · 卡纳达语 · 马拉雅拉姆语", region: "南亚" },
  "hu-fi-et.tzf": { zhName: "匈牙利语 · 芬兰语 · 爱沙尼亚语", region: "欧洲" },
  "ro-sq.tzf": { zhName: "罗马尼亚语 · 阿尔巴尼亚语", region: "欧洲" },
  "el.tzf": { zhName: "希腊语", region: "欧洲" },
  "ka-hy.tzf": { zhName: "格鲁吉亚语 · 亚美尼亚语", region: "中东·中亚" },
  "yue.tzf": { zhName: "粤语", region: "东亚" },
  "lt-lv.tzf": { zhName: "立陶宛语 · 拉脱维亚语", region: "欧洲" },
  "ku.tzf": { zhName: "库尔德语（库尔曼吉 / 索拉尼）", region: "中东·中亚" },
  "tt-ba.tzf": { zhName: "鞑靼语 · 巴什基尔语", region: "其他" },
  "mn.tzf": { zhName: "蒙古语", region: "东亚" },
  "tg.tzf": { zhName: "塔吉克语", region: "中东·中亚" },
  "tk.tzf": { zhName: "土库曼语", region: "中东·中亚" },
  "am.tzf": { zhName: "阿姆哈拉语", region: "其他" },
  "be.tzf": { zhName: "白俄罗斯语", region: "欧洲" },
  "bn.tzf": { zhName: "孟加拉语", region: "南亚" },
};

export const LANG_LABELS: Record<string, string> = {
  en: "英语",
  "en-US": "英语（美国）",
  "en-CA": "英语（加拿大）",
  "en-GB": "英语（英国）",
  "en-AU": "英语（澳大利亚）",
  ru: "俄语",
  uk: "乌克兰语",
  es: "西班牙语",
  it: "意大利语",
  pt: "葡萄牙语",
  "uz-Latn": "乌兹别克语（拉丁）",
  "uz-Latin-Russian": "乌兹别克语（拉丁-俄语混写）",
  "uz-Cyrl": "乌兹别克语（西里尔）",
  fa: "波斯语",
  km: "高棉语",
  ar: "阿拉伯语（标准）",
  "ar-EG": "埃及阿拉伯语",
  "ar-Levantine": "黎凡特阿拉伯语",
  "ar-Gulf": "海湾阿拉伯语",
  "ar-IQ": "伊拉克阿拉伯语",
  "ar-MA": "摩洛哥阿拉伯语",
  "ar-DZ": "阿尔及利亚阿拉伯语",
  "ar-TN": "突尼斯阿拉伯语",
  "ar-LY": "利比亚阿拉伯语",
  "ar-SD": "苏丹阿拉伯语",
  "ar-YE": "也门阿拉伯语",
  "ar-MR": "毛里塔尼亚阿拉伯语",
  id: "印度尼西亚语",
  ms: "马来语",
  fr: "法语",
  de: "德语",
  "zh-Hans": "简体中文",
  "zh-Hant": "繁体中文",
  tr: "土耳其语",
  az: "阿塞拜疆语",
  hi: "印地语",
  "hi-Deva": "印地语（天城文）",
  mr: "马拉地语",
  "mr-Deva": "马拉地语（天城文）",
  ur: "乌尔都语",
  pl: "波兰语",
  cs: "捷克语",
  sk: "斯洛伐克语",
  bg: "保加利亚语",
  sr: "塞尔维亚语",
  "sr-Latn": "塞尔维亚语（拉丁）",
  hr: "克罗地亚语",
  bs: "波斯尼亚语",
  sl: "斯洛文尼亚语",
  mk: "马其顿语",
  ko: "韩语",
  vi: "越南语",
  nl: "荷兰语",
  sv: "瑞典语",
  "no-Bokmål": "挪威语（博克马尔）",
  "no-Nynorsk": "挪威语（新挪威）",
  da: "丹麦语",
  is: "冰岛语",
  af: "南非荷兰语",
  ja: "日语",
  "ja-Hira": "平假名",
  "ja-Kana": "片假名",
  he: "希伯来语",
  kk: "哈萨克语",
  ky: "吉尔吉斯语",
  th: "泰语",
  lo: "老挝语",
  my: "缅甸语",
  gu: "古吉拉特语",
  bn: "孟加拉语",
  pa: "旁遮普语",
  si: "僧伽罗语",
  or: "奥里亚语",
  as: "阿萨姆语",
  ta: "泰米尔语",
  te: "泰卢固语",
  kn: "卡纳达语",
  ml: "马拉雅拉姆语",
  hu: "匈牙利语",
  fi: "芬兰语",
  et: "爱沙尼亚语",
  ro: "罗马尼亚语",
  sq: "阿尔巴尼亚语",
  el: "希腊语",
  ka: "格鲁吉亚语",
  hy: "亚美尼亚语",
  yue: "粤语",
  lt: "立陶宛语",
  lv: "拉脱维亚语",
  "ku-Kurmanji": "库尔德语（库尔曼吉）",
  "ku-Sorani": "库尔德语（索拉尼）",
  tt: "鞑靼语",
  ba: "巴什基尔语",
  mn: "蒙古语",
  tg: "塔吉克语",
  tk: "土库曼语",
  am: "阿姆哈拉语",
  be: "白俄罗斯语",
};

export const MODELS: ModelInfo[] = (rawModels as RawModel[]).map((model) => {
  const meta = META[model.file];
  if (!meta) throw new Error(`Missing metadata for model ${model.file}`);
  return { ...model, ...meta };
});

export const REGIONS: Array<"全部" | ModelRegion> = [
  "全部",
  "东亚",
  "东南亚",
  "南亚",
  "中东·中亚",
  "欧洲",
  "其他",
];

export const MODEL_MANIFEST_URL =
  "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models.json";

export const MODEL_MANIFEST_VERSION = 11;

export type HelperModel = {
  key: string;
  name: string;
  file: string;
  mb: string;
  role: string;
  required: boolean;
  url: string;
  version: number;
};

const HF_MODELS = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/";

export const MODEL_HELPERS: HelperModel[] = [
  {
    key: "silero-vad",
    name: "Silero VAD",
    file: "silero_vad.onnx.gz",
    mb: "约 2 MiB",
    role: "找出语音段，推理时始终需要",
    required: true,
    url: `${HF_MODELS}silero_vad.onnx.gz`,
    version: 10,
  },
  {
    key: "tinylid",
    name: "tinylid",
    file: "tinylid.bin.gz",
    mb: "约 4 MiB",
    role: "自动识别 78 种口语语种",
    required: false,
    url: `${HF_MODELS}tinylid.bin.gz`,
    version: 10,
  },
  {
    key: "tinypar",
    name: "tinypar",
    file: "tinypar.tpar.gz",
    mb: "约 0.7 MiB",
    role: "长文本分段与段落整理",
    required: false,
    url: `${HF_MODELS}tinypar.tpar.gz`,
    version: 10,
  },
];

export const MODEL_STATS = {
  bundles: MODELS.length,
  codes: new Set(MODELS.flatMap((m) => m.langs)).size,
  minMb: Math.min(...MODELS.map((m) => m.mb)),
  maxMb: Math.max(...MODELS.map((m) => m.mb)),
  totalMb: MODELS.reduce((sum, m) => sum + m.mb, 0),
  helpers: MODEL_HELPERS.length,
  manifestVersion: MODEL_MANIFEST_VERSION,
};

export function langLabel(code: string) {
  return LANG_LABELS[code] ?? code;
}

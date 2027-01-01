import { useEffect, useMemo, useRef, useState } from "react";
import rawData from "../../data/benchmarks.json";
import { SITE } from "../../data/site";
import { Reveal } from "../ui/Reveal";
import { SectionHead } from "../ui/SectionHead";

type Metric = "wer" | "cer";
type GroupKey = "ondevice" | "oss" | "cloud";
type DatasetFilter = "all" | "fleurs" | "cv" | "extra";

type BenchModel = {
  id: string;
  name: string;
  short: string;
  tableName: string;
  group: GroupKey;
  url: string;
  langCount: string;
  params: string;
  size: string;
  sizeMib: number | null;
  speedFold7: string;
  speedMac: string;
  scored: number;
  avg: { wer: number; cer: number; count: number };
};

type BenchLanguage = {
  code: string;
  name: string;
  zh: string;
  flag: string;
  cerOnly: boolean;
  benchmarks: number;
};

type BenchRow = {
  lang: string;
  dataset: string;
  kind: "fleurs" | "cv" | "extra";
  clips: number;
  url: string;
  v: Record<string, [number, number]>;
};

type BenchData = {
  source: string;
  meta: {
    languages: number;
    benchmarks: number;
    models: number;
    clips: number;
    groups: Record<GroupKey, number>;
    updated: string;
  };
  models: BenchModel[];
  languages: BenchLanguage[];
  rows: BenchRow[];
};

type ModelStat = {
  shared: number;
  ratios: number[];
  median: number | null;
  avg: number | null;
};

type TableEntry = {
  row: BenchRow;
  lang: BenchLanguage;
  tiny: number;
  opponent: { id: string; name: string; value: number } | null;
  ratio: number | null;
};

const DATA = rawData as unknown as BenchData;
const TINY = DATA.models.find((model) => model.id === "tinyasr") as BenchModel;
const MODEL_BY_ID = new Map(DATA.models.map((model) => [model.id, model]));
const LANG_BY_CODE = new Map(DATA.languages.map((lang) => [lang.code, lang]));
const ALL_CODES = DATA.languages.map((lang) => lang.code);

const GROUPS: Array<{ key: GroupKey; label: string; latin: string }> = [
  { key: "ondevice", label: "端侧", latin: "On-device" },
  { key: "oss", label: "开源大模型", latin: "Open weights" },
  { key: "cloud", label: "云端 API", latin: "Cloud API" },
];

const GROUP_COUNTS: Record<GroupKey, number> = {
  ondevice: DATA.models.filter((model) => model.group === "ondevice" && model.id !== "tinyasr")
    .length,
  oss: DATA.models.filter((model) => model.group === "oss").length,
  cloud: DATA.models.filter((model) => model.group === "cloud").length,
};

const GROUP_LABEL: Record<GroupKey, string> = {
  ondevice: "端侧系统",
  oss: "开源大模型",
  cloud: "云端 API",
};

const PRESETS: Array<{ label: string; codes: string[] | null }> = [
  { label: "全部", codes: null },
  { label: "中文与粤语", codes: ["zh", "yue"] },
  { label: "英语", codes: ["en"] },
  {
    label: "南亚",
    codes: ["hi", "ur", "mr", "ta", "te", "kn", "ml", "bn", "gu", "pa", "si", "or", "as"].filter(
      (code) => LANG_BY_CODE.has(code),
    ),
  },
  {
    label: "欧洲",
    codes: [
      "fr",
      "de",
      "es",
      "it",
      "pt",
      "pl",
      "cs",
      "sk",
      "nl",
      "sv",
      "da",
      "no-Bokmål",
      "no-Nynorsk",
      "is",
      "el",
      "hu",
      "fi",
      "et",
      "ro",
      "sq",
      "bg",
      "hr",
      "sl",
      "bs",
      "mk",
      "sr",
      "sr-Latn",
      "uk",
      "be",
      "lt",
      "lv",
    ].filter((code) => LANG_BY_CODE.has(code)),
  },
  { label: "清空", codes: [] },
];

const X_TICKS: Array<{ mib: number; label: string; minor: boolean }> = [
  { mib: 30, label: "30 MB", minor: false },
  { mib: 100, label: "100 MB", minor: true },
  { mib: 300, label: "300 MB", minor: false },
  { mib: 1024, label: "1 GB", minor: false },
  { mib: 3072, label: "3 GB", minor: true },
  { mib: 10240, label: "10 GB", minor: false },
  { mib: 30720, label: "30 GB", minor: false },
];

const X_MIN = 30;
const X_MAX = 30720;
const TABLE_STEP = 10;

const DATASET_FILTERS: Array<{ key: DatasetFilter; label: string; count: number }> = [
  { key: "all", label: "全部", count: DATA.rows.length },
  {
    key: "fleurs",
    label: "FLEURS",
    count: DATA.rows.filter((row) => row.kind === "fleurs").length,
  },
  {
    key: "cv",
    label: "Common Voice",
    count: DATA.rows.filter((row) => row.kind === "cv").length,
  },
  { key: "extra", label: "其他", count: DATA.rows.filter((row) => row.kind === "extra").length },
];

function metricIndex(metric: Metric) {
  return metric === "wer" ? 0 : 1;
}

function median(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function ratioGlyph(exp: number) {
  if (exp === 0) return "1×";
  if (exp < 0) {
    if (exp === -1) return "½×";
    if (exp === -2) return "¼×";
    if (exp === -3) return "⅛×";
    return `1/${2 ** -exp}×`;
  }
  return `${2 ** exp}×`;
}

function formatRatio(exp: number) {
  const ratio = 2 ** exp;
  if (ratio >= 100) return `${Math.round(ratio)}×`;
  if (ratio >= 10) return `${ratio.toFixed(1)}×`;
  return `${ratio.toFixed(2)}×`;
}

function formatError(value: number | null) {
  if (value === null) return "—";
  return value.toFixed(2);
}

function useWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(initial);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = (value: number) => {
      if (value > 0) setWidth(Math.round(value));
    };
    update(node.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) update(entry.contentRect.width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false">
      <circle cx="8.6" cy="8.6" r="5.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M12.8 12.8 17 17"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false">
      <path
        d="M2.2 6.3 4.8 8.8 9.8 3.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DatasetTag({ row }: { row: BenchRow }) {
  return (
    <a className={`lab-tag lab-tag--${row.kind}`} href={row.url} target="_blank" rel="noreferrer">
      {row.dataset}
      <span className="sr-only">（在新标签页打开数据集）</span>
    </a>
  );
}

export function BenchmarkLab() {
  const [metric, setMetric] = useState<Metric>("wer");
  const [selectedLangs, setSelectedLangs] = useState<string[]>(ALL_CODES);
  const [langOpen, setLangOpen] = useState(false);
  const [langQuery, setLangQuery] = useState("");
  const [activeGroups, setActiveGroups] = useState<Record<GroupKey, boolean>>({
    ondevice: true,
    oss: true,
    cloud: true,
  });
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string>("tinyasr");
  const [datasetFilter, setDatasetFilter] = useState<DatasetFilter>("all");
  const [tableQuery, setTableQuery] = useState("");
  const [compareId, setCompareId] = useState<string>("best");
  const [tableVisible, setTableVisible] = useState(TABLE_STEP);

  const langToggleRef = useRef<HTMLButtonElement | null>(null);
  const [chartRef, chartWidth] = useWidth<HTMLDivElement>(860);

  const idx = metricIndex(metric);
  const selectedSet = useMemo(() => new Set(selectedLangs), [selectedLangs]);
  const allCerOnly =
    selectedLangs.length > 0 &&
    selectedLangs.every((code) => LANG_BY_CODE.get(code)?.cerOnly === true);
  const metricBasis = metric === "cer" || allCerOnly ? "CER" : "WER";

  const selectedRows = useMemo(
    () => DATA.rows.filter((row) => selectedSet.has(row.lang)),
    [selectedSet],
  );

  const stats = useMemo(() => {
    const map = new Map<string, ModelStat>();

    const tinyValues: number[] = [];
    for (const row of selectedRows) {
      const value = row.v.tinyasr?.[idx];
      if (typeof value === "number") tinyValues.push(value);
    }
    map.set("tinyasr", {
      shared: tinyValues.length,
      ratios: [],
      median: tinyValues.length > 0 ? 0 : null,
      avg:
        tinyValues.length > 0
          ? tinyValues.reduce((sum, value) => sum + value, 0) / tinyValues.length
          : null,
    });

    for (const model of DATA.models) {
      if (model.id === "tinyasr") continue;
      const ratios: number[] = [];
      const values: number[] = [];
      for (const row of selectedRows) {
        const tiny = row.v.tinyasr?.[idx];
        const value = row.v[model.id]?.[idx];
        if (typeof tiny !== "number" || typeof value !== "number") continue;
        ratios.push(Math.log2(Math.max(value, 0.01) / Math.max(tiny, 0.01)));
        values.push(value);
      }
      map.set(model.id, {
        shared: values.length,
        ratios,
        median: median(ratios),
        avg:
          values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
      });
    }
    return map;
  }, [selectedRows, idx]);

  const activeId = hoverId ?? pinnedId;
  const activeModel = MODEL_BY_ID.get(activeId) ?? TINY;
  const activeStat = stats.get(activeModel.id);

  const visibleModels = useMemo(
    () => DATA.models.filter((model) => model.id === "tinyasr" || activeGroups[model.group]),
    [activeGroups],
  );

  const yDomain = useMemo(() => {
    const medians = visibleModels
      .map((model) => stats.get(model.id)?.median)
      .filter((value): value is number => typeof value === "number");
    const min = Math.min(0, ...medians);
    const max = Math.max(0, ...medians);
    let lo = Math.floor(min - 0.35);
    let hi = Math.ceil(max + 0.35);
    lo = Math.min(lo, -1);
    hi = Math.max(hi, 1);
    if (hi - lo < 4) {
      const mid = (hi + lo) / 2;
      lo = Math.floor(mid - 2);
      hi = lo + 4;
    }
    return { lo, hi };
  }, [visibleModels, stats]);

  const customPresetLabel = useMemo(() => {
    if (selectedLangs.length === ALL_CODES.length) return `全部 ${ALL_CODES.length} 种`;
    const match = PRESETS.find(
      (preset) =>
        preset.codes &&
        preset.codes.length > 0 &&
        preset.codes.length === selectedLangs.length &&
        preset.codes.every((code) => selectedSet.has(code)),
    );
    if (match) return `${match.label} · ${selectedLangs.length} 种`;
    if (selectedLangs.length === 0) return "未选择语言";
    return `${selectedLangs.length} 种语言`;
  }, [selectedLangs, selectedSet]);

  const filteredLanguages = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return DATA.languages;
    return DATA.languages.filter((lang) =>
      `${lang.zh} ${lang.name} ${lang.code}`.toLowerCase().includes(q),
    );
  }, [langQuery]);

  useEffect(() => {
    if (!langOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setLangOpen(false);
        langToggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [langOpen]);

  useEffect(() => {
    setTableVisible(TABLE_STEP);
  }, [datasetFilter, tableQuery, metric, compareId]);

  const toggleLang = (code: string) => {
    setSelectedLangs((current) =>
      current.includes(code) ? current.filter((item) => item !== code) : [...current, code],
    );
  };

  const applyPreset = (codes: string[] | null) => {
    setSelectedLangs(codes === null ? ALL_CODES : codes);
  };

  const toggleGroup = (group: GroupKey) => {
    setActiveGroups((current) => {
      const next = { ...current, [group]: !current[group] };
      const pinned = MODEL_BY_ID.get(pinnedId);
      if (pinned && pinned.id !== "tinyasr" && !next[pinned.group]) {
        setPinnedId("tinyasr");
      }
      return next;
    });
  };

  const chartGeometry = useMemo(() => {
    const width = chartWidth;
    const narrow = width < 620;
    const medium = width >= 620 && width < 780;
    const height = narrow ? 410 : medium ? 470 : 510;
    const plotL = narrow ? 46 : medium ? 64 : 116;
    const plotT = narrow ? 34 : 38;
    const plotB = height - (narrow ? 58 : 66);
    const cloudW = narrow ? 56 : medium ? 78 : 122;
    const gap = narrow ? 18 : 26;
    const cloudR = width - (narrow ? 2 : 8);
    const cloudL = cloudR - cloudW;
    const plotR = cloudL - gap;
    return {
      width,
      height,
      narrow,
      medium,
      plotL,
      plotR,
      plotT,
      plotB,
      cloudL,
      cloudR,
      cloudW,
    };
  }, [chartWidth]);

  const xForSize = (mib: number) => {
    const t = Math.min(
      1,
      Math.max(0, (Math.log10(mib) - Math.log10(X_MIN)) / (Math.log10(X_MAX) - Math.log10(X_MIN))),
    );
    return chartGeometry.plotL + t * (chartGeometry.plotR - chartGeometry.plotL);
  };

  const yFor = (exp: number) => {
    const { plotT, plotB } = chartGeometry;
    const { lo, hi } = yDomain;
    return plotT + ((hi - exp) / (hi - lo)) * (plotB - plotT);
  };

  const chartPoints = useMemo(() => {
    if (selectedLangs.length === 0) return [];
    const geometry = chartGeometry;
    const domain = yDomain;
    const xOf = (mib: number) => {
      const t = Math.min(
        1,
        Math.max(
          0,
          (Math.log10(mib) - Math.log10(X_MIN)) / (Math.log10(X_MAX) - Math.log10(X_MIN)),
        ),
      );
      return geometry.plotL + t * (geometry.plotR - geometry.plotL);
    };
    const yOf = (exp: number) =>
      geometry.plotT +
      ((domain.hi - exp) / (domain.hi - domain.lo)) * (geometry.plotB - geometry.plotT);

    return visibleModels
      .map((model) => {
        const stat = stats.get(model.id);
        if (model.id === "tinyasr") {
          return { model, stat, x: xOf(model.sizeMib ?? X_MIN), y: yOf(0) };
        }
        if (!stat || stat.median === null) return null;
        if (model.group === "cloud") {
          return {
            model,
            stat,
            x: (geometry.cloudL + geometry.cloudR) / 2,
            y: yOf(stat.median),
          };
        }
        if (model.sizeMib === null) return null;
        return { model, stat, x: xOf(model.sizeMib), y: yOf(stat.median) };
      })
      .filter((point): point is NonNullable<typeof point> => point !== null);
  }, [visibleModels, stats, selectedLangs.length, chartGeometry, yDomain]);

  const ledgerModels = useMemo(() => {
    const list = DATA.models.filter((model) => model.id === "tinyasr" || activeGroups[model.group]);
    const tiny = list.find((model) => model.id === "tinyasr");
    const others = list
      .filter((model) => model.id !== "tinyasr")
      .sort((a, b) => {
        const va = stats.get(a.id)?.median;
        const vb = stats.get(b.id)?.median;
        if (va === null || va === undefined) return vb === null || vb === undefined ? 0 : 1;
        if (vb === null || vb === undefined) return -1;
        return va - vb;
      });
    return tiny ? [tiny, ...others] : others;
  }, [activeGroups, stats]);

  const tableEntries = useMemo<TableEntry[]>(() => {
    const q = tableQuery.trim().toLowerCase();
    const list: TableEntry[] = [];
    for (const row of DATA.rows) {
      if (!selectedSet.has(row.lang)) continue;
      if (datasetFilter !== "all" && row.kind !== datasetFilter) continue;
      const lang = LANG_BY_CODE.get(row.lang);
      if (!lang) continue;
      if (q && !`${lang.zh} ${lang.name} ${lang.code} ${row.dataset}`.toLowerCase().includes(q)) {
        continue;
      }
      const tiny = row.v.tinyasr?.[idx];
      if (typeof tiny !== "number") continue;

      let opponent: TableEntry["opponent"] = null;
      if (compareId === "best") {
        let bestValue = Number.POSITIVE_INFINITY;
        let bestId = "";
        for (const model of DATA.models) {
          if (model.id === "tinyasr") continue;
          const value = row.v[model.id]?.[idx];
          if (typeof value !== "number") continue;
          if (value < bestValue) {
            bestValue = value;
            bestId = model.id;
          }
        }
        if (bestId) {
          opponent = {
            id: bestId,
            name: MODEL_BY_ID.get(bestId)?.name ?? bestId,
            value: bestValue,
          };
        }
      } else {
        const value = row.v[compareId]?.[idx];
        if (typeof value === "number") {
          opponent = {
            id: compareId,
            name: MODEL_BY_ID.get(compareId)?.name ?? compareId,
            value,
          };
        }
      }

      list.push({
        row,
        lang,
        tiny,
        opponent,
        ratio: opponent ? opponent.value / tiny : null,
      });
    }
    return list;
  }, [datasetFilter, tableQuery, compareId, idx, selectedSet]);

  const visibleEntries = tableEntries.slice(0, tableVisible);
  const compareLabel =
    compareId === "best" ? "最佳对手" : (MODEL_BY_ID.get(compareId)?.name ?? "对比对象");

  const resetTable = () => {
    setTableQuery("");
    setDatasetFilter("all");
    setCompareId("best");
    if (selectedLangs.length === 0) setSelectedLangs(ALL_CODES);
  };

  const chartSummary = useMemo(() => {
    if (selectedLangs.length === 0) return "尚未选择语言";
    const metricText = metricBasis === "CER" ? "CER 字符错误率" : "WER 词错误率";
    return `${selectedLangs.length} 种语言下，${visibleModels.length} 套系统的${metricText}相对 tinyasr 的误差中位数与下载体积对照`;
  }, [selectedLangs.length, visibleModels.length, metricBasis]);

  const { lo, hi } = yDomain;
  const yExponents = Array.from({ length: hi - lo + 1 }, (_, i) => hi - i);
  const xTicks = chartGeometry.narrow
    ? X_TICKS.filter((tick) => [30, 300, 3072, 30720].includes(tick.mib))
    : X_TICKS;

  const ratioSummary = (() => {
    if (activeModel.id === "tinyasr") return "基准参照 · 1.00×";
    if (!activeStat || activeStat.median === null) return "—";
    const ratio = 2 ** activeStat.median;
    if (Math.abs(ratio - 1) < 0.015) return "1.00× · 基本持平";
    if (ratio < 1) return `${ratio.toFixed(2)}× · 低 ${Math.round((1 - ratio) * 100)}%`;
    return `${ratio.toFixed(2)}× · 约是 tinyasr 的 ${ratio.toFixed(2)} 倍`;
  })();

  const speedNote = (() => {
    const parts: string[] = [];
    if (activeModel.speedFold7) parts.push(`Fold7 ${activeModel.speedFold7}`);
    if (activeModel.speedMac) parts.push(`macOS ${activeModel.speedMac}`);
    return parts.length > 0 ? `官方测速：${parts.join(" · ")}` : "";
  })();

  return (
    <section id="benchmarks" className="section lab" aria-labelledby="benchmarks-title">
      <div className="container">
        <Reveal>
          <SectionHead
            id="benchmarks-title"
            index="04"
            latin="Measured"
            title="误差不靠形容词。"
            lead="覆盖 73 种语言、209 项基准、25 套系统。以 tinyasr 为参照，按下载体积与相对误差，看每一套系统在所选语言里的位置；点按任意模型，读到原始数字。"
          />
        </Reveal>

        <Reveal className="lab__panel" delay={80}>
          <div className="lab__controlbar">
            <div className="lab__control-group">
              <span className="lab__control-label">指标</span>
              <div className="lab__seg" role="group" aria-label="选择错误率指标">
                <button
                  type="button"
                  className={metric === "wer" ? "is-active" : ""}
                  aria-pressed={metric === "wer"}
                  onClick={() => setMetric("wer")}
                >
                  WER <small>词错误率</small>
                </button>
                <button
                  type="button"
                  className={metric === "cer" ? "is-active" : ""}
                  aria-pressed={metric === "cer"}
                  onClick={() => setMetric("cer")}
                >
                  CER <small>字错误率</small>
                </button>
              </div>
            </div>

            <div className="lab__control-group lab__control-group--lang">
              <span className="lab__control-label">语言</span>
              <button
                ref={langToggleRef}
                type="button"
                className={`lab__lang-toggle${langOpen ? " is-open" : ""}`}
                aria-expanded={langOpen}
                aria-controls="lab-lang-panel"
                onClick={() => setLangOpen((value) => !value)}
              >
                <span>{customPresetLabel}</span>
                <i aria-hidden="true" />
              </button>
            </div>

            <div className="lab__control-group lab__control-group--groups">
              <span className="lab__control-label">分组</span>
              <div className="lab__group-chips" role="group" aria-label="显示或隐藏模型分组">
                {GROUPS.map((group) => (
                  <button
                    key={group.key}
                    type="button"
                    className={`lab__group-chip lab__group-chip--${group.key}${activeGroups[group.key] ? " is-on" : ""}`}
                    aria-pressed={activeGroups[group.key]}
                    onClick={() => toggleGroup(group.key)}
                  >
                    <i aria-hidden="true" />
                    <span>{group.label}</span>
                    <small>{GROUP_COUNTS[group.key]}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {langOpen ? (
            <div className="lab__lang-panel" id="lab-lang-panel">
              <div className="lab__lang-toolbar">
                <label className="lab__lang-search">
                  <SearchIcon />
                  <span className="sr-only">搜索语言</span>
                  <input
                    type="search"
                    value={langQuery}
                    onChange={(event) => setLangQuery(event.target.value)}
                    placeholder="搜索语言、代码，例如 中文 / ja / yue"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  {langQuery ? (
                    <button
                      type="button"
                      className="lab__lang-clear"
                      onClick={() => setLangQuery("")}
                    >
                      清除
                    </button>
                  ) : null}
                </label>
                <div className="lab__lang-presets" role="group" aria-label="语言预设">
                  {PRESETS.map((preset) => {
                    const isActive =
                      preset.codes === null
                        ? selectedLangs.length === ALL_CODES.length
                        : preset.codes.length > 0 &&
                          preset.codes.length === selectedLangs.length &&
                          preset.codes.every((code) => selectedSet.has(code));
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        className={`lab__lang-preset${isActive ? " is-active" : ""}`}
                        aria-pressed={isActive}
                        onClick={() => applyPreset(preset.codes)}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredLanguages.length === 0 ? (
                <p className="lab__lang-empty">
                  没有匹配的语言。换一个关键词，或清除搜索继续选择。
                </p>
              ) : (
                <div className="lab__lang-list" role="group" aria-label="可选语言">
                  {filteredLanguages.map((lang) => {
                    const checked = selectedSet.has(lang.code);
                    return (
                      <label
                        key={lang.code}
                        className={`lab__lang-option${checked ? " is-checked" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLang(lang.code)}
                        />
                        <span className="lab__lang-check" aria-hidden="true">
                          {checked ? <CheckIcon /> : null}
                        </span>
                        <span className="lab__lang-flag" aria-hidden="true">
                          {lang.flag}
                        </span>
                        <span className="lab__lang-text">
                          <strong>{lang.zh}</strong>
                          <small>
                            {lang.code}
                            {lang.cerOnly ? " · 仅 CER" : ""}
                          </small>
                        </span>
                        <span className="lab__lang-count">{lang.benchmarks}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="lab__lang-foot">
                <span role="status">
                  已选 {selectedLangs.length} / {ALL_CODES.length} 种语言 ·
                  右侧数字为该语言的基准项数
                </span>
                <button type="button" className="lab__lang-done" onClick={() => setLangOpen(false)}>
                  收起语言面板
                </button>
              </div>
            </div>
          ) : null}

          <div className="lab__chart-layout">
            <div className="lab__chart-col">
              <div className="lab__chart-head">
                <div>
                  <span className="lab__chart-kicker">FIG. 04 / ERROR × SIZE · {metricBasis}</span>
                  <p className="lab__chart-title">
                    {selectedLangs.length === 0
                      ? "尚未选择语言"
                      : `${selectedLangs.length} 种语言 · ${visibleModels.length} 套系统 · 纵轴为相对 tinyasr 的误差倍数（对数）`}
                  </p>
                </div>
                <div className="lab__legend" aria-label="图例">
                  <span className="lab__legend-item lab__legend-item--tiny">
                    <i aria-hidden="true" />
                    tinyasr
                  </span>
                  {GROUPS.map((group) => (
                    <span
                      key={group.key}
                      className={`lab__legend-item lab__legend-item--${group.key}`}
                    >
                      <i aria-hidden="true" />
                      {group.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="lab__chart-wrap" ref={chartRef}>
                {selectedLangs.length === 0 ? (
                  <div className="lab__chart-empty">
                    <p>至少选择一种语言，才能计算各系统相对 tinyasr 的误差。</p>
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => setSelectedLangs(ALL_CODES)}
                    >
                      恢复全部 {ALL_CODES.length} 种语言
                    </button>
                  </div>
                ) : (
                  <svg
                    className="lab-map"
                    width={chartGeometry.width}
                    height={chartGeometry.height}
                    viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                    role="group"
                    aria-label={chartSummary}
                  >
                    <rect
                      className="lab-map__cloud-strip"
                      x={chartGeometry.cloudL - 6}
                      y={chartGeometry.plotT - 12}
                      width={chartGeometry.cloudR - chartGeometry.cloudL + 14}
                      height={chartGeometry.plotB - chartGeometry.plotT + 24}
                      rx="3"
                    />
                    <text
                      className="lab-map__cloud-title"
                      x={(chartGeometry.cloudL + chartGeometry.cloudR) / 2}
                      y={chartGeometry.plotT - 20}
                      textAnchor="middle"
                    >
                      {chartGeometry.narrow ? "云端 API" : "云端 API · 无下载体积"}
                    </text>

                    {yExponents.map((exp) => {
                      const y = yFor(exp);
                      return (
                        <g key={`y-${exp}`}>
                          <line
                            className={`lab-map__gridline${exp === 0 ? " is-baseline" : ""}`}
                            x1={chartGeometry.plotL}
                            x2={chartGeometry.cloudR}
                            y1={y}
                            y2={y}
                          />
                          <text
                            className={`lab-map__ytick${exp === 0 ? " is-baseline" : ""}`}
                            x={chartGeometry.plotL - (chartGeometry.narrow ? 7 : 10)}
                            y={y + 3.5}
                            textAnchor="end"
                          >
                            {chartGeometry.narrow
                              ? ratioGlyph(exp)
                              : exp === 0
                                ? "1× 基准"
                                : `${ratioGlyph(exp)} 误差`}
                          </text>
                        </g>
                      );
                    })}

                    {xTicks.map((tick) => {
                      const x = xForSize(tick.mib);
                      return (
                        <g key={`x-${tick.mib}`}>
                          <line
                            className="lab-map__gridline lab-map__gridline--v"
                            x1={x}
                            x2={x}
                            y1={chartGeometry.plotT}
                            y2={chartGeometry.plotB}
                          />
                          <line
                            className="lab-map__tickline"
                            x1={x}
                            x2={x}
                            y1={chartGeometry.plotB}
                            y2={chartGeometry.plotB + 5}
                          />
                          <text
                            className="lab-map__xtick"
                            x={x}
                            y={chartGeometry.plotB + 20}
                            textAnchor={
                              tick.mib === X_MIN ? "start" : tick.mib === X_MAX ? "end" : "middle"
                            }
                          >
                            {tick.label}
                          </text>
                        </g>
                      );
                    })}

                    <text
                      className="lab-map__axis-label"
                      x={(chartGeometry.plotL + chartGeometry.plotR) / 2}
                      y={chartGeometry.height - 14}
                      textAnchor="middle"
                    >
                      {chartGeometry.narrow ? "下载体积（对数刻度）" : "模型下载体积 · 对数刻度"}
                    </text>

                    {chartPoints.map(({ model, stat, x, y }) => {
                      const isTiny = model.id === "tinyasr";
                      const isActive = activeModel.id === model.id;
                      const isPinned = pinnedId === model.id;
                      const groupClass = isTiny ? "tiny" : model.group;
                      const radius = isTiny ? 9 : 5.2;
                      const labelOnLeft =
                        !isTiny &&
                        (model.group === "cloud"
                          ? true
                          : x >
                            chartGeometry.plotL +
                              (chartGeometry.plotR - chartGeometry.plotL) * 0.7);
                      const aria = isTiny
                        ? `tinyasr，基准参照，${stat?.shared ?? 0} 项所选基准，平均 ${formatError(stat?.avg ?? null)}%`
                        : stat?.median !== null && stat?.median !== undefined
                          ? `${model.name}，${GROUP_LABEL[model.group]}，共享 ${stat.shared} 项，误差中位数为 tinyasr 的 ${formatRatio(stat.median)}`
                          : `${model.name}，当前所选语言下没有共享基准`;
                      const showLabel = (isActive && !isTiny) || isTiny;
                      const labelX = isTiny ? 15 : labelOnLeft ? -11 : 11;
                      const anchor = isTiny || !labelOnLeft ? "start" : "end";
                      return (
                        <g
                          key={model.id}
                          className={`lab-map__pt lab-map__pt--${groupClass}${isActive ? " is-active" : ""}${isPinned ? " is-pinned" : ""}${isTiny ? " is-tiny" : ""}`}
                          style={{ transform: `translate(${x}px, ${y}px)` }}
                          tabIndex={0}
                          role="button"
                          aria-pressed={isPinned}
                          aria-label={aria}
                          onPointerEnter={() => setHoverId(model.id)}
                          onPointerLeave={() => setHoverId(null)}
                          onFocus={() => setHoverId(model.id)}
                          onBlur={() => setHoverId(null)}
                          onClick={() => setPinnedId(model.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setPinnedId(model.id);
                            }
                          }}
                        >
                          <circle className="lab-map__hit" r={16} />
                          {isActive ? <circle className="lab-map__ring" r={radius + 6} /> : null}
                          <circle className="lab-map__dot" r={radius} />
                          {isTiny ? <circle className="lab-map__core" r={2.2} /> : null}
                          {showLabel ? (
                            <text
                              className={`lab-map__tag${isTiny ? " lab-map__tag--tiny" : ""}`}
                              x={labelX}
                              y={isTiny ? 4 : -10}
                              textAnchor={anchor}
                            >
                              {isTiny ? "tinyasr" : model.name}
                            </text>
                          ) : null}
                          {isTiny && chartGeometry.width >= 640 ? (
                            <text className="lab-map__tag-sub" x={15} y={20}>
                              ~34 MB · 75 种语言
                            </text>
                          ) : null}
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>

              <div className="lab__readout">
                <div className="lab__readout-head">
                  <span
                    className={`lab__dot lab__dot--${activeModel.id === "tinyasr" ? "tiny" : activeModel.group}`}
                    aria-hidden="true"
                  />
                  <div className="lab__readout-title">
                    <span className="lab__readout-kicker">
                      {activeModel.id === "tinyasr"
                        ? "REFERENCE / 基准参照"
                        : `${activeModel.group === "cloud" ? "CLOUD API" : activeModel.group === "oss" ? "OPEN WEIGHTS" : "ON-DEVICE"} / ${GROUP_LABEL[activeModel.group]}`}
                    </span>
                    <h3>{activeModel.name}</h3>
                  </div>
                  <button
                    type="button"
                    className={`lab__pin${pinnedId === activeModel.id ? " is-pinned" : ""}`}
                    onClick={() => setPinnedId(activeModel.id)}
                    disabled={pinnedId === activeModel.id}
                  >
                    {pinnedId === activeModel.id ? "已固定" : "固定读数"}
                  </button>
                </div>
                <dl className="lab__readout-grid">
                  <div>
                    <dt>{metricBasis} 均值 · 所选</dt>
                    <dd>
                      {formatError(activeStat?.avg ?? null)}
                      <small>% · {activeStat?.shared ?? 0} 项</small>
                    </dd>
                  </div>
                  <div>
                    <dt>相对 tinyasr</dt>
                    <dd className="lab__readout-ratio">{ratioSummary}</dd>
                  </div>
                  <div>
                    <dt>体积 / 参数</dt>
                    <dd>
                      {activeModel.size}
                      <small>
                        {activeModel.params && activeModel.params !== "?"
                          ? ` · ${activeModel.params}`
                          : ""}
                      </small>
                    </dd>
                  </div>
                  <div>
                    <dt>官方全量均值</dt>
                    <dd>
                      {activeModel.avg[metric].toFixed(2)}
                      <small>
                        % · {activeModel.avg.count} 项
                        {activeModel.avg.count < DATA.meta.benchmarks
                          ? ` / ${DATA.meta.benchmarks}`
                          : ""}
                      </small>
                    </dd>
                  </div>
                </dl>
                <p className="lab__readout-note">
                  {activeModel.id === "tinyasr"
                    ? `参考模型：约 34 MB、~60M 参数，覆盖 75 种语言与文字变体。所选 ${activeStat?.shared ?? 0} 项基准的 ${metricBasis} 均值为 ${formatError(activeStat?.avg ?? null)}%。`
                    : activeStat?.median === null || activeStat?.median === undefined
                      ? "当前所选语言下没有与 tinyasr 的共同基准；调整语言选择，或在下方逐项底稿中切换对比对象查看覆盖情况。"
                      : `在 ${activeStat.shared} 项共享基准上，${metricBasis} 中位数为 tinyasr 的 ${formatRatio(activeStat.median)}；官方全量覆盖 ${activeModel.avg.count} / ${DATA.meta.benchmarks} 项，跨系统比较时请留意覆盖范围。`}
                  {speedNote ? ` ${speedNote}。` : ""}
                </p>
              </div>

              <div className="lab__chart-foot">
                <p className="lab__source">
                  读数方法：在所选语言下，只取 tinyasr 与该系统都有分数的基准，计算 log2(误差 ÷
                  tinyasr 误差)
                  后取中位数；纵轴为相对误差倍数，越低越准，横轴为模型下载体积的对数刻度。数据来自
                  官方完整基准页，共 73 种语言、209 项，每项至多 400 条 clip； Speed 行以 Fold7
                  上完整 beam=4 的 {DATA.meta.clips.toLocaleString("en-US")} 条 clip 测得 38.7×
                  实时倍率。最后更新 {DATA.meta.updated}。
                </p>
                <p className="lab__source lab__source--note">
                  中文、日语、粤语、韩语、泰语、老挝语、缅甸语、高棉语共 8 种语言官方仅以 CER
                  报告；各系统覆盖的基准数量不同，下方逐项底稿可查看每一行的真实读数。
                  <a
                    className="text-link"
                    href={SITE.upstreamBenchmark}
                    target="_blank"
                    rel="noreferrer"
                  >
                    打开官方完整基准页
                    <span className="sr-only">（在新标签页打开）</span>
                  </a>
                </p>
              </div>
            </div>

            <aside className="lab__ledger" aria-label="模型读数列表">
              <div className="lab__ledger-head">
                <span className="lab__ledger-kicker">MODEL READOUT / 模型读数</span>
                <p>相对误差中位数，从低到高；点选可固定读数。</p>
              </div>
              <ul className="lab__ledger-list">
                {ledgerModels.map((model) => {
                  const stat = stats.get(model.id);
                  const isTiny = model.id === "tinyasr";
                  const isActive = activeModel.id === model.id;
                  const isPinned = pinnedId === model.id;
                  const ratioText = isTiny
                    ? "基准"
                    : stat?.median !== null && stat?.median !== undefined
                      ? formatRatio(stat.median)
                      : "—";
                  return (
                    <li key={model.id}>
                      <button
                        type="button"
                        className={`lab__ledger-row${isActive ? " is-active" : ""}${isPinned ? " is-pinned" : ""}`}
                        aria-pressed={isPinned}
                        onPointerEnter={() => setHoverId(model.id)}
                        onPointerLeave={() => setHoverId(null)}
                        onFocus={() => setHoverId(model.id)}
                        onBlur={() => setHoverId(null)}
                        onClick={() => setPinnedId(model.id)}
                      >
                        <span
                          className={`lab__dot lab__dot--${isTiny ? "tiny" : model.group}`}
                          aria-hidden="true"
                        />
                        <span className="lab__ledger-name">{model.name}</span>
                        <span className="lab__ledger-ratio">{ratioText}</span>
                        <span className="lab__ledger-n">{stat?.shared ?? 0} 项</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="lab__ledger-hint">
                全部 {ledgerModels.length} 套系统 · 列表可滚动 · 点按任意一行更新模型读数
              </p>
            </aside>
          </div>
        </Reveal>

        <Reveal className="lab__ledger-panel" delay={120}>
          <div className="lab__table-head">
            <div>
              <span className="eyebrow eyebrow--bare">LEDGER / 逐项底稿</span>
              <h3>209 项基准，逐行可查。</h3>
            </div>
            <p>
              每行是一项语言基准，以 tinyasr 为参照对照最佳对手，或指定任意一套系统。数值为错误率
              %，越低越好；加粗者为该项更低的一方。
            </p>
          </div>

          <div className="lab__table-controls">
            <div className="lab__table-filter" role="group" aria-label="按数据集筛选">
              {DATASET_FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`lab__table-tab${datasetFilter === item.key ? " is-active" : ""}`}
                  aria-pressed={datasetFilter === item.key}
                  onClick={() => setDatasetFilter(item.key)}
                >
                  {item.label}
                  <small>{item.count}</small>
                </button>
              ))}
            </div>

            <label className="lab__table-search">
              <SearchIcon />
              <span className="sr-only">搜索基准项</span>
              <input
                type="search"
                value={tableQuery}
                onChange={(event) => setTableQuery(event.target.value)}
                placeholder="搜索语言、数据集或代码"
                autoComplete="off"
                spellCheck={false}
              />
              {tableQuery ? (
                <button type="button" onClick={() => setTableQuery("")}>
                  清除
                </button>
              ) : null}
            </label>

            <label className="lab__table-compare">
              <span>对比对象</span>
              <select value={compareId} onChange={(event) => setCompareId(event.target.value)}>
                <option value="best">最佳对手</option>
                {GROUPS.map((group) => (
                  <optgroup key={group.key} label={group.label}>
                    {DATA.models
                      .filter((model) => model.group === group.key && model.id !== "tinyasr")
                      .map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>

          <p className="lab__table-status" role="status" aria-live="polite">
            显示 {visibleEntries.length} / {tableEntries.length} 项
            {selectedLangs.length !== ALL_CODES.length
              ? `（所选 ${selectedLangs.length} 种语言下的 ${tableEntries.length} 项）`
              : tableEntries.length !== DATA.meta.benchmarks
                ? `（全部 ${DATA.meta.benchmarks} 项中筛选）`
                : ""}
            {compareId === "best"
              ? " · 对手为该项错误率最低的系统"
              : ` · 对比对象：${compareLabel}`}
          </p>

          {tableEntries.length === 0 ? (
            <div className="lab__table-empty">
              <p>
                {selectedLangs.length === 0
                  ? "请先选择至少一种语言，逐项底稿会随语言选择同步更新。"
                  : "没有匹配当前筛选的基准项。"}
              </p>
              <button type="button" className="text-link" onClick={resetTable}>
                {selectedLangs.length === 0
                  ? `恢复全部 ${ALL_CODES.length} 种语言`
                  : "重置搜索与筛选"}
              </button>
            </div>
          ) : (
            <>
              <div className="lab__table-wrap">
                <table className="lab-table">
                  <caption className="sr-only">
                    tinyasr 与{compareLabel}在所选基准项上的错误率对照
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">语言</th>
                      <th scope="col">数据集</th>
                      <th scope="col" className="is-num">
                        tinyasr <small>{metricBasis} %</small>
                      </th>
                      <th scope="col" className="is-num">
                        {compareLabel} <small>{metricBasis} %</small>
                      </th>
                      <th scope="col" className="is-num">
                        对手 ÷ tinyasr
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleEntries.map(({ row, lang, tiny, opponent, ratio }) => {
                      const tinyBest = opponent === null || tiny <= opponent.value;
                      const oppBest = opponent !== null && opponent.value < tiny;
                      return (
                        <tr key={`${row.lang}-${row.dataset}`}>
                          <th scope="row" className="lab-table__lang">
                            <span className="lab-table__flag" aria-hidden="true">
                              {lang.flag}
                            </span>
                            <span>
                              <strong>{lang.zh}</strong>
                              <small>
                                {lang.code}
                                {lang.cerOnly ? " · 仅 CER" : ""}
                              </small>
                            </span>
                          </th>
                          <td className="lab-table__dataset">
                            <DatasetTag row={row} />
                            <small>{row.clips} 条 clip</small>
                          </td>
                          <td className={`is-num lab-table__num${tinyBest ? " is-best" : ""}`}>
                            {tiny.toFixed(2)}
                          </td>
                          <td className={`is-num lab-table__num${oppBest ? " is-best" : ""}`}>
                            {opponent ? (
                              <>
                                <span className="lab-table__opp">
                                  {opponent.name}
                                  {compareId === "best" ? <em>最佳</em> : null}
                                </span>
                                <span>{opponent.value.toFixed(2)}</span>
                              </>
                            ) : (
                              <span className="lab-table__na">未报告</span>
                            )}
                          </td>
                          <td className="is-num lab-table__ratio">
                            {ratio === null ? (
                              <span className="lab-table__na">—</span>
                            ) : (
                              <span
                                className={
                                  ratio < 0.995 ? "is-opp" : ratio > 1.005 ? "is-tiny" : "is-even"
                                }
                              >
                                {ratio >= 10 ? `${ratio.toFixed(1)}×` : `${ratio.toFixed(2)}×`}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="lab-cards" aria-label="基准项列表">
                {visibleEntries.map(({ row, lang, tiny, opponent, ratio }) => {
                  const tinyBest = opponent === null || tiny <= opponent.value;
                  const oppBest = opponent !== null && opponent.value < tiny;
                  return (
                    <li key={`${row.lang}-${row.dataset}`} className="lab-card">
                      <div className="lab-card__head">
                        <div className="lab-card__lang">
                          <span aria-hidden="true">{lang.flag}</span>
                          <div>
                            <strong>{lang.zh}</strong>
                            <small>
                              {lang.code}
                              {lang.cerOnly ? " · 仅 CER" : ""}
                            </small>
                          </div>
                        </div>
                        <div className="lab-card__dataset">
                          <DatasetTag row={row} />
                          <small>{row.clips} 条 clip</small>
                        </div>
                      </div>
                      <div className="lab-card__scores">
                        <div className={`lab-card__score${tinyBest ? " is-best" : ""}`}>
                          <span>tinyasr</span>
                          <strong>{tiny.toFixed(2)}</strong>
                          <small>{metricBasis} %</small>
                        </div>
                        <div className={`lab-card__score${oppBest ? " is-best" : ""}`}>
                          <span>
                            {opponent ? (
                              <>
                                {opponent.name}
                                {compareId === "best" ? <em>最佳</em> : null}
                              </>
                            ) : (
                              compareLabel
                            )}
                          </span>
                          <strong>{opponent ? opponent.value.toFixed(2) : "—"}</strong>
                          <small>{opponent ? `${metricBasis} %` : "未报告"}</small>
                        </div>
                        <div className="lab-card__ratio">
                          <span>对手 ÷ tinyasr</span>
                          <strong>
                            {ratio === null
                              ? "—"
                              : ratio >= 10
                                ? `${ratio.toFixed(1)}×`
                                : `${ratio.toFixed(2)}×`}
                          </strong>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="lab__table-foot">
                <span className="mono-note">
                  已显示 {visibleEntries.length} / {tableEntries.length} 项
                  {visibleEntries.length === tableEntries.length ? " · 全部显示" : ""}
                </span>
                {visibleEntries.length < tableEntries.length ? (
                  <div className="lab__table-actions">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={() => setTableVisible((value) => value + TABLE_STEP)}
                    >
                      再显示 {Math.min(TABLE_STEP, tableEntries.length - visibleEntries.length)} 项
                    </button>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setTableVisible(tableEntries.length)}
                    >
                      展开全部 {tableEntries.length} 项
                    </button>
                  </div>
                ) : tableEntries.length > TABLE_STEP ? (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setTableVisible(TABLE_STEP)}
                  >
                    收起列表
                  </button>
                ) : null}
              </div>
            </>
          )}

          <p className="lab__table-note">
            最后一列 = 对手错误率 ÷ tinyasr 错误率：小于 1× 表示对手更低，大于 1× 表示 tinyasr
            更低。中文、日语、粤语等 8 种语言在官方基准中只报告 CER，切换 WER / CER
            时这些行显示同一数值。没有某语言结果的系统以「未报告」标示。
          </p>
        </Reveal>
      </div>
    </section>
  );
}

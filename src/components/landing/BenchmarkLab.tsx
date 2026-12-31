import { useMemo, useState } from "react";
import rawBenchmarks from "../../data/benchmarks.json";
import { SITE } from "../../data/site";
import { Reveal } from "../ui/Reveal";
import { SectionHead } from "../ui/SectionHead";

type Metric = "wer" | "cer";
type DatasetKey = "fleurs" | "cv17";
type SystemKey = "tinyasr" | "mlkit" | "appleSpeech" | "appleDict";
type Cell = { v: string; best: boolean };
type Row = {
  language: string;
  zh: string;
  size: string;
  fleurs: Record<SystemKey, Cell>;
  cv17: Record<SystemKey, Cell>;
};

const ROWS = rawBenchmarks as Row[];

const SYSTEMS: Array<{ key: SystemKey; label: string; className: string }> = [
  { key: "tinyasr", label: "tinyasr", className: "tiny" },
  { key: "appleSpeech", label: "Apple Speech", className: "apple" },
  { key: "mlkit", label: "MLKit", className: "mlkit" },
  { key: "appleDict", label: "Apple Dict", className: "dict" },
];

const CN_ROWS = ROWS.filter((row) =>
  ["Chinese (Simplified)", "Chinese (Traditional)", "Cantonese"].includes(row.language),
);

function parseMetric(cell: Cell, metric: Metric): number | null {
  if (!cell || cell.v === "—") return null;
  const parts = cell.v.split("/").map((part) => Number.parseFloat(part.trim()));
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n))) return null;
  const value = metric === "wer" ? parts[0] : parts[1];
  return Number.isNaN(value) ? null : value;
}

function formatTick(value: number): string {
  return Number(value.toFixed(1)).toString();
}

export function BenchmarkLab() {
  const [dataset, setDataset] = useState<DatasetKey>("fleurs");
  const [metric, setMetric] = useState<Metric>("wer");
  const [expanded, setExpanded] = useState(false);

  const rows = useMemo(() => {
    const list = ROWS.map((row) => {
      const raw = row[dataset];
      const values: Record<SystemKey, number | null> = {
        tinyasr: parseMetric(raw.tinyasr, metric),
        mlkit: parseMetric(raw.mlkit, metric),
        appleSpeech: parseMetric(raw.appleSpeech, metric),
        appleDict: parseMetric(raw.appleDict, metric),
      };
      return { row, values };
    }).filter((item) => item.values.tinyasr !== null);

    list.sort((a, b) => (a.values.tinyasr ?? 999) - (b.values.tinyasr ?? 999));

    // Scale around tinyasr's typical error band so small differences stay legible;
    // rare competitor outliers are capped with a visible break notch and exact label.
    const tinySorted = list.map((item) => item.values.tinyasr as number).sort((a, b) => a - b);
    const p75 = tinySorted[Math.floor(tinySorted.length * 0.75)] ?? 10;
    const step = metric === "wer" ? 20 : 10;
    const max = Math.max(step * 2, Math.ceil((p75 * 2.2) / step) * step);

    return { list, max };
  }, [dataset, metric]);

  const visible = expanded ? rows.list : rows.list.slice(0, 12);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => formatTick(rows.max * ratio));
  const hasOutlier = visible.some(({ values }) =>
    SYSTEMS.some((system) => {
      const v = values[system.key];
      return v !== null && v > rows.max;
    }),
  );

  return (
    <section id="benchmarks" className="section lab" aria-labelledby="benchmarks-title">
      <div className="container">
        <Reveal>
          <SectionHead
            id="benchmarks-title"
            index="04"
            latin="Measured"
            title="误差不靠形容词。"
            lead="在 FLEURS 与 Common Voice 17 上，与 MLKit、Apple Speech、Apple Dict 正面比较。切换数据集与指标，直接读每一行数字；数值越低越好。"
          />
        </Reveal>

        <Reveal className="lab__panel" delay={80}>
          <div className="lab__controlbar">
            <div className="lab__control-group">
              <span className="lab__control-label">数据集</span>
              <div className="lab__seg" role="group" aria-label="选择基准数据集">
                <button
                  type="button"
                  className={dataset === "fleurs" ? "is-active" : ""}
                  aria-pressed={dataset === "fleurs"}
                  onClick={() => setDataset("fleurs")}
                >
                  FLEURS
                </button>
                <button
                  type="button"
                  className={dataset === "cv17" ? "is-active" : ""}
                  aria-pressed={dataset === "cv17"}
                  onClick={() => setDataset("cv17")}
                >
                  Common Voice 17
                </button>
              </div>
            </div>

            <div className="lab__control-group">
              <span className="lab__control-label">指标</span>
              <div className="lab__seg" role="group" aria-label="选择指标">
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

            <div className="lab__legend" aria-label="图例">
              {SYSTEMS.map((system) => (
                <span
                  key={system.key}
                  className={`lab__legend-item lab__legend-item--${system.className}`}
                >
                  <i aria-hidden="true" />
                  {system.label}
                </span>
              ))}
            </div>
          </div>

          <div className="lab__body">
            <aside className="lab__focus">
              <div className="lab__focus-head">
                <span className="eyebrow eyebrow--bare">FOCUS / 中文与粤语</span>
                <span className="mono-note">原表单指标</span>
              </div>
              <table className="lab__cn-table">
                <caption className="sr-only">
                  {dataset === "fleurs" ? "FLEURS" : "Common Voice 17"} 上中文与粤语的原表单指标
                </caption>
                <thead>
                  <tr>
                    <th scope="col">语言</th>
                    <th scope="col">tinyasr</th>
                    <th scope="col">
                      Apple <span>Speech</span>
                    </th>
                    <th scope="col">MLKit</th>
                  </tr>
                </thead>
                <tbody>
                  {CN_ROWS.map((row) => (
                    <tr key={row.language}>
                      <th scope="row">{row.zh}</th>
                      <td className={row[dataset].tinyasr.best ? "is-best" : ""}>
                        {row[dataset].tinyasr.v}
                      </td>
                      <td>{row[dataset].appleSpeech.v}</td>
                      <td>{row[dataset].mlkit.v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="lab__focus-note">
                原表对中文、粤语等语言只列单指标，此处按原样呈现，不与右侧 WER / CER
                混排；「—」表示原表未报告。
              </p>
              <a
                className="lab__focus-link text-link"
                href={SITE.upstreamBenchmark}
                target="_blank"
                rel="noreferrer"
              >
                打开完整基准页
                <span className="sr-only">（新标签页打开）</span>
              </a>
            </aside>

            <div className="lab__chart-wrap">
              <div className="lab__chart-head">
                <div className="lab__chart-heading">
                  <span className="lab__chart-kicker">
                    {dataset === "fleurs" ? "FLEURS" : "Common Voice 17"} · {metric.toUpperCase()}
                  </span>
                  <p className="lab__chart-title">
                    共 {rows.list.length} 种报告当前指标的语言 · 当前显示 {visible.length} 种 · 按
                    tinyasr 升序
                  </p>
                </div>
                <div className="lab__axis" aria-hidden="true">
                  {ticks.map((tick, index) => (
                    <span
                      key={`${tick}-${index}`}
                      style={{
                        left: `${(index / (ticks.length - 1)) * 100}%`,
                        transform:
                          index === 0
                            ? "none"
                            : index === ticks.length - 1
                              ? "translateX(-100%)"
                              : "translateX(-50%)",
                      }}
                    >
                      {tick}
                    </span>
                  ))}
                </div>
              </div>

              <div className="lab__rows">
                {visible.map(({ row, values }) => {
                  const summary = SYSTEMS.map(
                    (system) =>
                      `${system.label} ${values[system.key] === null ? "未报告" : values[system.key]!.toFixed(1)}`,
                  ).join("，");
                  return (
                    <article key={row.language} className="lab__row">
                      <div className="lab__row-head">
                        <h3 className="lab__row-name">
                          {row.zh}
                          <span>{row.size}</span>
                        </h3>
                        <span className="lab__row-en">{row.language}</span>
                      </div>
                      <div className="lab__plot">
                        <div className="lab__gridlines" aria-hidden="true">
                          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
                            <span
                              key={ratio}
                              className="lab__gridline"
                              style={{ left: `${ratio * 100}%` }}
                            />
                          ))}
                        </div>
                        <div
                          className="lab__bars"
                          role="img"
                          aria-label={`${row.zh}（越低越好）：${summary}`}
                        >
                          {SYSTEMS.map((system) => {
                            const value = values[system.key];
                            const ratio =
                              value === null ? 0 : Math.min(1, Math.max(0.004, value / rows.max));
                            const over = value !== null && value > rows.max;
                            return (
                              <div
                                key={system.key}
                                className={`lab__bar-item lab__bar-item--${system.className}`}
                                title={`${system.label}：${value === null ? "未报告" : `${value.toFixed(1)}${over ? `（超出当前刻度 ${rows.max}）` : ""}`}`}
                              >
                                <span className={`lab__bar-track${over ? " is-over" : ""}`}>
                                  <span
                                    className="lab__bar-fill"
                                    style={{ width: `${(ratio * 100).toFixed(2)}%` }}
                                  />
                                </span>
                                <span className="lab__bar-val">
                                  {value === null ? "—" : value.toFixed(1)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="lab__chart-foot">
                {rows.list.length > 12 ? (
                  <button
                    type="button"
                    className="button button--ghost button--small lab__more"
                    onClick={() => setExpanded((value) => !value)}
                    aria-expanded={expanded}
                  >
                    {expanded ? "收起列表" : `展开全部 ${rows.list.length} 种语言`}
                  </button>
                ) : (
                  <span className="mono-note">已显示全部语言</span>
                )}
                <p className="lab__source">
                  数据整理自 tinyasr 官方基准表的 FLEURS 与 Common Voice 17
                  结果；未报告所选指标的系统以 — 标示。
                  {hasOutlier
                    ? ` 条形端头斜纹表示数值超出当前刻度上限（${rows.max}%），真实数值以右侧标签为准。`
                    : ""}
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

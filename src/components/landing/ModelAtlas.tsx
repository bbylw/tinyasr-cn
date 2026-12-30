import { useMemo, useState } from "react";
import { MODELS, MODEL_STATS, REGIONS, langLabel, type ModelInfo } from "../../data/models";
import { Reveal } from "../ui/Reveal";
import { SectionHead } from "../ui/SectionHead";

const SORTED_MODELS = [...MODELS].sort((a, b) => {
  if (a.file === "zh.tzf") return -1;
  if (b.file === "zh.tzf") return 1;
  return 0;
});

const COLLAPSED_COUNT = 8;

function matchesModel(model: ModelInfo, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (model.zhName.toLowerCase().includes(q)) return true;
  if (model.name.toLowerCase().includes(q)) return true;
  if (model.file.toLowerCase().includes(q)) return true;
  if (model.region.toLowerCase().includes(q)) return true;
  return model.langs.some(
    (code) => code.toLowerCase().includes(q) || langLabel(code).toLowerCase().includes(q),
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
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

export function ModelAtlas() {
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<(typeof REGIONS)[number]>("全部");
  const [openFile, setOpenFile] = useState<string | null>("zh.tzf");
  const [expanded, setExpanded] = useState(false);

  const filtered = useMemo(() => {
    return SORTED_MODELS.filter((model) => {
      const inRegion = region === "全部" || model.region === region;
      return inRegion && matchesModel(model, query);
    });
  }, [query, region]);

  const searching = query.trim().length > 0;
  const visible = searching || expanded ? filtered : filtered.slice(0, COLLAPSED_COUNT);
  const canExpand = !searching && filtered.length > COLLAPSED_COUNT;

  const reset = () => {
    setQuery("");
    setRegion("全部");
    setExpanded(false);
  };

  return (
    <section id="models" className="section atlas" aria-labelledby="models-title">
      <div className="container">
        <Reveal>
          <SectionHead
            id="models-title"
            index="03"
            latin="Model Atlas"
            title={"三十七个包，\n装下七十五种语言。"}
            lead="按语系与书写系统打包的 INT4 量化模型，每个约 30–38 MiB。搜索语言、代码或名称，展开查看同一个模型包覆盖的全部语言与文字变体。"
          />
        </Reveal>

        <Reveal className="atlas__summary" delay={60}>
          <div className="atlas__stat">
            <strong>{MODEL_STATS.bundles}</strong>
            <span>个按需模型包</span>
          </div>
          <div className="atlas__stat">
            <strong>{MODEL_STATS.codes}</strong>
            <span>个语言 / 文字代码</span>
          </div>
          <div className="atlas__stat">
            <strong>
              {MODEL_STATS.minMb.toFixed(1)}–{MODEL_STATS.maxMb.toFixed(1)}
            </strong>
            <span>MB · gzip 单包体积</span>
          </div>
          <div className="atlas__stat atlas__stat--note">
            <span>
              tinylid 语种识别另计 78
              种；清单按下述浏览器演示可加载的语言组合列出，包含方言和文字变体。
            </span>
          </div>
        </Reveal>

        <Reveal className="atlas__controls" delay={100}>
          <label className="atlas__search">
            <span className="atlas__search-icon">
              <SearchIcon />
            </span>
            <span className="sr-only">搜索模型或语言</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索语言、代码或名称，例如 粤语 / ja / khmer"
              autoComplete="off"
              spellCheck={false}
            />
            {searching ? (
              <button
                type="button"
                className="atlas__clear"
                onClick={() => setQuery("")}
                aria-label="清除搜索"
              >
                清除
              </button>
            ) : null}
          </label>

          <div className="atlas__filters" role="group" aria-label="按区域筛选模型">
            {REGIONS.map((item) => {
              const count =
                item === "全部" ? MODELS.length : MODELS.filter((m) => m.region === item).length;
              return (
                <button
                  key={item}
                  type="button"
                  className={`atlas__filter${region === item ? " is-active" : ""}`}
                  aria-pressed={region === item}
                  onClick={() => setRegion(item)}
                >
                  {item}
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        </Reveal>

        <Reveal className="atlas__ledger" delay={140} threshold={0.02}>
          <div className="atlas__ledger-head" aria-hidden="true">
            <span>№</span>
            <span>模型包 / 中文名称</span>
            <span>区域</span>
            <span>体积</span>
            <span />
          </div>

          <p className="atlas__count" role="status" aria-live="polite">
            显示 {visible.length} / {filtered.length} 个模型包
            {searching ? ` · 匹配「${query.trim()}」` : ""}
          </p>

          {filtered.length === 0 ? (
            <div className="atlas__empty">
              <p>没有找到匹配的语言或模型。</p>
              <button type="button" className="text-link" onClick={reset}>
                重置搜索与筛选
              </button>
            </div>
          ) : (
            <>
              <ul className="atlas__list">
                {visible.map((model, index) => {
                  const isOpen = searching || openFile === model.file;
                  const panelId = `model-panel-${model.file.replace(/[^a-z0-9]/gi, "-")}`;
                  return (
                    <li key={model.file} className={`atlas__row${isOpen ? " is-open" : ""}`}>
                      <button
                        type="button"
                        className="atlas__row-button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => {
                          if (!searching) setOpenFile(isOpen ? null : model.file);
                        }}
                      >
                        <span className="atlas__row-index">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="atlas__row-main">
                          <span className="atlas__row-name">{model.zhName}</span>
                          <span className="atlas__row-file">
                            {model.file}
                            {model.file === "zh.tzf" ? <em>中文优先</em> : null}
                          </span>
                        </span>
                        <span className="atlas__row-region">{model.region}</span>
                        <span className="atlas__row-size">
                          {model.mb.toFixed(1)} <small>MB</small>
                        </span>
                        <span className="atlas__row-toggle" aria-hidden="true">
                          <i />
                          <i />
                        </span>
                      </button>
                      <div className="atlas__row-detail" id={panelId} hidden={!isOpen}>
                        <div className="atlas__row-detail-inner">
                          <div className="atlas__langs">
                            {model.langs.map((code, i) => (
                              <span key={`${code}-${i}`} className="atlas__lang">
                                <span>{langLabel(code)}</span>
                                <code>{code}</code>
                              </span>
                            ))}
                          </div>
                          <p className="atlas__row-meta">
                            覆盖 {model.langs.length} 个语言 / 文字代码 · INT4 量化 ·
                            {model.file === "zh.tzf"
                              ? " 同一段音频可输出简体与繁体"
                              : ` 原始标注：${model.name}`}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="atlas__ledger-foot">
                {canExpand ? (
                  <button
                    type="button"
                    className="button button--ghost button--small atlas__more"
                    onClick={() => setExpanded((value) => !value)}
                    aria-expanded={expanded}
                  >
                    {expanded ? "收起列表" : `展开全部 ${filtered.length} 个模型包`}
                  </button>
                ) : (
                  <span className="mono-note">
                    {searching
                      ? `匹配 ${filtered.length} 个模型包`
                      : `已显示全部 ${filtered.length} 个模型包`}
                  </span>
                )}
                {expanded || searching ? null : (
                  <p className="atlas__foot-note">
                    其余 {filtered.length - visible.length}{" "}
                    个模型包可按区域筛选，或通过上述搜索直接定位。
                  </p>
                )}
              </div>
            </>
          )}
        </Reveal>
      </div>
    </section>
  );
}

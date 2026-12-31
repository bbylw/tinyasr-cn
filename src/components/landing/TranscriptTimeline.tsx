import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Word = { text: string; start: number; end: number; latin?: boolean };

const WORDS: Word[] = [
  { text: "把", start: 0.2, end: 0.42 },
  { text: "三十", start: 0.42, end: 0.78 },
  { text: "兆", start: 0.78, end: 1.04 },
  { text: "的", start: 1.04, end: 1.22 },
  { text: "模型，", start: 1.22, end: 1.68 },
  { text: "放进", start: 1.92, end: 2.3 },
  { text: "任何", start: 2.3, end: 2.66 },
  { text: "一台", start: 2.66, end: 3.02 },
  { text: "设备。", start: 3.02, end: 3.56 },
  { text: "Seventy-five", start: 3.92, end: 4.62, latin: true },
  { text: "languages,", start: 4.62, end: 5.34, latin: true },
  { text: "offline.", start: 5.34, end: 6.1, latin: true },
];

const DURATION = 6.5;

const WAVE_PATH = (() => {
  let seed = 20261231;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const segments: string[] = [];
  const count = 112;
  for (let i = 0; i < count; i += 1) {
    const x = 8 + (i / (count - 1)) * 784;
    const t = i / (count - 1);
    const speaking = Math.pow(Math.sin(t * Math.PI), 0.55);
    const pauses =
      1 -
      0.78 * Math.exp(-Math.pow((t - 0.235) / 0.018, 2)) -
      0.85 * Math.exp(-Math.pow((t - 0.565) / 0.02, 2)) -
      0.6 * Math.exp(-Math.pow((t - 0.37) / 0.02, 2));
    const syllable = 0.52 + 0.48 * Math.abs(Math.sin(t * 23 + rand() * 2.2));
    const height = Math.max(3, speaking * pauses * syllable * (22 + rand() * 58));
    segments.push(`M${x.toFixed(1)} ${(60 - height).toFixed(1)}V${(60 + height).toFixed(1)}`);
  }
  return segments.join("");
})();

function formatTime(value: number) {
  return `00:${value.toFixed(2).padStart(5, "0")}`;
}

function WaveSvg({ tone }: { tone: "base" | "active" }) {
  return (
    <svg
      className={`recorder__wave-svg recorder__wave-svg--${tone}`}
      viewBox="0 0 800 120"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={WAVE_PATH} />
    </svg>
  );
}

export function TranscriptTimeline() {
  const [time, setTime] = useState(1.42);
  const [playing, setPlaying] = useState(false);
  const timeRef = useRef(time);
  const frameRef = useRef(0);
  const lastRef = useRef(0);

  useEffect(() => {
    timeRef.current = time;
  }, [time]);

  const stop = useCallback(() => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing) return;
    lastRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastRef.current) / 1000);
      lastRef.current = now;
      const next = timeRef.current + dt;
      if (next >= DURATION) {
        setTime(DURATION);
        setPlaying(false);
        frameRef.current = 0;
        return;
      }
      setTime(next);
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, [playing]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [stop]);

  const togglePlay = () => {
    if (playing) {
      stop();
      return;
    }
    if (time >= DURATION - 0.05) {
      timeRef.current = 0;
      setTime(0);
    }
    setPlaying(true);
  };

  const replay = () => {
    stop();
    timeRef.current = 0;
    setTime(0);
    setPlaying(true);
  };

  const progress = Math.min(1, time / DURATION);
  const phase = time < 1.68 ? "partial" : time < 3.6 ? "rewrite" : "commit";
  const phaseLabel =
    phase === "partial"
      ? "partial · 开放句"
      : phase === "rewrite"
        ? "second pass · 停顿重写"
        : "commit · 已提交";

  const words = useMemo(
    () =>
      WORDS.map((word) => {
        const state = time >= word.end ? "done" : time >= word.start ? "current" : "waiting";
        return { ...word, state };
      }),
    [time],
  );

  return (
    <div className={`recorder${playing ? " is-playing" : ""}`} aria-label="转写时间轴示例">
      <span className="recorder__tab" aria-hidden="true">
        {playing ? "listening · 正在播放" : "listening · 示例"}
      </span>

      <div className="recorder__head">
        <div className="recorder__id">
          <span className="recorder__dot" aria-hidden="true" />
          <span>FIELD UNIT 01</span>
        </div>
        <span className="recorder__format">16 kHz · MONO · INT4</span>
      </div>

      <div className="recorder__screen">
        <div className="recorder__screen-top">
          <span className="recorder__stream">STREAM / 流式识别</span>
          <span className={`recorder__phase recorder__phase--${phase}`}>{phaseLabel}</span>
        </div>

        <div className="recorder__wave-wrap">
          <WaveSvg tone="base" />
          <div
            className="recorder__wave-active"
            style={{ clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` }}
            aria-hidden="true"
          >
            <WaveSvg tone="active" />
          </div>
          <div
            className="recorder__playhead"
            style={{ left: `${progress * 100}%` }}
            aria-hidden="true"
          />
          <input
            className="recorder__range"
            type="range"
            min={0}
            max={DURATION}
            step={0.01}
            value={time}
            aria-label="转写时间轴进度"
            aria-valuetext={`${formatTime(time)}，${phaseLabel}`}
            onChange={(event) => {
              stop();
              setTime(Number(event.target.value));
            }}
          />
        </div>

        <div className="recorder__timecode" aria-hidden="true">
          <span className="recorder__time-now">{formatTime(time)}</span>
          <span className="recorder__ticks">
            <i>0</i>
            <i>2</i>
            <i>4</i>
            <i>6s</i>
          </span>
          <span className="recorder__time-total">{formatTime(DURATION)}</span>
        </div>

        <p className="recorder__transcript" aria-live="off">
          {words.map((word, index) => (
            <button
              key={`${word.text}-${index}`}
              type="button"
              className={`recorder__word is-${word.state}${word.latin ? " is-latin" : ""}`}
              onClick={() => {
                stop();
                setTime(word.start);
              }}
              aria-label={`${word.text}，${formatTime(word.start)} 至 ${formatTime(word.end)}`}
              title={`${formatTime(word.start)} – ${formatTime(word.end)}`}
            >
              {word.text}
            </button>
          ))}
        </p>

        <div className="recorder__controls">
          <button
            type="button"
            className="recorder__play"
            onClick={togglePlay}
            aria-label={playing ? "暂停时间轴" : "播放时间轴"}
          >
            {playing ? (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <rect x="3" y="2" width="3.5" height="12" />
                <rect x="9.5" y="2" width="3.5" height="12" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 2.2v11.6L13.6 8 4 2.2Z" />
              </svg>
            )}
          </button>
          <button type="button" className="recorder__replay" onClick={replay}>
            重播
          </button>
          <span className="recorder__hint">拖动波形或点按词语查看时间戳</span>
        </div>
      </div>

      <div className="recorder__foot">
        <span>beam=4</span>
        <span>full-context</span>
        <span>INT4 QUANTIZED</span>
      </div>
    </div>
  );
}

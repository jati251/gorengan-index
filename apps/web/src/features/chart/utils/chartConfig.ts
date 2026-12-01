import { ColorType, type ChartOptions, type DeepPartial } from "lightweight-charts";

/* ─── Theme Colors (Retro Modern Analog-Dark) ─────────────────────── */

export const CHART_COLORS = {
  background: "#0d0e17",
  text: "#939bb8",
  grid: "rgba(41, 47, 74, 0.55)",
  crosshair: "rgba(255, 184, 46, 0.78)",
  crosshairLabel: "#1e2238",
  border: "rgba(62, 71, 107, 0.75)",

  candleUp: "#2ef2a2",
  candleDown: "#ff5478",
  volumeUp: "rgba(46, 242, 162, 0.34)",
  volumeDown: "rgba(255, 84, 120, 0.34)",

  ema20: "#ffb82e",
  ema50: "#2ee6d6",
} as const;

/* ─── Chart Options Factory ───────────────────────────────────────── */

export function createChartOptions(
  _width: number,
  _height: number,
  secondsVisible: boolean,
  terminalTheme = false
): DeepPartial<ChartOptions> {
  return {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: CHART_COLORS.background },
      textColor: terminalTheme ? "#cbd1dc" : CHART_COLORS.text,
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
      fontSize: 11,
    },
    grid: {
      vertLines: { color: CHART_COLORS.grid },
      horzLines: { color: CHART_COLORS.grid },
    },
    crosshair: {
      vertLine: {
        color: CHART_COLORS.crosshair,
        width: 1,
        style: 3,
        labelBackgroundColor: CHART_COLORS.crosshairLabel,
      },
      horzLine: {
        color: CHART_COLORS.crosshair,
        width: 1,
        style: 3,
        labelBackgroundColor: CHART_COLORS.crosshairLabel,
      },
    },
    rightPriceScale: {
      borderColor: CHART_COLORS.border,
      scaleMargins: { top: 0.1, bottom: 0.22 },
    },
    timeScale: {
      borderColor: CHART_COLORS.border,
      timeVisible: true,
      secondsVisible,
      barSpacing: 9,
      minBarSpacing: 3,
      rightOffset: 12,
    },
  };
}

/* ─── Sub-minute Timeframes & Per-Timeframe Zoom Presets ──────────── */

const SUB_MINUTE_TIMEFRAMES = new Set(["1s", "5s", "15s", "30s"]);

export function isSubMinuteTimeframe(timeframe: string): boolean {
  return SUB_MINUTE_TIMEFRAMES.has(timeframe);
}

export interface TimeframeZoomPreset {
  barSpacing: number;
  visibleBars: number;
  rightOffset: number;
}

const TIMEFRAME_ZOOM_PRESETS: Record<string, TimeframeZoomPreset> = {
  "1s": { barSpacing: 14, visibleBars: 45, rightOffset: 8 },
  "5s": { barSpacing: 13, visibleBars: 55, rightOffset: 8 },
  "15s": { barSpacing: 11.5, visibleBars: 65, rightOffset: 10 },
  "30s": { barSpacing: 11, visibleBars: 70, rightOffset: 10 },
  "1m": { barSpacing: 10, visibleBars: 80, rightOffset: 10 },
  "5m": { barSpacing: 9, visibleBars: 95, rightOffset: 12 },
  "15m": { barSpacing: 8.5, visibleBars: 110, rightOffset: 12 },
  "1h": { barSpacing: 7.5, visibleBars: 125, rightOffset: 12 },
  "4h": { barSpacing: 6.5, visibleBars: 140, rightOffset: 14 },
  "1d": { barSpacing: 6, visibleBars: 160, rightOffset: 14 },
};

const DEFAULT_ZOOM_PRESET: TimeframeZoomPreset = {
  barSpacing: 9,
  visibleBars: 90,
  rightOffset: 12,
};

export function getTimeframeZoomPreset(timeframe: string): TimeframeZoomPreset {
  return TIMEFRAME_ZOOM_PRESETS[timeframe] ?? DEFAULT_ZOOM_PRESET;
}

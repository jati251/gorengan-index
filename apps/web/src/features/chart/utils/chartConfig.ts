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

/* ─── Sub-minute Timeframes ───────────────────────────────────────── */

const SUB_MINUTE_TIMEFRAMES = new Set(["1s", "5s", "15s", "30s"]);

export function isSubMinuteTimeframe(timeframe: string): boolean {
  return SUB_MINUTE_TIMEFRAMES.has(timeframe);
}

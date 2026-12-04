import * as echarts from "echarts/core";
import { LegacyGridContainLabel } from "echarts/features";
import "echarts/theme/v5";

// ECharts 6 changed several defaults (pie/radar radius, grid margins, treemap
// layout, colour palette). Its bundled "v5" theme keeps the charts as designed.
export const chartTheme = "v5";

// ECharts 6 also replaced the `grid.containLabel` layout our bar charts use.
// Without this, `containLabel` quietly falls back to the new layout.
echarts.use([LegacyGridContainLabel]);

// ECharts 6 makes `rich` label parts inherit the plain label's font. Spread
// this into options that use `rich` labels to keep the v5 rendering. The
// option isn't in v6's types yet.
export const chartRichLabelCompat = { richInheritPlainLabel: false };

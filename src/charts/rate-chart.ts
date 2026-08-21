import type { ChartConfiguration } from 'chart.js';
import { ChartJSNodeCanvas } from 'chartjs-node-canvas';
import type { TimeSeriesPoint } from '../api/frankfurter.js';

const CHART_WIDTH = 800;
const CHART_HEIGHT = 400;

const renderer = new ChartJSNodeCanvas({
  width: CHART_WIDTH,
  height: CHART_HEIGHT,
  backgroundColour: '#ffffff',
});

export interface RenderRateChartOptions {
  base: string;
  quote: string;
  points: TimeSeriesPoint[];
}

/** /차트 응답용 라인 차트 PNG를 생성한다 (02_feature_spec.md 4.1). */
export async function renderRateLineChart(opts: RenderRateChartOptions): Promise<Buffer> {
  const config: ChartConfiguration<'line'> = {
    type: 'line',
    data: {
      labels: opts.points.map((p) => p.date),
      datasets: [
        {
          label: `${opts.base} → ${opts.quote}`,
          data: opts.points.map((p) => p.rate),
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.15)',
          fill: true,
          tension: 0.2,
          pointRadius: 0,
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: false,
      plugins: {
        legend: { display: false },
        title: {
          display: true,
          text: `${opts.base} → ${opts.quote} 환율 추이`,
        },
      },
      scales: {
        x: { ticks: { maxTicksLimit: 8, autoSkip: true } },
        y: { beginAtZero: false },
      },
    },
  };

  return renderer.renderToBuffer(config);
}

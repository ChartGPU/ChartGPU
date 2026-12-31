import { ChartGPU } from '../../src/index';
import type { ChartGPUOptions, LineSeriesConfig } from '../../src/index';

async function main() {
  const container = document.getElementById('chart');
  if (!container) throw new Error('Chart container not found');

  const series: LineSeriesConfig[] = [1, 0.4].flatMap((opacity, group) =>
    [1, 2, 6].map((width, index): LineSeriesConfig => {
      const y = 16 - group * 9 - index * 2.4;
      return {
        type: 'line',
        name: `${width} px, ${opacity * 100}% opacity`,
        color: '#7dd3fc',
        lineStyle: { width, opacity },
        data: [
          [0, y],
          [3, y],
          [6, y + 1],
          [9, y],
        ],
        sampling: 'none',
      };
    })
  );
  const options: ChartGPUOptions = {
    antialias: false,
    animation: { duration: 0 },
    grid: { left: 56, right: 24, top: 24, bottom: 40 },
    gridLines: { show: false },
    xAxis: { type: 'value', min: 0, max: 9 },
    yAxis: { type: 'value', min: 0, max: 18 },
    legend: { show: true, position: 'bottom' },
    series,
  };
  const chart = await ChartGPU.create(container, options);
  const resizeObserver = new ResizeObserver(() => chart.resize());
  resizeObserver.observe(container);
  document.getElementById('status')!.textContent = `Rendered at DPR ${window.devicePixelRatio}`;
  window.addEventListener('beforeunload', () => {
    resizeObserver.disconnect();
    chart.dispose();
  });
}

main().catch((error: unknown) => {
  console.error(error);
  document.getElementById('error')!.textContent = String(error);
});

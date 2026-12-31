import { ChartGPU } from '../../src/index';
import type { ChartGPUOptions, DataPoint } from '../../src/index';

const origin = Date.UTC(2024, 0, 1);
const hour = 3_600_000;
const hours = 24 * 730;
const targetIndex = hours * 0.75;
const target = origin + targetIndex * hour;
const data: Array<DataPoint | null> = [];
const other1: Array<DataPoint | null> = [];
const other2: Array<DataPoint | null> = [];
for (let i = 0; i <= hours; i++) {
  const x = origin + i * hour;
  if (i === targetIndex) {
    // A vertical segment makes small horizontal alignment errors easy to see.
    data.push([x, 10], [x, 90]);
  } else {
    data.push(i > 10 && i < hours && i % 29 === 0 ? null : [x, 10]);
  }
  other1.push(i > 10 && i < hours && i % 37 === 0 ? null : [x, 25 + 0.25 * Math.sin(i / 90)]);
  other2.push(i > 10 && i < hours && i % 43 === 0 ? null : [x, 45 + 0.25 * Math.cos(i / 90)]);
}

const options: ChartGPUOptions = {
  theme: 'light',
  grid: { left: 60, right: 60, top: 20, bottom: 40 },
  xAxis: { type: 'time', tickCount: 10 },
  yAxis: { type: 'value', position: 'right', min: 0, max: 100, tickCount: 10 },
  gridLines: { show: false },
  tooltip: { show: false },
  dataZoom: [{ type: 'inside' }],
  autoScroll: true,
  animation: false,
  series: [
    { type: 'line', name: 'target', lineStyle: { color: '#00bddd', width: 3 }, sampling: 'none', data },
    { type: 'line', name: 'other1', lineStyle: { color: '#666666', width: 2 }, sampling: 'none', data: other1 },
    { type: 'line', name: 'other2', lineStyle: { color: '#999999', width: 2 }, sampling: 'none', data: other2 },
  ],
  annotations: [
    {
      type: 'point',
      x: target,
      y: 60,
      style: { color: '#ee00dd' },
      marker: { size: 13 },
      label: { text: 'point', offset: [10, 10] },
    },
  ],
};

async function main(): Promise<void> {
  const container = document.getElementById('chart')!;
  const status = document.getElementById('status')!;
  const full = document.getElementById('full') as HTMLButtonElement;
  const close = document.getElementById('close') as HTMLButtonElement;
  const chart = await ChartGPU.create(container, options);
  const updateStatus = () => {
    const range = chart.getZoomRange();
    status.textContent = range ? `Visible span: ${(range.end - range.start).toFixed(4)}%` : 'Zoom unavailable';
  };
  full.onclick = () => chart.setZoomRange(0, 100);
  close.onclick = () => chart.setZoomRange(74.995, 75.005);
  chart.on('zoomRangeChange', updateStatus);
  full.disabled = false;
  close.disabled = false;
  updateStatus();
  const resizeObserver = new ResizeObserver(() => chart.resize());
  resizeObserver.observe(container);
  window.addEventListener(
    'pagehide',
    () => {
      resizeObserver.disconnect();
      chart.dispose();
    },
    { once: true }
  );
}

main().catch((error: unknown) => {
  document.getElementById('status')!.textContent = `Unable to render: ${String(error)}`;
});

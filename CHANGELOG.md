# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- **G7 10M FIFO cold seed (setup &lt; 3s hang gate)** — empty chart → first `appendData(..., { maxPoints: N })` with batch length ≥ N is a **one-shot ring seed**: allocate GPU buffer at exact capacity, single pack + `writeBuffer`, ring mode on immediately (no linear multi‑M residency then promote; no dual-pack fallthrough when DataStore has no series yet). Multi‑M strict-replace content version is O(1) (same stamp policy as cold `setSeries`). Suite harness seeds G7 via `appendData` + `maxPoints` (SciChart `fifoCapacity` parity) instead of full-data `setOption`. Production G7 10M×5: setup First Frame ~580 ms (was HANGING ~3300 ms), steady ~74 Avg FPS. Docs: `docs/performance.md`.
- **GPU decimation tile hierarchy (Phase B multi‑M FIFO)** — modular FIFO / extreme-N line `lttb`/`min`/`max` no longer cold full-ring scans every streaming frame. Physical tiles (1024 pts) store min/max/sum; maintain is O(touched tiles) on append/wrap; period=1 present reads hierarchy when pts/bucket &gt; 512, modular multi‑K, or N ≥ 250k (fallback to legacy present if hierarchy not ready). Preserves G0–G2 encode-signature fidelity (no multi-frame amortization). G4 residual: hierarchy LTTB uses tile extrema candidates. Companion fix: ring/`hasNullGaps` O(append) cache so eligibility does not full-scan N every FIFO frame. Docs: `docs/performance.md`.

### Added
- **Step / digital line + mountain** (`step?: boolean | StepMode` on `line` / `area`) — stairs instead of diagonals (`true` ≡ `'after'`; also `'before'` / `'middle'`). Stroke + mountain fill follow the stepped top edge; works with `stack`. Hit-test/tooltip use **source samples** (not densified corners). Not GPU-decimation eligible; forces standard AA when step active (not dense hairline). Example: `examples/step-line/`. Docs: `docs/api/options.md` LineSeriesConfig `step`.
- **Impulse / stem series** (`type: 'impulse'`) — vertical stems from `baseline` → y per sample, optional lollipop markers (`showMarker` default true). XY data only (not errorBar HLC / not OHLC). Stem width CSS px; bounds include baseline; tooltip `baseline`; `appendData` + FIFO. Example: `examples/impulse/`. Docs: `docs/api/options.md` ImpulseSeriesConfig.
- **Stacked mountain / area** (`stack` on `line`+`areaStyle` or `type: 'area'`) — multi-series composition fill where each layer sits on the cumulative sum of layers below. Same `stack` string semantics as bars; series order = bottom→top; pos/neg independent stacks from 0; auto Y includes stacked totals; tooltip layer contribution + `stackTotal`; hit topmost layer; non-empty `stack` not GPU-decimation eligible. Not single-series mountain (suite group 8), not `type: 'band'`, not a new SeriesType. Example: `examples/stacked-mountain/`. Docs: `docs/api/options.md` Stacked mountain / area.
- **Error bars** (`type: 'errorBar'`) — HLC per-point high/low whiskers around a measured center (not band fill, not OHLC open/close). Absolute `{x,y,high,low}` + relative `{x,y,yError}` / `{yErrorHigh,yErrorLow}`; `errorMode` both/high/low; vertical + horizontal; `capWidth` CSS px or % of category step; `drawWhiskers` / `drawConnector` / optional `showCenter`; sampling `'none'` only; bounds include whiskers; tooltip `high`/`low`/`yError*`; `appendData` HLC/relative with FIFO. Instanced GPU stems + caps (`errorBar.wgsl`). Example: `examples/error-bars/`. Docs: `docs/api/options.md` ErrorBarSeriesConfig.
- **Heatmap column-append / spectrogram streaming** (`chart.updateHeatmap`) — `HeatmapUpdate` modes `replaceZ`, `appendColumns` (+`scrollX`), `appendRows` (+`scrollY`). Full field row-major; appendColumns strips column-major (mirrors `updateSurface3D`). Steady-state single-column scroll uses a modular GPU texture ring + O(rows) strip `writeTexture` (not full-grid upload). Stream vs `setOption` identity policy matches surface3d. `appendData` still unsupported for heatmap (warning points at `updateHeatmap`). Example live path: `examples/heatmap-spectrogram/`. Docs: `docs/api/options.md` HeatmapSeriesConfig streaming.
- **OHLC bars** (`type: 'ohlc'`) — thin open–high–low–close bars (center stem + left open / right close ticks) sharing candlestick `OHLCDataPoint` data, `sampling: 'none' | 'ohlc'`, append/FIFO, `priceLabel`, and finance-primary gutters/right Y. Hit-test `kind: 'ohlc'`. Example: `examples/ohlc-bars/` (candlestick ↔ ohlc toggle on the same data). Docs: `docs/api/options.md` OhlcSeriesConfig.
- **3D GPU axis labels** (`axes3d.labelMode: 'gpu' | 'auto'`) — real WebGPU glyph-atlas billboards for tick numbers + titles (canvas-baked Latin/units charset, theme `textColor`, depth-tested after axis lines). `'auto'` prefers GPU when atlas init succeeds; `'dom'` keeps the P6 DOM path; exclusive (never both). Atlas failure falls back to DOM with a one-time `console.warn`. Camera-only orbit updates `viewProj` only (no atlas rebuild). Docs: `docs/api/3d.md`.
- **3D production polish (P6)** — labeled axes (GPU box/grid/ticks + DOM projected titles/numbers), surface ray pick, exact large-N cloud pick via screen-space grid, `click`/`mouseover`/`mouseout` on 3D canvas, **`maxPoints` FIFO** for `pointCloud3d` (pack rewrite via `planMaxPointsWindow`), **`updateSurface3D`** (`replaceY` / `appendColumns`+`scrollX` / `appendRows`+`scrollZ`), surface **contours** (marching squares, depth-tested), hero demo `examples/3d-showcase/`. Docs: `docs/api/3d.md`.
- **3D chart modality** (`coordinateSystem: 'cartesian3d'`) — separate WebGPU path with depth buffer, perspective/orthographic camera, orbit/pan/zoom, AABB fit, and axis box. Does **not** enable depth on 2D charts. Series: **`pointCloud3d`** (XYZ billboards, solid or colormap-by-value, nearest-point tooltip/pick) and **`surface3d`** (uniform XZ height field, Y-up mesh, colormap, lighting, wireframe). OptionResolver rejects mixing 2D/3D series in one chart. API: `resetCamera` / `setCamera` / `getCamera`; docs `docs/api/3d.md`. Examples: `examples/point-cloud-3d/`, `examples/surface-3d/`, `examples/3d-showcase/`. No Three.js/WebGL dependency.
- **Band / range series** (`type: 'band'`) — GPU fill between dual Y curves sharing x (`y` + `y1`) for confidence intervals, min–max envelopes, and threshold fills. Data formats: Xyy arrays, `[x,y,y1]` tuples/objects, or interleaved stride-3. Optional dual edge strokes (`lineStyle` / `lineStyleY1`), CPU sampling (LTTB on midline; min/max envelope), axis bounds from both channels, tooltips with `y1`/`yMid`/`yRange`, and `appendData` with FIFO. Not area-to-baseline and not annotation `bandX`. Example: `examples/band-range/`.
- **Uniform heatmap / spectrogram series** (`type: 'heatmap'`) — data-space grid of z-values rendered as a GPU `r32float` texture + colormap LUT + single quad (not scatter `mode: 'density'`). Supports viridis/plasma/inferno/magma/grayscale and custom stops, linear/log z scale, corner/center cell anchors, NaN null-handling, zoom/pan without z re-upload, equal-size `setOption` z updates, and cell tooltips (`TooltipParams.z`). Streaming via `updateHeatmap` (see Unreleased heatmap column-append). `appendData` is unsupported (warn). Example: `examples/heatmap-spectrogram/`.
- **Multi-axis Y-scaling** - Introduced robust support for multiple independent Y-axes via `yAxes` configuration array. Allows rendering multiple datasets with distinct numerical ranges (e.g., Price vs Volume) on the same chart, mapped via `yAxisIndex` on the series configuration. Features independent tick generation, dynamic right-left layouts via `position: "right"`, and precise hit-testing alignments.
- **Shared GPUDevice support** - Multiple `ChartGPU` instances can share a single, pre-initialized `GPUDevice` (via injected `adapter` + `device`) to reduce redundant initialization and improve dashboard ergonomics.
- **`deviceLost` event (shared device mode)** - When using an injected/shared device, charts emit a `deviceLost` event so apps can recreate chart instances without ChartGPU destroying the shared device.
- **Shared Pipeline Cache** - Opt-in `createPipelineCache(device)` deduplicates `GPUShaderModule`, `GPURenderPipeline`, and `GPUComputePipeline` across charts on the same device, reducing shader compilation overhead in multi-chart dashboards.
- **External Render Mode** - Application-driven render scheduling via `setRenderMode('external')`, `renderFrame()`, and `needsRender()` for multi-chart dashboards coordinating their own `requestAnimationFrame` loop.
- **`dataAppend` event** - Charts emit a `'dataAppend'` event when data is appended via `appendData()` for real-time data tracking and dashboard coordination.
- **4× MSAA rendering** - Main scene and annotation overlay both use **4×** MSAA by default (`antialias: true` at create; `antialias: false` uses sampleCount 1). Optional dense-hairline lines draw in a post-resolve sampleCount-1 pass. WebGPU portable multisample counts are only 1 or 4.
- **GPU line decimation** - Compute-shader sampling (`lttb` / `min` / `max`, null-gap-free lines) keeps raw points resident in `DataStore` and swaps the line/area bind buffer to the decimation output each frame.
- **Dense hairline draw policy** - High displayed-point-count line series (and multi-series segment budgets) switch draw-only to 1 device-px `line-list` outside main MSAA overdraw.
- **Submit batcher** - Multi-chart dashboards sharing one `GPUDevice` coalesce `queue.submit` on a microtask after `renderFrame()` encode.
- **Sticky auto-range domains** - Y uses ~10% growBy headroom under streaming amplitude noise; X tracks data max tightly (headroom 0) so unbounded `appendData` stays full-width.
- **Device storage-cap streaming** - Unbounded `appendData` that would exceed `maxStorageBufferBindingSize` (often ~16.7M points / 128 MiB) auto-windows like `maxPoints` instead of silently desyncing domain past GPU-resident data.
- **Multi-Chart Dashboard Cookbook** - Added comprehensive guide at `docs/guides/multichart-dashboard-cookbook.md` covering shared device, pipeline cache, external render mode, and chart synchronization patterns.
- **Streaming Dashboard example** - Added 5-chart APM-style dashboard with correlated metric streaming, programmatic annotations, dark theme support, and shared device + pipeline cache.
- **Acceptance: auto-scroll + zoom sync** - Added an acceptance example that covers auto-scroll behavior with zoom synchronization.
- **GPUContext shared-device tests** - Added tests covering injection/ownership semantics, conditional device destruction behavior, and validation in shared device mode.

### Changed
- **surface3d streaming performance** - Steady-state `updateSurface3D({ mode: 'replaceY' })` no longer allocates a full height field or CPU-packs 32 B interleaved vertices every frame. Full `Float32Array` payloads are **zero-copy** retained; GPU uploads **height-only** storage (4 B/cell) and expands position + normals in the vertex shader. Explicit series `yMin`/`yMax` skips full-field domain walks; AABB XZ is reused on replaceY; contour invalidate is a no-op when contours are off. Prefer a retained typed array + `replaceY` for animated surfaces. Docs: `docs/api/3d.md`.
- **Phase B multi‑M FIFO decimation speed (G0–G2 preserved)** - Honest every-frame LTTB at extreme density is cheaper: dense-bucket candidate cap for LTTB/min/max is **128** (was 512) when pts/bucket > 512; averages pre-pass uses **64** coarse anchors; modular ring `rawAt` uses compare+subtract instead of integer `%`; cold multi‑M `setSeries` (≥1M points) stamps content version in O(1) instead of full FNV (setup hang path for 5M/10M×5). 1M×2500 (~400 pts/bucket) still full-scans. No density period / present lag restored. See `docs/performance.md`.
- **Golden encode-signature / temporal present fidelity (Phase A)** - GPU line decimation no longer amortizes streaming encodes across frames. Whenever prepare `SIG` (algorithm, raw buffer, N, visible window, buckets, contentVersion, ring layout) differs from the last **successful** encode, compute re-runs this frame before draw (`lastEncodedSIG` updates only after encode). Density period table (2/4/32/64), skip streaks, and intentional multi-frame present lag (**period-flash**) are removed for modular FIFO and linear growth. Equal-N version bumps and resource rebuilds still force encode. Multi‑M streaming Avg FPS may drop vs pre-fidelity cadence-inflated numbers; those baselines are **invalid as competitive FPS gates** until a post-present-fidelity harness archive supersedes them. See `docs/performance.md` Golden encode-signature fidelity and `docs/plans/2026-07-27-decimation-temporal-fidelity-goal.md`.
- **GPU-decimation hairline policy uses multi‑M residency N** - When line stroke draws a decimated bucket buffer, dense-hairline entry may fold **raw** point count into policy **only when raw ≥ 1M** (`DENSE_DRAW_POINT_THRESHOLD`) so multi‑M FIFO exits 4× MSAA AA-quad fill while still drawing the small LTTB sample (draw instance count unchanged). Mid-N raw (50k–500k LTTB’d down) keeps full AA quads + configured width when draw N is low.
- **Dense draw LOD auto retune (2a + 2c)** - Raised draw-only dense stride entry from **250k → 1M** points and segment budget from `max(2048, 1× plotWidth)` to **`max(8192, 4× plotWidth)`** under `performance.lod: 'auto'`. Mid-N demos (≤999k, including multi-series playground 250k) keep full N−1 stroke/fill geometry; multi-M still densifies toward the higher pixel budget. Residency/`sampling`/`lod: 'strict'`/`PerformanceLod` API unchanged. Hairline (25k), multi-series hairline budget, and scatter compact floor are separate and unchanged. See `docs/performance.md` Adaptive draw LOD.
- **Chart creation context injection** - `ChartGPU.create(...)` supports injecting a device/adapter context for shared device mode while preserving existing initialization behavior.
- **Zoom range change events** - Enhanced zoom range change event behavior for better multi-chart synchronization.
- **Modular render coordinator** - Shell re-export at `createRenderCoordinator.ts`; composition root and domain modules under `src/core/renderCoordinator/` (data policies, frame graph, overlays, pools).
- **Streaming / full-rewrite upload paths** - Ranged append for full-raw and GPU-decimation line buffers; equal-N y-only rewrite; dual-store hit-test skip when tooltips are off; fixed-capacity ring `appendData({ maxPoints })`.
- **Axes-only `setOption` reuse** - Stable series element identities skip full series re-resolution and avoid O(n) work on axis-range-only ticks.

### Fixed

- **Performance metrics memory reporting** - `getPerformanceMetrics().memory` no longer returns hardcoded zeros. `used` / `peak` / `allocated` now count the GPU buffers ChartGPU allocates through its tracked paths (DataStore series and y-channel buffers, uniform buffers, stream-buffer slots), keyed per `GPUDevice`; `used` decreases when tracked series/stream buffers are destroyed and `peak` keeps the high-water mark. Renderer uniform buffers remain counted after renderer dispose, and buffers the renderers create directly on the device plus textures are not tracked, so the values are estimates of GPU memory use, not device totals. `gpuTiming.gpuTime` remains `0` with `enabled: false` — GPU timestamp-query is not implemented; check `getPerformanceCapabilities().gpuTimingSupported`. Docs: `docs/api/options.md` Performance Metrics Types.
- **Packed time-axis alignment under deep zoom** — derive the linear X affine slope from the domain and range spans instead of subtracting projected unit samples at a distant packing origin. This avoids amplified cancellation error that can shift series relative to data-space annotations.

## [0.2.5] - 2026-02-10

### Changed
- **Cartesian interpolation and data handling** - Refactored Cartesian data handling and improved interpolation logic.
- **Packaging and docs polish** - Added `.npmignore`, fixed repository links, and refined README content.

## [0.2.4] - 2026-02-09

### Added
- **Cartesian Data Formats example** - Added an example and documentation for additional Cartesian data formats.

### Changed
- **Typed-array streaming docs** - Improved docs around typed-array support in streaming updates (`appendData(...)`).
- **Chart sync docs & behavior** - Enhanced documentation and functionality for chart synchronization.
- **Worker mode removal cleanup** - Removed worker mode support and streamlined related rendering documentation.
- **Docs & examples refresh** - Updated benchmark results, images, and example data generation for consistency.

## [0.2.3] - 2026-02-06

### Added
- **Tooltips** - Added tooltip support.
- **CI** - Added GitHub Actions workflow for automated testing.
- **Coordinator utility modules + tests** - Introduced modular helper utilities (zoom/interaction/animation/tooltip/legend/axis/annotations) with tests.
- **GPU texture manager + tests** - Added a GPU texture manager implementation with tests.

### Changed
- **Render coordinator modularization** - Continued refactoring to a modular internal architecture for maintainability.

## [0.2.2] - 2026-02-04

### Added
- **Annotation authoring example** - Added an annotations example and improved annotation authoring UX.
- **Annotation color picker visual indicator** - The color picker now displays a clear selected-state indicator.

### Changed
- **GPUContext portability** - Refactored `GPUContext` to remove `OffscreenCanvas` support.
- **Annotation authoring example improvements** - Improved bell curve data generation and added explicit Y-axis bounds.

### Removed
- **Annotation authoring toolbar** - Removed undo/redo/export JSON toolbar buttons to streamline the UI.

### Fixed
- **Hover interaction with hidden series** - Fixed series-index misalignment affecting hit testing when series visibility changes.
- **Single visible pie slice rendering** - Fixed the edge case where a single visible pie slice rendered incorrectly.
- **Bar chart series visibility** - Fixed legend toggling not actually hiding bar series.
- **Animation retriggering on legend toggle** - Reset intro animation state when toggling visibility after the initial animation completes.
- **Animation interruption during legend toggle** - Avoided interrupting in-progress animations on visibility-only changes.
- **Legend toggle render delay** - Ensured an initial render occurs when starting update animations so legend toggles apply immediately.
- **Scissor rect clipping during zoom** - Applied scissor rect clipping consistently (not just during intro animations).
- **Annotation color picker selection** - Fixed selection indicator logic by using reliable data attributes.

## [0.2.1] - 2026-02-02

### Added
- **Interactive annotation authoring** - Added interactive annotation authoring features and improved the authoring UI.

## [0.2.0] - 2026-02-01

### Added
- **Ultimate Benchmark example** - Added an “Ultimate Benchmark” example and documentation.

### Changed
- **Worker mode removal** - Refactored and removed worker mode support.
- **Interaction + annotation authoring improvements** - Enhanced hit-testing and authoring ergonomics.

## [0.1.10] - 2026-02-01

> Note: This release is tagged as `v0.10`.

### Added
- **Annotations support and examples** - Added annotation support and examples, and updated README highlights.

### Changed
- **Y-axis auto-bounds behavior/performance** - Improved y-axis auto-bounds behavior and performance.
- **Time-axis precision/stability** - Improved time-axis precision and rendering stability.
- **Annotation rendering performance** - Improved annotation rendering performance.

## [0.1.9] - 2026-01-28

### Added
- **Scatter density / heatmap mode** - Added density/heatmap mode for scatter series, plus an example and README documentation.

## [0.1.8] - 2026-01-28

### Changed
- **Device pixel ratio handling** - Improved device pixel ratio handling and updated documentation.

## [0.1.7] - 2026-01-28

### Added
- **Horizontal scroll panning** - Touchpad users can pan the chart view by scrolling left/right (horizontal-scroll dominance detection).

### Changed
- **Data zoom slider improvements** - Improved slider handling, sizing/reservation behavior, and documentation.

### Fixed
- **Grouped bar layout** - Fixed grouped/clustered bar rendering so bars stay clipped and don’t overlap within a category.
- **Worker ResizeObserver behavior** - Fixed worker thread `ResizeObserver` sizing logic.

## [0.1.6] - 2026-01-21

### Changed
- **Candlestick streaming example** - Improved candlestick streaming configuration and documentation.
- **Docs restructuring** - Refined documentation structure and internal guides.

## [0.1.5] - 2026-01-21

### Changed
- **Render-on-demand performance** - Charts no longer re-render continuously at 60fps when idle; rendering occurs on demand via `requestRender()` and coalesces multiple calls.
- **Frame scheduling improvements** - Introduced improved frame scheduling (including delta-time capping) to prevent jumps after idle.
- **Benchmark mode** - Added benchmark mode toggle to the million-points example.

## [0.1.4] - 2026-01-21

### Changed
- **Zoom/pan sampling performance** - Implemented caching for sampled data and introduced a buffer zone to reduce resampling frequency while maintaining correctness.

## [0.1.3] - 2026-01-21

### Changed
- **Rendering and interaction logic** - General improvements to rendering and interaction behavior.

## [0.1.2] - 2026-01-21

### Added
- **Examples navigation** - Added a GitHub link to the examples page.

## [0.1.1] - 2026-01-20

### Added
- **Candlestick series (OHLC)** - Added candlestick series support, OHLC data handling, time-axis improvements, and tooltip support for candlesticks.

## [0.1.0] - 2026-01-20

Initial release of ChartGPU - a GPU-accelerated charting library built with WebGPU for high-performance data visualization in the browser.

### Added

#### Chart Types
- **Line charts** - GPU-accelerated line rendering with customizable styles
- **Area charts** - Filled area visualization with opacity control
- **Bar charts** - Clustered and stacked bar charts with flexible grouping
- **Scatter plots** - Point-based visualization for large datasets
- **Pie and donut charts** - Circular charts with configurable inner radius

#### Interactivity
- **Hover highlighting** - Visual feedback with highlight ring on data point hover
- **Tooltip system** - Configurable tooltips with item and axis trigger modes, custom formatters, and HTML content support (use with caution for XSS safety)
- **Crosshair** - Visual guides following cursor position
- **Event system** - Chart events including `click`, `mouseover`, `mouseout`, and `crosshairMove`
- **Hit testing** - Accurate point detection for cartesian charts (nearest point), bar charts (bounding box), and pie charts (slice detection)
- **Multi-chart synchronization** - Coordinate interactions across multiple charts using `connectCharts(...)`

#### Data Handling
- **Streaming updates** - Append new data points dynamically via `appendData(...)` for cartesian charts
- **Auto-scroll** - Automatic viewport adjustment for streaming data scenarios
- **Data sampling** - Built-in algorithms (LTTB, average, max, min, none) with zoom-aware resampling and debounce optimization
- **Large dataset support** - Examples demonstrate rendering up to 5 million candlesticks at over 100 FPS

#### Zoom & Navigation
- **X-axis data zoom** - Interactive zoom with inside gestures including wheel zoom and pan
- **Data zoom slider** - Optional UI component for zoom range selection

#### Visual Customization
- **Animation system** - Smooth initial intro animations and data update transitions with configurable easing options
- **Theme support** - Built-in dark and light themes plus custom theme creation
- **Automatic legend** - Dynamic legend generation displaying series names and colors
- **Axis and grid rendering** - GPU-rendered axes and grid with DOM text overlay for labels

#### Core Features
- **WebGPU-powered rendering** - Hardware-accelerated graphics for optimal performance
- **TypeScript support** - Full type definitions and TypeScript-first development
- **Functional API** - Immutable state management with pure functions
- **Comprehensive examples** - Working examples for all chart types and features

### Requirements

**WebGPU Browser Support:**
- Chrome/Chromium 113 or later
- Microsoft Edge 113 or later
- Safari 18 or later
- Firefox: Not yet supported

WebGPU is required to run ChartGPU. Ensure your browser supports WebGPU before using this library.

[Unreleased]: https://github.com/chartgpu/chartgpu/compare/v0.2.5...HEAD
[0.2.5]: https://github.com/chartgpu/chartgpu/compare/v0.2.4...v0.2.5
[0.2.4]: https://github.com/chartgpu/chartgpu/compare/v0.2.3...v0.2.4
[0.2.3]: https://github.com/chartgpu/chartgpu/compare/v0.2.2...v0.2.3
[0.2.2]: https://github.com/chartgpu/chartgpu/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/chartgpu/chartgpu/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/chartgpu/chartgpu/compare/v0.10...v0.2.0
[0.1.10]: https://github.com/chartgpu/chartgpu/compare/v0.1.9...v0.10
[0.1.9]: https://github.com/chartgpu/chartgpu/compare/v0.1.8...v0.1.9
[0.1.8]: https://github.com/chartgpu/chartgpu/compare/0.1.7...v0.1.8
[0.1.7]: https://github.com/chartgpu/chartgpu/compare/v0.1.6...0.1.7
[0.1.6]: https://github.com/chartgpu/chartgpu/compare/v0.1.5...v0.1.6
[0.1.5]: https://github.com/chartgpu/chartgpu/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/chartgpu/chartgpu/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/chartgpu/chartgpu/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/chartgpu/chartgpu/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/chartgpu/chartgpu/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/chartgpu/chartgpu/releases/tag/v0.1.0

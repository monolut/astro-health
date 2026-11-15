# Analytics methodology — implementation audit

The charts are views over stored or explicitly labeled demo records. A plotted line is not automatically a forecast, a clinical risk score, or evidence of a causal relationship.

## Chart inventory

| Page/chart | X axis | Y axis | Actual calculation / window | Meaning and limitation |
|---|---|---|---|---|
| Dashboard/Telemetry heart-rate and SpO₂ charts (`frontend/js/charts.js`) | Measurement timestamps in display locale | Stored bpm / % values | Raw timestamped metric records; Telemetry sorts by time and uses the selected range (local demo history has six labeled points) | Displays observations. No smoothing, risk score, prediction, or diagnosis. Local demo chart is not a calendar-verified long series. |
| Selected metric history (`charts.js`, Medical Records `records.js`) | Measured date/time | Stored value in that metric's unit | Stored points sorted chronologically; selected date range / at most the fetched page | Descriptive history only. The units are metric-specific and must not be compared across unlike measures. |
| Exercise weekly history (`frontend/js/exercise.js`) | Seven UTC calendar dates | Summed session duration in minutes | Sums recorded `TREADMILL` + `CYCLE_ERGOMETER`, `RESISTANCE_DEVICE`, and `OTHER` session minutes per day; stacked bars | Shows logged exercise time, not prescribed target completion or measured physiologic effect. |
| Sleep history (`frontend/js/sleep.js`) | Dated sleep measurements | Sleep duration (hours) | Stored sleep-duration points | No sleep staging or wearable-derived sleep quality estimation is implemented by this chart. |
| Medical Profiles selected metric | Timestamp | Raw value / unit | API mode uses dated backend values in the chosen range | Descriptive metric history. |
| Medical Profiles multi-metric comparison | Calendar day | Relative index, percent of each metric's first-week mean | Daily mean per metric; baseline = mean of its first up-to-7 available daily points; each y = daily mean / baseline × 100 | Makes relative movement viewable despite different units. Different first-week baselines, gaps, and small samples affect it; it is not causal. |
| Health Insights time-series | Calendar day with valid data | Daily median in selected metric unit | Groups by metric type + unit + UTC date; daily median; fixed first 20 valid daily values become baseline if sufficient | Chart combines raw median series with statistical reference lines. Missing days are not filled with zeros. |
| Health Insights moving averages | Available daily observations | Same unit as source | Trailing arithmetic means over 3, 7, and 14 available daily medians; only shows each line once the window is full | These are observation-count windows; gaps mean they are not guaranteed to mean consecutive calendar days. |
| Health Insights CUSUM | Monitored daily points after baseline | Positive and negative cumulative standardized deviation | `C⁺ᵢ=max(0,C⁺ᵢ₋₁+zᵢ−k)`; `C⁻ᵢ=max(0,C⁻ᵢ₋₁−zᵢ−k)`; `zᵢ=(xᵢ−μ₀)/σ₀`, `k=0.5`, signal when either side `> h=5` | Statistical change signal. Values `k,h` are prototype parameters; `σ₀=0` or insufficient data disables SPC. Not a medical alert. |
| Health Insights Shewhart / Nelson / Western Electric | Daily medians; first 20 valid points baseline, then monitored tail | Metric value and baseline σ bands | Shewhart flags beyond ±3σ; Nelson rules 1–8 plus Western Electric rules 1–4 operate on consecutive tail points, with equivalent signals merged | Pattern indicators over the selected time series. Distribution assumptions, data cadence, autocorrelation, and source quality limit interpretation. |
| Health Insights EWMA | Daily medians after the first 20-point baseline | Exponentially weighted mean in metric units | `Zᵢ=λxᵢ+(1−λ)Zᵢ₋₁`, initialized at baseline mean; λ=0.2; dynamic limit `μ₀ ± 3σ₀√[(λ/(2−λ))(1−(1−λ)^(2i))]` | Detects prototype shifts in a sequence; it has no validated clinical meaning. |
| Health Insights correlation scatter | Matched calendar days | One daily median per selected metric | Spearman rank correlation: average ranks for ties, then Pearson correlation of the ranks; at least 10 common days before rendering | Describes monotonic association. It does not demonstrate causality or control for confounders. |
| Backend trend API | `measuredAt` timestamps for returned history | Raw measured value; summaries also return aggregate fields | User-selected range + preceding equal-duration period; aggregate counts/average/min/max; current average versus previous average percentage = `(currentAvg−priorAvg)×100/priorAvg` when previous avg is nonzero | Descriptive period comparison; endpoint validates max page size. No forecast. |
| Backend health patterns | Period windows, returned as cards | Aggregate average / direction | Baseline = 30 days immediately before recent 7 days; minimum baseline count is configurable, default 5. Emits a personal-baseline difference or, where the three latest values move strictly same-direction, a directional pattern. Also checks completed-week missing check-ins. | Rule-based observational summaries. The configured sample count does not establish clinical sufficiency. |

## Data sufficiency and provenance

Health Insights groups by metric type and unit, removes invalid timestamps/values, observations without units, and duplicate `(metricType, unit, timestamp)` records, and reports quality warnings. Continuous-metric SPC needs at least 35 dated daily values: 20 for baseline and at least 15 to monitor, with nonzero finite baseline sample SD. It calculates only on the backend history path; local mode's six demo values have no sufficiently dated series and deliberately displays insufficient-data states.

In API mode, the current implementation chooses the source label **DEMO** if returned metric provenance fields indicate demo/simulation; otherwise the UI labels it **REAL**. That heuristic does not independently verify a clinical or sensor origin. Presenter should rely on the individual record's `source` field and avoid calling a record “real” unless its provenance is known.

## Alert rules are separate from statistical signals

`HealthAlertEngine` is not the Health Insights SPC detector. It runs when the astronaut submits a manual measurement and only evaluates HEART_RATE, SPO2, SLEEP_DURATION, and FATIGUE_LEVEL. Rules are fixed in code and labeled as demonstration examples; synthetic records and raw Apple Watch samples do not pass through this path. The seed inserts its own clearly labeled sample alerts. Alert colors/severities do not constitute a universal GREEN/YELLOW/RED clinical classification. There is no explicit normal/green alert entity; no matching rule is only “no alert generated by these rules.”

## Not implemented / not supported by evidence

- Predictive analytics, an outcome forecast, or an overall medical risk score.
- Trained machine learning for health classification.
- Causal inference from correlations.
- A validated astronaut-specific clinical baseline or validated clinical control limits.
- Bloodwork panel analytics.
- Live sensor streaming from spacecraft hardware.

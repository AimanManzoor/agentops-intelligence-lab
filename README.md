# AgentOps Intelligence Lab

**A reproducible, evaluation-first prototype for predicting data-pipeline failures and building toward evidence-grounded AI incident investigation.**

**Current status:** Synthetic data pipeline, baseline predictive ML, validated evaluation workflow, inference tool, read-only SQL evidence retrieval, similar incident retrieval, and deterministic LangGraph risk routing implemented. The workflow reports incomplete investigations when evidence tools fail. Optional local JSON traces record node execution, timing, evidence status, and failures. Thirty-seven regression tests cover inference contracts, evidence retrieval, risk routing, tool failures, and tracing. **Planned:** semantic incident retrieval/RAG, LLM-assisted investigation, broader agent evaluations, live telemetry collection, API deployment, containerization, and deployment automation.

> **Scope and safety:** This is a portfolio/research prototype using synthetic data. Its risk probabilities and recommendations are **not validated for production decisions**. It does not currently take autonomous remediation actions.

## Decision Bench · Would you ship this change?

[Open the automated replay](https://github.com/AimanManzoor/agentops-intelligence-lab/actions/workflows/decision-bench.yml) and select a run to see which queues lost coverage. A green run means all 64 checks passed and 33 queue comparisons matched the pinned benchmark. **The release still needs human review** because seven comparisons caught fewer failures than CPU ranking.

**At five shared daily review slots, combined ranking found 58 more failures overall and four fewer in payment ETL.** The aggregate result alone would hide that loss. The local [Decision Bench guide](evals/decision_bench/README.md) shows how to reproduce the result, compare staffing policies and export a human review note.

### How much can one dollar change a recommendation?

[Open the staffing challenge](evals/decision_bench/README.md#cross-budget-challenge)
and select **10 slots**. Combined ranking catches 27 more non-payment failures
and eight fewer payment failures. With an $80 cost per other miss, the
modeled difference is 27 × $80 minus eight times the payment miss cost.

| Payment miss | Combined cost relative to CPU | Advice at a limit of 28 |
|---|---|---|
| $269 | $8 lower | Test offline |
| $270 | Equal | Gather fresh comparisons |
| $271 | $8 higher | Keep CPU |

All eight new deterministic policy cases passed on the pinned replay.
These settings were outside the original five-slot suite. They reuse the
same synthetic observations and provide no estimate of live model accuracy.

### Can a passing benchmark miss a bad recommendation?

**The original eight cases catch 4 of 7 simulated faults. Adding three targeted regression checks catches all 7.**
One missed change silently reuses a seven-day uncertainty interval when
the analyst chooses one-day blocks. In the synthetic replay, that changes
the upper bound from 22 extra payment misses to 20. With a limit of 20,
the faulty rule would suggest an offline trial instead of gathering evidence.

[Try the coverage experiment](evals/decision_bench/README.md#policy-mutation-coverage).
Select **Original 8 + 3 regression checks**, then exclude **One-day risk
window**. Detection drops to 6 of 7. These checks target known faults and do
not estimate performance on unseen mistakes. The examples
are review candidates. They do not change the benchmark or authorize trials.

### Turn a routing incident into a regression test

An isolated vote can hide a queue bug. In the default replay, earlier
disagreements exhaust the three available opinions before the last case.
The same votes yield a limit warning with six opinions.

[Export a regression draft](evals/decision_bench/README.md#review-a-regression-draft)
to preserve that ordering. A reviewer chooses what the router should do.
The test suite checks reviewed cases on future changes. Drafts have no
expected answer and never update the benchmark automatically.

### Incident investigation · Is capacity the problem?

[Generate the offline scorecard](evals/decision_bench/README.md#compare-advisors)
and scroll to **Would another opinion resolve the review?** With the default
panel and three third opinions, four cases need a person. Raising the
budget to four or five leaves the queue at four. At six, **Risk takes
precedence** reaches the expected limit warning. The other three cases
still require trial review even with eight opinions available.

The [investigator](evals/decision_bench/README.md#investigate-a-routing-incident)
shows the observed route, tested budget, expected action and suggested
follow-up for each exception. No configuration changes are applied.

### Reliability comparison · Which cases changed?

[Generate the offline scorecard](evals/decision_bench/README.md#compare-advisors)
and change the third-opinion budget from 3 to 8. **Three cases change, but
only one leaves the human queue.** Two still require review because a trial
won the vote. The case table explains each change.

Save a [routing snapshot](evals/decision_bench/README.md#compare-routing-snapshots)
before changing an advisor. Load it after the next replay to flag new policy
mismatches even if the total workload stays flat. Alerts appear locally and
cannot change the release decision.

### Routing traces · Would more budget resolve the backlog?

[Generate the scorecard](evals/decision_bench/README.md#compare-advisors)
and compare the default panel at two budgets. Each replay shows the reasons
for human review and offers a local [OpenTelemetry trace export](evals/decision_bench/README.md#routing-traces).

| Third opinions available | Budget exhausted | Trial needs review | Total deferred |
|---:|---:|---:|---:|
| 3 | 3 | 1 | 4 |
| 8 | 0 | 3 | 3 |

More capacity resolves only one of the four deferrals. Two cases move from
budget exhaustion to mandatory trial review. This synthetic example shows
why a team should inspect escalation reasons before buying more capacity.

### Adaptive routing · When is another opinion worth it?

[Run the offline comparison](evals/decision_bench/README.md#compare-advisors)
and scroll to **Which cases need a person?** The first two advisors compare
the same evidence. A disagreement can use a third opinion if budget remains.

| Third opinions available | Used | Cases sent to a person | Policy matches among retained decisions |
|---:|---:|---:|---:|
| 0 | 0 | 6 | 2 of 2 |
| 3 | 3 | 4 | 4 of 4 |
| 8 | 6 | 3 | 5 of 5 |

These eight synthetic cases use the default rules. More opinions cannot clear
the last three cases because a majority proposed a trial. Human review is
required even when the advisors agree on a trial. This replay measures routing
behavior, not realized labor savings or production accuracy.

### Interactive scorecard · When does accuracy lose?

[Open the comparison guide](evals/decision_bench/README.md#compare-advisors).
Generate the offline scorecard and move the penalty slider from 1× to 3×.
One rule passes seven cases but suggests a trial too early. Another passes
six and defers twice. The better choice depends on how much those mistakes
matter to the team.

| Cost of an early trial | One miss of slack | One miss of buffer | Lower penalty |
|---|---:|---:|---|
| 1 point | 1 | 2 | Slack |
| 2 points | 2 | 2 | Tie |
| 3 points | 3 | 2 | Buffer |

These are synthetic policy comparisons. Pick an advisor to inspect each
decision or add locally installed models to the same scorecard.

### Shadow evaluation · Right numbers, wrong decision

At five shared slots, a cost-only rule copied every requested number correctly
and still recommended three premature offline trials. The clearest example is
a $5,800 modeled saving with a limit of three additional payment misses.
The observed increase is four. The advisor flags the limit breach.

| Candidate on eight synthetic boundary cases | Actions matching policy | Premature trials |
|---|---:|---:|
| Reference advisor | 8/8 | 0 |
| Cost-only rule | 4/8 | 3 |

[Try a local model against the same cases](evals/decision_bench/README.md#shadow-evaluation).
GitHub Actions checks the rules and the deliberately weak control. These are
policy checks on a fixed replay, not measured LLM performance. Candidate
answers cannot change the release decision.

### Decision advisor · Can a cheaper queue still be too risky?

Generate the [offline report](evals/decision_bench/README.md#run-from-the-agentops-repository-root).
Try five shared slots, a $100 payment miss, a $100 other miss and four extra
misses allowed. Check the review box to reveal the next step.

**The combined ranking costs $5,800 less in this simulation, yet the advisor
asks for more evidence.** Four extra payment misses meet the stated limit,
but the seven-day bootstrap interval spans 11 fewer to 20 more. The
[decision rules](evals/decision_bench/README.md#decision-advisor) explain
what would change that suggestion. No external AI service or deployment is involved.

### Try the interactive cost simulator

[Generate the offline report](evals/decision_bench/README.md#run-from-the-agentops-repository-root)
and select **Shared** with five daily slots. Under **What would the shared
queue cost?**, lower the payment miss cost from $2,000 to $100. Combined
ranking becomes cheaper but still misses four additional payments. Raise the
tolerance to four and watch the warning change. Only the scenario changes.
The benchmark still requires human review.

### When does catching more failures cost more?

With five shared slots per day, combined ranking catches 62 more non-payment
failures and four fewer payment failures. If each other miss costs $100,
the rankings tie at **$1,550 per payment miss**. Above that, CPU ranking
has lower modeled cost. Both use 1,045 reviews across the replay.

| Assumed payment miss | Combined ranking vs CPU |
|---:|---:|
| $100 | $5,800 lower cost |
| $1,550 | Equal cost |
| $2,000 | $1,800 higher cost |

[Change the cost assumptions](evals/decision_bench/README.md#shared-queue-costs)
or inspect the Actions run summary for all three staffing budgets. These are
synthetic scenarios. The release decision remains **REVIEW**.

### How often does the combined ranking win?

In **Decision Bench → How stable is the difference?**, switch between one,
seven and fourteen-day resampling blocks. At five daily review slots the
combined queue beat CPU ranking on 88 of 209 days, tied on 73 and lost on 48.
The seven-day block bootstrap puts the pooled gain at **+30 to +85** failures
selected over the sample horizon (95% interval). Payment ETL spans **−20 to +11**.
That uncertainty is why the observed payment loss deserves a closer look.
[Method and limits](evals/decision_bench/README.md#how-stable-is-the-difference).

| Benchmark | Cases | Question |
| --- | ---: | --- |
| AgentOps | 33 | Who gains or loses coverage under a fixed budget? |
| Threat Intel | 9 | Does evidence quality still trigger review if report order changes? |
| Kroger Retail | 7 | Does reversing the weeks reverse the explanation? |
| Fraud Investigation | 6 | At which recovery rate does the extra work pay off? |
| BI Change Impact | 9 | Can we catch a wrong total even when the columns match? |

The pinned synthetic run passed all **64 checks** and returned **REVIEW**. Correct calculations and acceptable operational outcomes are separate decisions. No model calls or automatic releases occur in this benchmark.

## Interactive BI dashboard

[Dashboard source](docs/dashboard/index.html) — a browser-based view of 5,000 reproducible synthetic incidents. Filter by pipeline, outcome, date, or root cause; click chart categories to cross-filter; inspect individual runs and export the current selection as CSV. All calculations happen locally in the browser. No database, API key, production data, or model artifact is required. This is instant analysis of a fixed synthetic sample, not live monitoring or model inference.

To try locally, open `docs/dashboard/index.html` in a browser or run `python -m http.server 8000 --bind 127.0.0.1 --directory docs` and visit `http://localhost:8000/dashboard/`. Regenerate the sample with `python docs/dashboard/export_sample.py` and check calculations with `node --test docs/dashboard/*.test.js`.

### Have the inputs shifted?

Filter by pipeline or date to compare the earliest and latest equal halves.
A middle run is omitted for odd counts. The panel requires 30 observations
per half and ignores status and cause. It shows means and the two-sample
Kolmogorov–Smirnov distance for four pre-run features. A distance of 0.10
or more prompts inspection. This illustrative cutoff is neither a statistical
significance test nor a trigger for retraining. Check sample size, seasonality,
pipeline mix and actual prediction errors before acting.

### Which runs deserve a review?

Move **Daily review limit** from 5 to 10 to explore the tradeoff between
review time and failure coverage. All three strategies use the same daily batch. Two rank by
descending CPU usage or expected workload. The third adds the two ranks
with equal weight and selects the smallest sums. Tied values share a rank
(for example, 1, 1, 3). Lower run IDs break ties.
Unused slots expire. Pipeline and date filters apply, while status and
root cause stay out of the comparison to avoid selecting on outcomes.

At five slots a day, each strategy reviews 1,045 of 5,000 synthetic runs.
CPU ranking selects 562 of 1,886 failures and workload selects 533.
Only 142 failures appear in both queues. The combined ranking selects
620 failures (59.3% of reviews and 32.9% of failures). It gains 266
failures and loses 208 relative to CPU alone, a net gain of 58. Of those
266 additions, 71 were missed by both individual strategies.

Try changing the pipeline and budget. Check how many failures the new
queue drops before deciding whether the extra coverage is worth it.
This retrospective comparison assumes the full day's inputs are available
together. It does not run the trained model or establish preventable failures.

## 1. Mission and problem

Production data platforms run ingestion, ETL, synchronization, and reporting jobs. Failures may stem from resource pressure, workload, or transient processing issues. Teams need not only alerts but also reproducible risk estimates, relevant evidence, and explanations that can be tested.

**Mission:** Build an end-to-end system that evolves from **data generation → failure-risk prediction → tool-based investigation → stateful agent orchestration → rigorous evaluations → observable deployment**.

**Questions this project explores:**
- Can pre-execution signals estimate failure risk without leaking information from after a run?
- How should a prediction service be wrapped as a safe, reusable tool?
- How can a graph direct high-risk cases to further review while preserving traceable state?
- How do we evaluate predictive models *and* agent behavior separately?

## 2. What is implemented today

| Layer | Implementation | Status |
|---|---|---|
| Data | Reproducible Python generators and local SQLite tables | Implemented |
| Synthetic scenarios | 5,000 `realistic_incidents` rows with simulated pre-run conditions and simplified root-cause labels | Implemented |
| Predictive ML | Majority-class baseline, Logistic Regression, Random Forest | Implemented |
| Evaluation | Chronological 70/15/15 split; select model on validation average precision; tune threshold on validation F1; final test metrics and figures | Implemented |
| Inference | `predict_failure()` validates inputs, loads the local trusted model artifact, returns structured risk output | Implemented |
| Workflow | LangGraph shared state, validation and prediction nodes, conditional high/low-risk routes | Implemented (deterministic) |
| SQL investigation | Read-only, parameterized SQLite queries; time cutoff; failure counts and recorded labels | Implemented |
| Similar incident retrieval | Fixed-scale feature distance; prior failures; traceable run IDs | Implemented |
| Workflow reliability | Explicit investigation status; structured storage errors; preserve available evidence | Implemented |
| Local run tracing | Per-run JSON records with node durations, routes, evidence status and error types | Implemented (local only) |
| Regression tests | SQL filtering, time cutoff, empty results, risk routing, and incomplete evidence | Implemented |
| Agent reasoning, RAG, external telemetry, deployment | Not yet implemented | Roadmap |

**Terminology:** The current LangGraph system is a deterministic tool-using workflow, **not** an autonomous LLM agent. The elevated-risk branch now retrieves SQL evidence before risk review. Semantic retrieval/RAG, LLM-driven decisions, and guarded remediation are future milestones.

## 3. Architecture

```mermaid
flowchart TD
    G[Seeded synthetic generator] --> DB[(Local SQLite: agentops.db)]
    DB --> EV[Training / validation / final-test evaluation]
    EV --> M[Validated model artifact: local .joblib]
    IN[Pipeline pre-run input] --> V[LangGraph: validate_input]
    V --> P[LangGraph: prediction_node]
    P --> T[predict_failure tool]
    M --> T
    T --> R{Risk at or above threshold?}
    R -->|Yes| I[Read-only SQL investigation]
    DB --> I
    I -->|SQL available| S[Retrieve nearest failures]
    I -->|SQL unavailable| H
    DB --> S
    S --> H[Risk review with evidence status]
    R -->|No| L[Standard checks response]
    H --> OUT[Structured output]
    L --> OUT
```

In the workflow, **state** carries the input, prediction, SQL evidence, retrieved incidents and route; **nodes** do bounded work; **edges** define execution order; the **conditional edge** selects a route. The ML model performs inference—it does not orchestrate the graph.

For the current graph definition, see [the LangGraph workflow diagram](docs/langgraph_workflow.md). For architecture and evaluation decisions, see [architecture](docs/architecture.md), [evaluation methodology](docs/evaluation_methodology.md), and the [model card](docs/model_card.md).

## 4. Data design

Two original tables (`pipeline_runs`, `prediction_features`) were used to practice ingestion, schema design, SQL joins, and label validation. A separate `realistic_incidents` table supports later ML work.

The synthetic incident generator uses a fixed seed and a specified probability function so outcomes are reproducible and have a relationship to **pre-run features**:

| Pre-run feature | Description |
|---|---|
| `expected_workload` | Anticipated number of records or workload units |
| `cpu_usage_pct` | Simulated CPU utilization |
| `memory_usage_pct` | Simulated memory utilization |
| `recent_failure_rate` | Simulated historical failure-rate signal |

**Labels / post-run evidence:** `target_failed` indicates the simulated observed outcome, while `root_cause` is a simplified assigned incident label. Neither is used as a model input. Realistic incident ground truth and temporal dependencies remain areas for improvement.

**Previously observed synthetic dataset:** 5,000 rows; 1,886 failed runs (37.72%). Root-cause categories included transient processing error, memory pressure, CPU saturation, and high workload. These are synthetic counts, not operational benchmarks.

## 5. ML training and evaluation

We compare a majority-class baseline, Logistic Regression, and Random Forest. In the improved evaluation harness, data is sorted by `started_at`, then split chronologically:

- Training: 3,500 rows (70%)
- Validation: 750 rows (15%) — model selection and threshold tuning
- Final test: 750 rows (15%) — evaluation of the frozen selection

Logistic Regression was selected by **validation average precision**; the decision threshold **0.26** was chosen using validation F1. The final reported metrics from the synthetic held-out test set were:

| Metric | Value |
|---|---:|
| Precision (failure class) | 0.4688 |
| Recall (failure class) | 0.8633 |
| F1 (failure class) | 0.6076 |
| Average precision | 0.6688 |
| ROC-AUC | 0.7537 |
| Brier score | 0.1890 |

**Interpretation:** A threshold tuned for greater failure recall catches many simulated failures but produces false alerts. Neither these numbers nor the threshold should be taken as production performance guarantees. Because failure labels were generated using a logistic probability function, Logistic Regression has a favorable inductive bias in this experiment.

### Evaluation figures

![Final test confusion matrix](assets/final_confusion_matrix.png)

![Precision-recall curve](assets/precision_recall_curve.png)

![Calibration curve](assets/calibration_curve.png)

See [model card](docs/model_card.md) for assumptions, intended use, and limitations.

## 6. Project structure

```text
agentops-intelligence-lab/
├── assets/                            # Evaluation charts
├── data/                              # Local SQLite data (not committed)
├── docs/                              # Architecture, methodology, model card, graph diagram
├── evals/
│   └── evaluate_model.py              # Validation-based model selection and final evaluation
├── models/                            # Local model artifacts (not committed)
├── src/
│   ├── ingestion/
│   │   ├── generate_dataset.py
│   │   ├── generate_prediction_features.py
│   │   └── generate_realistic_incidents.py
│   ├── prediction/
│   │   └── Train_model.py              # Initial ML baseline experiment
│   ├── tools/
│   │   ├── prediction_tool.py          # Validated inference interface
│   │   ├── sql_investigation_tool.py   # Read-only incident evidence
│   │   └── incident_retrieval_tool.py   # Similar failed runs and source IDs
│   ├── observability/
│   │   ├── tracing.py                 # Local per-run node instrumentation
│   │   └── run_workflow.py            # Traced runner and high/low-risk examples
│   └── agents/
│       └── graph.py                    # Current deterministic LangGraph workflow
├── tests/
│   ├── test_prediction_tool.py         # Input, artifact, probability and routing contract
│   ├── test_investigation.py           # SQL and workflow regression checks
│   ├── test_incident_retrieval.py       # Ranking, filtering, and shared cutoff
│   ├── test_workflow_reliability.py     # Missing sources, partial evidence, error boundaries
│   └── test_run_tracing.py             # Paths, timings, failed nodes, isolation and CLI
├── requirements.txt
└── README.md
```

## 7. Reproduce locally

**Prerequisites:** Python 3.12 (the project was developed using Python 3.12) and a shell. SQLite is accessed through Python's standard-library `sqlite3`; SQLiteStudio is not required.

```bash
# Clone the project
 git clone https://github.com/AimanManzoor/agentops-intelligence-lab.git
 cd agentops-intelligence-lab

# Isolated environment
 python3 -m venv .venv
 source .venv/bin/activate
 python -m pip install -r requirements.txt
 mkdir -p data

# Recreate local synthetic incidents and train/validate the model
 python src/ingestion/generate_realistic_incidents.py
 python evals/evaluate_model.py

# Run inference and the graph
 python src/tools/prediction_tool.py
 python src/agents/graph.py
```

**Current fresh-clone setup caveat:** `generate_realistic_incidents.py` uses the project's `data/agentops.db` path. If `data/` is absent in a fresh clone, create it first with `mkdir -p data`. The `data/` folder and `.db` files are intentionally ignored by Git. The `.joblib` model must be generated locally by the evaluation script before inference or graph execution.

**Do not load untrusted `.joblib` files:** Python pickle/joblib deserialization can execute code. Only use artifacts produced by code and environments you trust.

### SQL evidence and regression checks

Run the standalone evidence tool:

```bash
python src/tools/sql_investigation_tool.py
```

Run the regression tests:

```bash
python -m unittest discover -s tests -v
```

The elevated-risk path is **prediction → investigate → retrieve_incidents → risk_review**; the lower-risk path skips SQL. The investigation tool opens SQLite in read-only mode and uses parameterized queries. It returns the source table, synthetic-data marker, UTC cutoff, total runs, failed runs, historical failure rate, and recorded failure labels.

An optional graph input, `as_of_utc`, sets the evidence cutoff; otherwise the tool uses the current UTC time. Only records whose `started_at` is strictly before that cutoff are included. Naive timestamps are interpreted as UTC. The synthetic schema does not include completion timestamps, so this filter is based on run start time.

A pipeline with no matching history returns zero counts, a null historical failure rate, and an empty label list. This is a successful query with no matching records, not a source failure.

The graph handles `FileNotFoundError` and SQLite errors from the two evidence tools. If SQL fails, it skips similar-incident retrieval and returns `investigation_status="unavailable"` with null evidence and retrieval. If only similar-incident retrieval fails, it preserves the SQL summary and returns `investigation_status="partial"`. Successful high-risk investigations return `complete`; lower-risk cases return `not_requested` and skip both tools. Structured `tool_errors` identify the tool and exception type. Model errors, input-validation errors, and unexpected programming errors still propagate; there is no automatic repair or retry.

See [workflow reliability](docs/workflow_reliability.md) for response examples, failure tests, research interpretation, and limitations.

The historical failure rate is an observed fraction across the selected pipeline's recorded runs, not a replacement for the model's case-specific risk estimate. Recorded synthetic labels supply context and do not establish the cause of a new case.

The regression suite uses a temporary SQLite database and controlled prediction outputs. They check workflow and SQL behavior rather than predictive accuracy, and do not require a trained model artifact. The separate local smoke checks exercised the trained model's elevated-risk and lower-risk examples.

See [similar incident retrieval](docs/incident_retrieval.md) for ranking, source references, and limitations.

### Local run traces

With the local model artifact and database already generated, run both examples:

```bash
python -m src.observability.run_workflow --example both
```

Each invocation saves `runs/<run_id>.json` and prints its path, node order, elapsed time,
route, and investigation status. `runs/` is ignored by Git. The trace distinguishes
completed execution with incomplete evidence from an unhandled workflow failure.
It records node names, durations, statuses and error types without recording input
features, database rows, final messages or raw exception messages. The synchronous
runner saves a trace before re-raising ordinary workflow exceptions when trace storage
is available. The existing untraced graph remains available through `build_graph()`.

This is local instrumentation, not an OpenTelemetry deployment or a production
latency benchmark. See [local run tracing](docs/run_tracing.md) for the schema,
Python interface, timing definitions, tests, and limits.

## 8. Learning goals and engineering decisions

| Concept | Where it appears | Why it matters |
|---|---|---|
| Data ingestion | `src/ingestion/` | Repeatable upstream inputs |
| Reproducibility | Fixed random seed and `requirements.txt` | Repeatable development runs |
| Leakage prevention | Pre-run features only | Avoid misleading predictions |
| Honest evaluation | Validation/test separation | Avoid selection bias |
| Inference boundary | `prediction_tool.py` | Reusable, validated tool contract |
| Stateful orchestration | LangGraph `AgentState` | Predictable data flow between nodes |
| Conditional routing | `route_by_risk()` | Clear risk-dependent workflow |
| Version control | Git commits and public repository | Traceable milestones |

**What this project demonstrates today:** the ability to connect data generation, validation, ML evaluation, model inference, conditional graph routing, SQL evidence, and similar incident retrieval. **What comes next:** semantic incident retrieval/RAG and evaluated LLM-assisted investigation.

## Prediction reliability milestone

The inference tool now validates inputs before accessing a model artifact,
checks artifact metadata and threshold bounds, locates the failure class by label,
and rejects invalid probability shapes, NaN/infinite values, out-of-range values,
or probability rows that do not sum to one within tolerance.

Prediction failures stop the graph before either evidence tool runs. There is no
fallback lower-risk prediction, retry, artifact repair, or model retraining.
Routing uses the unrounded probability; the display rounds to four decimals.

Twelve new tests bring the suite to **37**. They include a small locally trained
artifact roundtrip and a graph-level invalid-probability failure. The new regression
cases expose failures against the previous implementation; all 37 tests pass
locally with the fix. Dependency compatibility also passed. Hosted Actions results
must be checked separately after the push.

See [prediction contract](docs/prediction_contract.md),
[model card](docs/model_card.md), and
[evaluation methodology](docs/evaluation_methodology.md).
The model card records the previously reported synthetic results; this milestone
does not rerun the full-dataset evaluation or claim improved predictive quality.

### Baseline v1 finish line

The following would make a bounded, reviewable baseline release:

1. Completed: versioned workflow scenario evaluation with expected routes, tool
   calls, evidence cutoffs, incomplete-source outcomes, and trace outcomes.
2. Verify the documented fresh-clone data generation, training, inference, and
   traced high/low-risk examples in one clean environment; record actual results.
3. Review the results and limitations together and publish a baseline release.

RAG, LLM-assisted investigation, OpenTelemetry, a UI/API and containerized hosting
are optional later milestones rather than prerequisites for this deterministic
baseline. If adding an LLM, first define reference tasks, permitted actions and
independent evidence checks; compare it against the deterministic workflow.

## 9. Roadmap

- [x] Seeded synthetic pipeline data and SQLite storage
- [x] Baseline model training and visual evaluation
- [x] Train/validation/test evaluation and threshold tuning
- [x] Validated inference tool
- [x] Deterministic LangGraph graph and conditional routing
- [x] Regression tests for SQL evidence retrieval and both graph branches
- [x] Automated tests for inference input validation, trusted-artifact contracts, class ordering, and probability outputs
- [x] Read-only SQL investigation tool and incident evidence retrieval
- [x] Structured incident retrieval with source IDs
- [x] Explicit incomplete-investigation responses and tool-failure regression tests
- [x] Local node-level run traces and traced high/low-risk runner
- [ ] Historical search / RAG and context selection with source attribution
- [ ] LLM-based investigation and tool-choice policies with safeguards
- [x] Versioned deterministic workflow evaluation: routing, tool calls, cutoffs, evidence outcomes, and traces
- [ ] Broader agent evaluation: semantic groundedness, model quality, and performance under realistic load
- [ ] OpenTelemetry traces, real telemetry ingestion and drift checks
- [x] GitHub Actions regression workflow
- [ ] FastAPI, Docker, deployment automation and monitoring

## 10. Current limitations

1. The incident dataset is synthetic; results are not generalizable without real-world evaluation.
2. The `recent_failure_rate` is simulated, not derived from real historical windows.
3. Root-cause labels are rule-assigned and are not independently verified causal explanations.
4. There is no live source ingestion, semantic incident retrieval/RAG, LLM reasoning, human approval workflow, or deployed service yet.
5. The local SQLite database and model binaries are intentionally excluded from the repository.

---

**Portfolio focus:** practical AI engineering fundamentals—data quality, explicit tool contracts, reproducible evaluations, explainable stateful workflows, and incremental deployment readiness.



## Automated regression checks

Workflow: `.github/workflows/tests.yml`.

On pushes to main, pull requests, or manual runs, GitHub starts an Ubuntu
job using Python 3.12. It installs requirements.txt, checks dependency
compatibility, runs the regression suite, and evaluates the versioned workflow scenarios.

The job fails if no tests are discovered, any test fails, or any workflow scenario fails.
No API keys, local database, or trained model artifact are required.
Tests use controlled prediction outputs and temporary fixtures.

Run locally in the project environment:

    python -m pip check
    python -m unittest discover -s tests -v
    python -m evals.evaluate_workflow

The current suite contains 44 regression tests and 8 workflow scenarios. A clean-environment local run passed
before preparing this workflow. Check the first hosted run after pushing:

https://github.com/AimanManzoor/agentops-intelligence-lab/actions

Select AgentOps regression tests and inspect any failed step.

A passing workflow checks covered software behavior. It does not establish
predictive accuracy, groundedness, or production reliability.
This job does not train models or deploy a service.

Making this check mandatory before merging requires a separate repository
ruleset or branch-protection configuration.

## Versioned workflow evaluation milestone

Run `python -m evals.evaluate_workflow` from the repository root. The runner
loads eight manually specified contracts from `evals/workflow_scenarios_v1.json`,
executes the traced graph against a fresh temporary SQLite fixture per case,
and prints a JSON report with per-check failures and a reference SHA-256.
Exit codes: 0 = all cases pass, 1 = contract mismatch, 2 = invalid reference.

Covered cases: high risk with prior evidence, low risk with no evidence calls,
empty history, missing database, missing table, retrieval failure, prediction
failure, and invalid request. Checks cover node order, tool-call counts, shared
cutoffs, SQL counts, source IDs, selected message facts, trace outcomes,
payload omission, and unchanged fixture databases. Exact-cutoff and future
records are decoys and must not appear in the healthy case.

Local validation: **44 regression tests and all 8 scenarios passed**. Negative
controls detected wrong reference counts, broken routing, future evidence,
and a payload injected into a trace. CLI tests verified nonzero failure exits.
Hosted Actions status is a separate result: inspect the workflow after pushing.

Predictions are controlled stubs. SQL evidence and incident retrieval use the
real implementations, except an explicitly injected retrieval storage error.
No API keys, local project database, trained project model, or provider calls
are required. This is a deterministic contract regression suite, not a held-out
model benchmark, a production reliability estimate, or a semantic groundedness
score. Timing fields are not graded as performance targets.

See [workflow evaluation methodology](docs/workflow_evaluation.md).


## Reproduction evidence

[Local reproduction check](docs/reproduction_check.md)


## Dashboard export security

CSV formula-risk handling, six security regression tests and CI coverage.
See [security scope and limitations](docs/security.md).

Run locally: `node --test docs/dashboard/*.test.js`.


## Cost-aware alert policy experiment

Compare validation-selected alert thresholds under versioned illustrative costs
and investigation-capacity limits. Report precision, recall, false alerts, missed
failures and alert volume against the existing 0.26 threshold and constant policies.
This is a retrospective synthetic experiment; it does not deploy a threshold.

Run: `python -m evals.evaluate_alert_policy`.
See [protocol and interpretation](docs/alert_policy.md).

## Alert-policy experiment results

Retrospective evaluation on 750 synthetic test records, including 278 failures.
Thresholds were selected on validation data. The test partition had previously
been inspected; these results are exploratory, not independent confirmation.

| Approach | Alerts | Missed failures | False alerts | Recall |
|---|---:|---:|---:|---:|
| Existing threshold: 0.26 | 512 | 38 | 272 | 86.3% |
| Capacity-limited policy | 163 | 163 | 48 | 41.4% |
| High-sensitivity policy | 730 | 3 | 455 | 98.9% |
| Always alert | 750 | 0 | 472 | 100.0% |
| Never alert | 0 | 278 | 0 | 0.0% |

### Findings

- Capacity-limited alerts reached 21.7% of test runs, exceeding the
  20% validation constraint. Fewer alerts came with more missed failures.
- With false-alert cost 1 and missed-failure cost 2, the capacity policy
  cost 374 units versus 348 for the existing threshold.
- High sensitivity caught 98.9% of failures but alerted on 97.3% of runs.
- With false-alert cost 1 and missed-failure cost 10, high sensitivity
  cost 485 units versus 652 for the existing threshold and 472 for
  always alerting.

Costs are illustrative penalty units, not dollars or measured savings.
Compare costs only within the same assumptions.

Neither selected policy established a deployment-ready improvement.
The capacity limit did not hold on later records, and high sensitivity
did not beat always alerting on cost.

### Engineering takeaway

Evaluate prediction quality alongside investigation workload, missed
incidents and simple baselines. The experiment leaves the workflow's
current threshold unchanged.

Run locally:

    python -m evals.evaluate_alert_policy

The detailed report stays local at
evals/results/alert_policy_evaluation.json.

See [evaluation protocol](docs/alert_policy.md).

Next research direction: define a fixed-budget ranking experiment before
evaluating it on an independent synthetic dataset.

## Capacity-limited review queue

Select at most a fixed number of eligible runs from one supplied score batch.
The queue ranks by descending probability with deterministic run-ID tie-breaking,
rejects invalid inputs and labels, and reports deferred work. It does not change
live routing, load a model, or take automatic actions.

Try: `python -m src.tools.review_queue --demo --budget 2`.
The demo uses handcrafted scores, not trained predictions.
See [queue contract and research limits](docs/review_queue.md).

Current offline coverage: 61 Python regression tests, 8 workflow scenarios,
and 9 dashboard tests. Hosted CI results must be checked after pushing.

## Review queue ranking evaluation

Compare learned risk ranking, highest workload and seeded random selection at
the same budget: 50 reviews per 250-run synthetic batch, across 10 new generator
seeds. The protocol fixes model settings, seeds and capacity before evaluation.
Labels are joined after selection; the generator's true probability is excluded
from model inputs.

Run: `python -m evals.evaluate_review_queue --write-summary`.

See [evaluation protocol](docs/review_queue_evaluation.md) and
[reproducible results](docs/review_queue_results.md).
These are same-generator simulations, not evidence of real-world or temporal
generalization. Live routing and model artifacts remain unchanged.

Validation coverage includes 72 Python regression tests, 8 workflow scenarios and
18 dashboard tests. Hosted Actions results must be inspected after pushing.

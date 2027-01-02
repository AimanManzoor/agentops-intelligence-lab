# Decision Bench · protocol 2.1

A local benchmark across five projects. Start with the five-slot shared queue,
turn on **Show losses only**, then switch to **Dedicated**. Export your reasoning
before closing the page. A note cannot override the computed outcome.

## Run from the AgentOps repository root

Use Python 3.12, Node.js 24 and Git. The first command checks out five public
reference revisions in a separate, ignored directory. It requires internet
access and runs once. Subsequent evaluations run offline.

```bash
python3 evals/decision_bench/checkout.py
python3 evals/decision_bench/run.py --root evals/decision_bench/reference
```

Expect **REVIEW** and exit code 2. On macOS open the local report separately.

```bash
open evals/decision_bench/results/DecisionBench.html
```

For five existing sibling clones, skip checkout and use
`python3 evals/decision_bench/run.py --root ..`. Expected folder names are in
[sources.json](sources.json), including the trailing dash in BI-change-impact-lab-.
The runner checks seven input files against recorded hashes before executing
code. Run only trusted checkouts. Use `--allow-changes --output rerun` only
after inspecting differences. The reference commits identify the baseline,
while actual file hashes identify evaluated inputs. Changes require review.

## Read the results

* **BLOCK (1)** means a required check failed or case counts changed. A process
  error can also stop execution. Only use results from a completed run.
* **REVIEW (2)** flags changed inputs or any loss against CPU ranking.
  This strict policy is illustrative. It is not a significance test.
* **CHECKS PASSED (0)** means the defined checks passed. It grants no deployment authority.

The JSON and HTML contain results, timings including Node startup, and input
identifiers. No paid provider or production data is needed. The dashboard
filters a fixed run. Rerun the command to evaluate changes.

## How stable is the difference?

Compare combined ranking and CPU on the same runs every day. Count a win
when combined selects more failed runs, a loss for fewer, and a tie otherwise.
A tie can conceal different selections. The runner reconciles daily differences
against the full replay and checks that shared pipeline differences sum to the
pooled result each day. Days without runs for a pipeline contribute zero.

At five daily slots the pooled queue won 88 days, tied 73 and lost 48.
The net gain was 58 failures over 209 synthetic days. The seven-day bootstrap
interval was +30 to +85. Payment ETL in that same queue lost four, with an
interval from −20 to +11. Investigate the observed loss before claiming harm.

**Method.** Draw circular blocks of paired daily differences with replacement,
wrapping from the last day to the first. Trim the last block to 209 days.
Sum each resample and report the nearest-rank 2.5th and 97.5th percentiles of
2,000 totals (seed 20261223). Each comparison uses the same calendar draws.
Use 1 and 14 days to check sensitivity around the seven-day default. At one
slot the lower bound moves from +1 at seven days to −1 at fourteen days.

These are exploratory, pointwise intervals from one synthetic history.
They assume comparable days over time. Neither independence across pipelines
nor stability under drift is established. No correction for multiple comparisons
is applied. A zero-crossing interval leaves the direction unresolved.
The gate remains based on observed losses. It never auto-approves a release.

## Research notebook

1. **AgentOps.** [Queue adapter](queue.cjs) evaluates 1, 5 and 10 slots per day.
   In shared mode it retains every competing run and masks outcomes outside
   each pipeline for scoring. This depends on the pinned ranker using labels
   only after selection. The runner reconciles each sum with the pooled totals.
   Dedicated mode reranks each pipeline independently with its own full budget.
   Do not add those results to the shared queue.
2. **Threat Intel.** Nine labeled pairs test evidence freshness, scope and
   order invariance. They cannot establish the truth of a report.
3. **Retail.** Seven examples test cents, sign reversal and invalid inputs.
   A correct decomposition cannot establish causality.
4. **Fraud.** Fixed illustrative counts compare 16 reviews with 16 labeled
   hits against 34 with 20. Extra cost is 18 × 15 + 14 × 25 = 620 units.
   At 2,000 assumed loss per case, 620 / (4 × 2,000) gives 7.75% break-even.
   The six recovery scenarios test the cost function, not model performance.
5. **BI.** Run the original SQL and two controlled mutations across three
   views. Multiplying one total by 0.9 should fail two calculation checks
   while preserving both schemas. The unrelated directory should still pass.

**Next experiment.** Freeze the ranker and a tolerable payment ETL loss
before evaluating untouched seeds. Compare the same days at equal budgets,
track gained and dropped failures, and estimate uncertainty using paired
blocks of days. The current comparisons overlap and use one synthetic sample.

## Automated replay

On pushes to main or a manual Actions run, Decision Bench fetches the five
pinned public revisions and runs in a temporary directory. The summary lists
the seven losses against CPU ranking. No HTML or raw run data is uploaded as
an artifact. This checks reproducibility on fixed inputs. It does not test
the latest commits of the five projects or authorize deployment.

After checkout, run the same check locally from the AgentOps root.

```bash
python3 -m evals.decision_bench.ci
python3 -m unittest discover -s tests -p 'test_decision*.py'
```

The wrapper returns zero only for the expected REVIEW result with matching
inputs and counts. A changed count in either direction requires investigation.
For example, one extra inventory catch could conceal one fewer payment catch
in the shared total. Inspect the affected queue and review the protocol before
changing the expected counts in [ci.py](ci.py). Never refresh them automatically.

## Shared queue costs

Regenerate DecisionBench.html after updating the repository. The simulator
uses the selected daily budget and all shared groups even when **Show losses
only** is checked. Dedicated mode hides it because each pipeline has a separate
budget. Enter whole values from zero to one million. The tolerance is the
maximum net increase in missed payment failures over the entire replay vs CPU.
It defaults to zero. This compares counts, not the identities of affected runs.

**Export results and note** includes the assumptions, modeled costs and risk
comparison under `review.scenario` for a valid shared scenario. Dedicated
exports set that field to null. Resetting assumptions preserves daily slots.

After the reference checkout, try the five-slot break-even scenario.

```bash
python3 -m evals.decision_bench.ci --review-cost 10 --other-miss 100 --payment-miss 1550
```

Actions defaults to 10 USD per review, 100 USD per other miss and 2,000 USD
per payment miss. All inputs are nonnegative whole dollars. For each ranking,
multiply every review by its cost, then add the costs of missed payment and
other failures. The calculation uses only shared pipeline counts reconciled
to the total. Dedicated queues are separate staffing experiments.

Positive CPU minus combined cost favors combined. Equal review volume cancels
the review charge within each budget, but it matters across budgets. At five
slots, the difference is 62 times the other miss cost minus four times the
payment miss cost. This assumes every caught failure avoids the full modeled
loss. Actual intervention effectiveness, incident severity and staffing
costs would require operational evidence. The replay tests fixed synthetic
outcomes and leaves release approval with a human.

## Decision advisor

Regenerate the HTML after pulling. The offline rules use the shared payment
ETL row at the selected budget. A catch prevents one modeled miss, so an
interval for combined minus CPU catches of [−20, +11] becomes [−11, +20]
for extra misses. This describes resampled historical days. It cannot guarantee
future performance.

Review the costs and evidence, then check the acknowledgment box. The first
applicable rule wins.

| Condition | Suggested next step |
|---|---|
| Observed extra misses exceed tolerance | Keep CPU and investigate missed runs |
| Combined costs more | Keep CPU under the current assumptions |
| Costs tie | Gather fresh comparisons |
| Interval upper bound exceeds tolerance | Collect more evidence |
| Otherwise | Evaluate combined on unseen days |

A blocked benchmark, changed sources, unavailable interval or invalid inputs
suppress advice. Dedicated queues are outside scope. Editing costs, capacity,
filters or block size resets acknowledgment. The JSON export records
`review.advice` with evidence and the rule result alongside the analyst's own
choice. Acknowledgment is a local UI action. It neither authenticates a
reviewer nor changes the benchmark verdict or authorizes deployment.

## Shadow evaluation

After generating the pinned report, run the comparison from the project root.

```bash
node evals/decision_bench/shadow.cjs evals/decision_bench/results/benchmark.json
```

The eight labels in [shadow.cjs](shadow.cjs) test the five-slot shared queue
with seven-day blocks. Move tolerance from three to four (observed misses)
or 19 to 20 (interval upper bound). Move payment cost one dollar either side
of $1,550. A final case checks that a limit breach takes priority over cost.

The intentionally incomplete control considers cost alone. CI expects four
passes and three premature trials. The fourth error chooses higher cost
as the reason instead of the limit breach. A change to these outcomes or
the reference actions fails the replay. The release stays under human review.

### Optional model comparison

Use a trusted, already installed local Ollama model. Start the local service,
run `ollama list`, then enter the exact local model name when prompted below.
Choose a local model, since a cloud-backed model could send inputs off device.

```bash
printf 'Installed model name: '
read -r model
node evals/decision_bench/shadow.cjs evals/decision_bench/results/benchmark.json "$model"
```

The runner sends only the policy and four synthetic numbers via standard
input to eight separate CLI calls. It never submits review notes, raw
pipeline records or expected labels. Each call has a 60-second timeout.
Elapsed time includes process startup and any model loading. Invalid JSON,
extra fields, incorrect evidence or a wrong action fail the candidate run
with a nonzero exit. Command failures stop evaluation. Raw responses are
excluded from the summary.

The prompt supplies the rules, so this tests instruction following and
numeric consistency. It cannot measure general factual accuracy, actual
savings or deployment readiness. Repeat across seeds and held-out cases
before generalizing. No candidate can approve a release.

## Compare advisors

After generating the pinned benchmark, run these commands from the project
root. The second command opens the local HTML file on macOS.

```bash
node evals/decision_bench/tournament.cjs
open evals/decision_bench/results/AdvisorComparison.html
```

The default comparison runs three rules without any model calls. The slider
changes the relative penalty for suggesting an offline trial when the policy
would defer. Every other failure costs one point. Inspect **Interval above
limit** at a tolerance of 19. The upper bound is 20. Allowing one miss of
slack leads to a premature trial. Requiring one miss of buffer defers even
when the upper bound equals the limit, costing two failed cases.

For an optional comparison with two installed local Ollama models, follow
the local model precautions above. Enter distinct names from `ollama list`.

```bash
printf 'First local model: '
read -r first
printf 'Second local model: '
read -r second
node evals/decision_bench/tournament.cjs evals/decision_bench/results/benchmark.json "$first" "$second" &&
open evals/decision_bench/results/AdvisorComparison.html
```

Each model receives eight sequential calls. A successful comparison writes
over the previous scorecard next to the input report. Command errors stop
the comparison and leave the previous file in place. Invalid answers count
as failures. The report shows total elapsed milliseconds including startup.
One run cannot establish latency or accuracy on new cases. Set the penalty
with the operations team before comparing candidates. It is a preference,
not an estimate of financial loss. The scorecard never changes the release
verdict.

### Replay adaptive routing

Regenerate the comparison after updating. In **Which cases need a person?**
keep Cost only and One miss of buffer as the first pair, with One miss of
slack as the third. Move the budget from zero to three to eight. You can
also select model responses if you included local models in the comparison.

- A malformed action or evidence mismatch goes to a person immediately.
- A disagreement consumes one third opinion in case order if available.
  No remaining budget, an invalid response or three different votes all
  require human review.
- A majority for an offline trial always requires human review. Other
  agreements are retained as suggestions only.

The router receives case names, actions and evidence checks. Expected labels
are used only afterward to score retained decisions. Compare that score with
the number deferred. A high match rate can hide low coverage. Advisors can
also share the same error. This is a simulation over previously collected
answers, so it saves no inference calls. The penalty slider scores individual
advisors separately and cannot change a routing decision.

### Routing traces

Regenerate the scorecard after updating. Under **Which cases need a person?**
move the budget slider and inspect the reason counts. Click **Download OTLP
JSON** to save the current replay as `routing-trace.json`. An invalid panel
clears the prior trace and disables export.

The [OTLP JSON](https://opentelemetry.io/docs/specs/otlp/) payload contains
one parent span for the routing pass and one child per case in table order.
The parent records the budget, opinions used and deferred count. Each child
includes disagreement between the first two actions, evidence validity for
consulted responses, third opinion use, outcome and reason. Case indices
start at one. Model names, prompts, replies and answer keys are excluded.

Time covers the local routing algorithm and timing hooks. It excludes
inference, human response time, rendering and serialization. Browser clock
resolution can yield zero-length spans. The page does not send data to a
collector. Exporting only saves the most recent replay, so download each
configuration separately if comparing budgets.

### Compare routing snapshots

The first valid replay becomes the baseline. In **What changed since the
baseline?**, select **Use current replay as baseline** to replace it for this
session. Select **Save current snapshot** to keep the current configuration
and outcomes across sessions. Load that JSON with **Load baseline** after
regenerating the scorecard. OTLP trace files serve a different purpose and
cannot be used as snapshots.

The comparison runs after routing. A newly incorrect retained action triggers
a warning even if another error was corrected. An increase in human reviews
also triggers a warning. The table includes changes in the reason for a
deferral even when the case stays in review. Existing mismatches remain
visible in the full routing table.

A settings change is flagged separately. Keep advisor order and budget fixed
when testing for regressions. Case order matters because earlier disagreements
consume the budget. Only use trusted snapshots from the same benchmark.
Validation checks format, case order and expected actions, but cannot verify
the file's origin or model version. Files include advisor names and case
outcomes. Keep them private. There is no background monitoring or external
notification service.

### Investigate a routing incident

Regenerate the comparison after updating. The investigation panel covers the
current run, including unresolved reviews that predate any loaded baseline.
It replays the selected recorded votes from the current budget through eight,
holding the panel and case order fixed. Each card shows the first total
budget where that case no longer waits for a third opinion. Budgets are
shared across cases, so never sum the card values.

The router cannot see the expected actions. After replay, the investigator
checks whether the suggestion matches policy. A disagreement with policy
requires escalation even if the case would leave the queue. A trial vote
still goes to a human. Missing evidence and split votes have separate
follow-up instructions. Changing the panel or budget recomputes the cards.

This deterministic exercise isolates the effect of budget on recorded
responses. It cannot establish the root cause of a live incident. It makes
no new model calls, changes no limits and sends no alerts outside the page.

### Review a regression draft

Regenerate the scorecard. With the default panel and budget of three, choose
**Export regression draft** on **Risk takes precedence**. The default download
is the eighth case. Adjust the path if the browser renamed the file.

```bash
node evals/decision_bench/regression.cjs ~/Downloads/routing-case-8.json
```

The draft contains the current budget, zero-based case index and all three
ordered vote lists with evidence flags. No prompts, advisor names, free text
or reference labels are included. The selected case uses the current budget,
not the higher hypothetical budget in the investigation. Keep drafts local.

Decide the expected routing outcome independently. REVIEW means escalate
to a person, including any proposed trial. Other permitted outcomes are
LIMIT_EXCEEDED, HIGHER_COST, COST_TIE and UNCERTAIN. In this example, check
that the first three disagreements consumed the budget. Only if you agree
that the router should defer, run the following from the project root.

```bash
node evals/decision_bench/regression.cjs ~/Downloads/routing-case-8.json --expect REVIEW exhausted-budget
python3 -m unittest discover -s tests -p 'test_routing_cases.py'
```

This creates tests/routing_cases/exhausted-budget.json without overwriting
an existing file. If actual behavior differs from your expectation, the
command fails and preserves the failing case for diagnosis. Investigate
before committing. Review and commit only the intended labeled fixture.
CI discovers it through the Python test suite. This is a local review
convention, not identity verification. The eight benchmark labels and release
decision stay unchanged.

### Policy mutation coverage

Regenerate the [offline comparison](#compare-advisors) and open **Which
policy mistakes slip through?** Expand a missed fault to inspect the inputs.
Use the exclusion menu to check whether another test covers the same mistake.
The examples always describe the original eight-case suite.

Choose **Original 8 + 3 regression checks** to compare the original 4/7
detection score with 7/7 on the same faults. The extra checks use fixed
expected decisions derived from the documented policy. Each uses five
slots, a $10 review cost and $100 per non-payment miss.

| Check | Payment miss | Limit | Block days | Reason for the expected action |
|---|---:|---:|---:|---|
| Limit before tie | $1,550 | 3 | 7 | Four extra misses exceed three, so LIMIT_EXCEEDED takes precedence over equal cost. |
| Tie before uncertainty | $1,550 | 4 | 7 | Four misses meet the limit. Equal costs imply COST_TIE before the uncertainty check. |
| One-day risk window | $100 | 20 | 1 | The upper bound is 22, so UNCERTAIN applies. Reusing the seven-day bound of 20 would allow a trial. |

The extended replay fails CI if a targeted expectation changes or a simulated
fault escapes detection. The exclusion menu is a local experiment only.
Neither these fixtures nor the menu change the eight-case advisor ranking,
routing inputs or release verdict. A perfect score here measures detection of
known faults used to design these checks. It provides no held-out estimate.

For the text summary used in GitHub Actions, run from the repository root.

```bash
node evals/decision_bench/coverage.cjs evals/decision_bench/results/benchmark.json
```

The experiment compares seven hand-written policy variants against the eight
labels. The unmodified comparison logic must match the actual advisor on
every tested input. Any change in a labeled answer detects that variant.
The denominator is these seven hypothetical rule changes, not all possible
faults, model accuracy or production incident frequency.

For each undetected fault the tool searches 90 combinations of payment cost,
risk tolerance and block size, holding staffing at five shared slots. It
shows the first differing decision if one exists. This is a bounded search,
and the reference advisor supplies the proposed answer. Verify it against
the business policy before adding a label. No model calls or automatic
promotion occur. Routing regression drafts test a different layer and do
not count toward this score.

### Cross-budget challenge

Regenerate the [offline scorecard](#compare-advisors) and filter the staffing
challenge by daily slots. For a terminal check using the same benchmark file:

```bash
node evals/decision_bench/challenge.cjs evals/decision_bench/results/benchmark.json
```

Three one-slot cases and five ten-slot cases test the deterministic advisor.
The expected decisions are explicit in the challenge file. They are separate
from the five-slot shadow labels and mutation score. A one-slot queue gains
11 other catches and seven payment catches. With a limit of four additional
payment misses, the 14-day upper bound of four permits an offline trial,
while the one-day upper bound of five calls for more evidence.

Each scenario also raises the review fee from $10 to $1,000 for both
strategies. Their equal review counts mean that the cost difference and
recommendation should stay fixed. Removing the payment interval or withholding
reviewer acknowledgment must suppress the action. GitHub Actions fails on
unexpected behavior or changes to the checked reference counts and bounds.

These fixtures are public regression cases on the same recorded days. They
are neither a blind test on fresh data nor an evaluation of an LLM. The
challenge never changes a release decision.

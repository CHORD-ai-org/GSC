# <RD-DOMAIN-NNN> — <Experiment title>

Status: `PLANNED`  
Domain: `<01–13> — <domain name>`  
Phase: `<P01–P06>`  
Track: `<engineering | research | design review>`  
Owner: `<name>`  
Created: `<YYYY-MM-DD>`  
Last updated: `<YYYY-MM-DD>`  
Branch: `<experiment/RD-... | orx/...>`  
Commit: `<sha before run>`  
Run command: `<fixed command>`  
Environment: `<node version, model/provider, seed, prompt version>`

## 1. Question

<One question this experiment answers. Link the domain and research question.>

## 2. Hypothesis

<Falsifiable: condition, intervention, baseline, metric, threshold, falsification condition.>

## 3. Baseline

<What is the current method? What number / behavior are we comparing against? Link the baseline run or fixture.>

## 4. Intervention

<The smallest change that tests the hypothesis. What exactly changes, and what stays fixed?>

## 5. Fixtures and data

| Fixture | Source | Size | License / consent | Version / hash |
|---|---|---|---|---|
| <name> | <path/url> | <n> | <license> | <hash> |

## 6. Metrics

| Type | Metric | Definition | Target / threshold |
|---|---|---|---|
| Primary | <metric> | <how computed> | <threshold> |
| Guardrail | <metric> | <how computed> | <must hold> |
| Cost | <metric> | <how computed> | <budget> |

## 7. Procedure

1. <Step>
2. <Step>
3. <Step>

## 8. Stopping rule

- **Success:** <primary metric + guardrails + cost>.
- **Failure:** <what would falsify the hypothesis>.
- **Inconclusive:** <sample/variance/implementation conditions>.
- **Repair cap:** <when to stop and ask>.

## 9. Risks / threats to validity

- <Risk>
- <Risk>

## 10. Evidence

| Run ID | Commit | Log / result path | Status |
|---|---|---|---|
| <run id> | <sha> | <path/url> | <status> |

Observed:

- <number from the log>

Inference:

- <what you conclude; label it as inference>

## 11. Decision

<One of: promote / refute / inconclusive / repair / stop. Include the reason and the next experiment.>

## 12. Outputs (required)

Every experiment must produce at least one durable output. A chat message, a screenshot, or a demo is not enough.

| Output | Type | Location | Status |
|---|---|---|---|
| <result summary> | result / negative result / contract / fixture / report / figure / table / tool | <repo path or artifact URL> | <draft / final / archived> |
| <raw log> | log | <artifact path> | <available / restricted / lost> |

- **Minimum:** at least one row with a real path and status.
- **No output:** the experiment cannot be marked `ANSWERED`.

## 13. Paper contribution (required)

- **Claim ID:** <C? | NON-PAPER>
- **Paper section:** <e.g. 6.2 / RQ2>
- **Contribution:** <main result | supporting result | negative result | system contract | boundary>
- **Evidence level:** <L0–L5>
- **Figure/table target:** <Fig ? / Table ?>
- **Why it matters to the paper:** <one sentence>
- **If NON-PAPER:** <reason>

## 14. Seven-element task card (required before code for engineering slices)

1. **Purpose:** <real problem>
2. **Scope:** <included>
3. **Interacts with:** <files/modules/objects>
4. **Does not own:** <explicit boundary>
5. **User flow:** <concrete actions>
6. **Minimum implementation:** <smallest working version>
7. **Test method:** <command or manual check + expected result>

## 15. Links

- Domain map: `docs/rd-map/<file>.md`
- Claim: `research/rd/paper/CLAIM_LEDGER.md`
- Design / decision: `<link>`
- Report: `<link>`
- Artifact: `<link>`
- Related experiment: `<RD-...>`

# <RD-DOMAIN-NNN> — Evaluation Report

Status: `<DRAFT | FINAL>`  
Date: `<YYYY-MM-DD>`  
Author: `<name>`  
Experiment card: `<link>`  
Branch / commit: `<branch> / <sha>`  
Run IDs: `<id, id>`

## 1. Question and hypothesis

<Restate the question and the falsifiable hypothesis from the experiment card.>

## 2. Setup

| Item | Value |
|---|---|
| Baseline | <method / run> |
| Intervention | <change> |
| Fixture | <name, version, hash> |
| Model / provider | <id or "zero LLM"> |
| Seed / temperature | <value> |
| Run command | `<command>` |
| Environment | <node, deps, OS> |

## 3. Results

| Condition | Primary metric | Guardrail | Cost | n |
|---|---:|---:|---:|---:|
| Baseline | <value> | <value> | <value> | <n> |
| Intervention | <value> | <value> | <value> | <n> |
| Delta | <value> | <value> | <value> | <n> |

### 3.1 Per-task / per-query detail

<Table or link to a CSV / artifact. Include failures, not only averages.>

### 3.2 Observations

- <Observed number / behavior>

## 4. Effect and cost

<What improved, what got worse, and what it cost. Separate observation from inference.>

## 5. Threats to validity

- <Sample size / representativeness>
- <LLM judge bias / evaluator bias>
- <Implementation or environment issue>
- <Overfitting / cherry-picking>

## 6. Decision

<Promote / refute / inconclusive / repair / stop. State the threshold used before the run.>

## 7. Paper contribution

- **Claim ID:** <C? | NON-PAPER>
- **Paper section:** <e.g. 6.2 / RQ2>
- **What the paper can claim:** <one sentence, limited to this evidence>
- **What it cannot claim:** <boundary / confound>
- **Figure/table target:** <Fig ? / Table ?>
- **Evidence level:** <L0–L5>

## 8. Evidence

- Experiment card: `<link>`
- Raw logs: `<path/url>`
- Result files: `<path/url>`
- Figures: `<path/url>`
- Commit: `<sha>`

## 9. Next

<Next experiment, or why to stop. Link the child experiment if one exists.>

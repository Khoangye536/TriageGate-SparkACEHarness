# [HER Hack-Astron #10] [Spark × SparkACEHarness] TriageGate

## Project and track

- **Project:** TriageGate 2.0
- **Track:** Local Support Desk
- **Repository:** https://github.com/Khoangye536/TriageGate-SparkACEHarness

## User and task

A support lead opening an incoming ticket queue needs to decide which tickets to handle first without getting misled by tone or missing details. A calm, polite subject can mask a production lockout and duplicate charge, while an all-caps `URGENT!!!` subject can turn out to be a cosmetic dark-mode request.

TriageGate runs 100% locally and produces a self-contained offline review page (`review.html`), an Excel-safe CSV (`queue.csv`), and a cryptographic execution trace (`trace.json` + `run.json`). For each ticket, the lead sees the original text side-by-side with Spark's raw proposal, the deterministic policy result, routing owner, conflict/missing-field warnings, and the proposed next step.

For the 12-ticket demonstration (`data/sample_tickets.json`), acceptance criteria require:
- Every source `ticket_id` preserved exactly once (12/12).
- Automatic **hold** on `TKT-1009` (missing `customer_email` and `order_id`) and `TKT-1010` (missing `description` and `account_tier`).
- A **conflict flag** and demotion to `P3` on `TKT-1011` (`URGENT ASAP!!!` cosmetic request).
- A **conflict flag** and escalation to `P1` (`platform-oncall`) on `TKT-1012` (calm subject hiding a 45-agent production lockout and duplicate `$490` charge).
- Consistent, verifiable file outputs (`review.html`, `queue.csv`, `trace.json`) with matching SHA-256 digests.

TriageGate never contacts customers, issues refunds, unlocks accounts, or closes tickets automatically — an operator retains authority over every business action.

## SparkACEHarness and Spark-X2.6 setup

- **SparkACEHarness integration:** A Node.js host (`app.mjs`, `src/harness.mjs`) invokes `StructuredSkillExecutor` from [SparkACEHarness v0.1.0](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1) (commit `45b8d5fa06f744e035667becd115bef1b1b212e1`, module SHA-256 `7cd93d885c53af6067398c67f0dc261812f38466d583b89a21add9cee980b12c`). Two upstream source modules (`structured-executor.js` and `python-process.js`) are bundled under `vendor/spark-ace-harness/` with upstream `LICENSE` and `NOTICE`. A project-specific Python bridge (`bridge/execute.py`, contract in `bridge/operations.json`, SHA-256 `f86116e832e9bf931a5fab406d6d63014ce8f61147c62e8bd2200c1b2c7a3d35`) implements the single `classify` (`op_local_triage`) operation with `"additionalProperties": false` and zero external tools. Before executing inference, it prepares a plan, obtains explicit host authorization for every read/write file path (`llama-completion.exe`, `Spark-X2.6-1.7B-Q4_K_M.gguf`, `prompt.txt`, `format.gbnf`, `codes.txt`, `runtime.log`), and invokes local `llama.cpp`. The full workbench and unrelated agent features are outside this demo.
- **Local Spark-X2.6-1.7B model:** [XHToken/Spark-X2.6-1.7B-GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/blob/6173371e7265619b7728626fe2259f5d6f3a048d/Spark-X2.6-1.7B-Q4_K_M.gguf), revision `6173371e7265619b7728626fe2259f5d6f3a048d`, `Q4_K_M` quantization (`1.65 GiB`), downloaded from Hugging Face and reused locally. Verified SHA-256: `7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7`.
- **Division of labor:** Spark-X2.6 proposes one category and priority per row under a strict GBNF grammar (`format.gbnf`) with zero remote calls (`--offline --temp 0 --seed 73`). Deterministic source checks (`src/policy.mjs`) inspect the full ticket text and supply routing owners, missing-field holds, urgency-conflict flags, policy overrides, and operator next-step guidance.

## Demo (video or illustrated walkthrough required)

Below is a 6-step illustrated walkthrough built directly from the archived real Spark CPU run in `validation/` (`validation/run.json`, `validation/trace.json`, `validation/review.html`, `validation/queue.csv`) and verified CLI outputs, tracing **Input → local Spark output → Harness execution → final artifact → verification**.

### 1. Input Queue (`data/sample_tickets.json`)

The 12 synthetic UTF-8 tickets include a production HTTP 503 checkout outage (`TKT-1001`), an incomplete refund request missing `customer_email` and `order_id` (`TKT-1009`), an all-caps cosmetic feature request (`TKT-1011`), and a calm billing note masking a 45-agent production lockout (`TKT-1012`).

![Step 1: Synthetic input queue highlighting TKT-1001, TKT-1009, TKT-1011, and TKT-1012](https://raw.githubusercontent.com/Khoangye536/TriageGate-SparkACEHarness/main/docs/walkthrough/01-input-tickets.png)

### 2. Spark-X2.6 × SparkACEHarness Execution & Raw Model Output (`validation/trace.json`, `bridge/operations.json`, `validation/run.json`)

`StructuredSkillExecutor` (`SparkACEHarness v0.1.0`) dispatches the `classify` operation to `bridge/execute.py`, authorizes exact read/write targets, and runs local `llama-completion.exe` on CPU (`i7-10610U`, 3 threads, `ctx=2048`, `temp=0`, `seed=73`). In Batch 1 (`17.75s`), Spark's raw grammar-constrained output proposes **`billing P1`** for `TKT-1001` (catching the urgency, but misclassifying an HTTP 503 outage as billing). Across 4 fresh batches (`67.94s` total), all 12/12 rows completed on Spark with `0` fallbacks.

![Step 2: SparkACEHarness execution trace, authorized paths, model SHA-256, and Spark raw billing P1 output for TKT-1001](https://raw.githubusercontent.com/Khoangye536/TriageGate-SparkACEHarness/main/docs/walkthrough/02-spark-harness-trace.png)

### 3. Final Artifact — TriageGate 2.0 Review UI on `TKT-1001` (`validation/review.html`)

Opening the generated offline `validation/review.html` shows `TKT-1001` side-by-side with Spark's raw `P1 · Thanh toán` (`billing P1`) proposal and TriageGate's final `P1 · Sự cố dịch vụ` (`outage P1`) classification. Deterministic source checks override the category, route ownership to `platform-oncall`, and surface explicit review reasons (*service disruption detected; Spark proposal differs from source rules; human confirmation required*).

![Step 3: Rendered TriageGate 2.0 offline review UI showing TKT-1001 overridden from billing P1 to outage P1 and routed to platform-oncall](https://raw.githubusercontent.com/Khoangye536/TriageGate-SparkACEHarness/main/docs/walkthrough/03-artifact-tkt1001-review.png)

### 4. Final Artifact — Filtering `Khẩn cấp · P1` and Inspecting Conflict `TKT-1012` (`validation/review.html`)

Clicking **Khẩn cấp · P1** narrows the queue to the 3 urgent incidents (`TKT-1001`, `TKT-1002`, `TKT-1012`). Selecting `TKT-1012` exposes how a quiet subject (*"Quick billing note whenever you have a moment"*) masked a duplicate `$490` charge and a `'Payment Hold'` locking out 45 active agents. TriageGate flags the subject-vs-impact conflict, keeps `P1`, routes to `platform-oncall`, and instructs the lead to verify access first and split the billing reconciliation.

![Step 4: Rendered TriageGate 2.0 UI filtered to P1 with TKT-1012 selected showing urgency conflict and platform-oncall routing](https://raw.githubusercontent.com/Khoangye536/TriageGate-SparkACEHarness/main/docs/walkthrough/04-artifact-p1-conflict-tkt1012.png)

### 5. Edge-Case Guardrails & Excel-Ready CSV Export (`validation/review.html` + `validation/queue.csv`)

Comparing edge cases side-by-side: `TKT-1009` overrides Spark's `P1` to `P2` and places an automatic hold (`triage-lead`) because `customer_email` and `order_id` are missing, while `TKT-1011` (`URGENT ASAP!!!`) is flagged for urgency conflict and kept at `P3 · feature-request` (`product-feedback`). The exported `validation/queue.csv` (UTF-8 with BOM and Excel formula-injection guards) preserves both final decisions and raw `spark_priority` / `spark_category` columns for auditability.

![Step 5: Side-by-side edge cases TKT-1009 and TKT-1011 alongside the exported validation/queue.csv table](https://raw.githubusercontent.com/Khoangye536/TriageGate-SparkACEHarness/main/docs/walkthrough/05-artifact-edge-cases-csv.png)

### 6. Cryptographic Verification, Automated Tests & Honest First-Pass Audit (`verify`, `check.mjs`, `validation/first-audit.json`)

Running `node app.mjs verify validation` confirms `12/12` source IDs and all three artifact SHA-256 digests (`queue.csv`, `review.html`, `trace.json`). Running `node check.mjs` verifies all 25 pinned ECC reference files, passes `29/29` automated tests (`95.75%` lines, `89.04%` branches, `93.88%` functions), and reproduces the benchmark summary alongside the honest `19/20` first-pass audit finding (`AUD-3023`).

![Step 6: CLI verification, 29/29 passing tests with coverage, benchmark summary, and honest first-pass audit disclosure](https://raw.githubusercontent.com/Khoangye536/TriageGate-SparkACEHarness/main/docs/walkthrough/06-verification-and-tests.png)

## Reproduction

**Environment:** Windows x64, Node.js `26.13.0` (Node `>= 24.11` required; zero npm packages), Python `3.12.11` (Python `>= 3.12` required; zero pip packages), and [llama.cpp b13368](https://github.com/ggml-org/llama.cpp/releases/tag/b13368) (`llama-b13368-bin-win-cpu-x64.zip`).

**Recorded hardware & runtime parameters:** Intel Core i7-10610U (`8` logical threads), `7.69 GiB` RAM, `--profile light`, `--device cpu`, `--threads 3`, `ctx=2048`, `temp=0`, `seed=73`, max `6` tickets per prompt (`4` batches for the 12-ticket sample).

1. Clone the repository:
   ```powershell
   git clone https://github.com/Khoangye536/TriageGate-SparkACEHarness.git
   cd TriageGate-SparkACEHarness
   ```
2. **Instant offline verification & archived sample replay (no model download required):**
   ```powershell
   npm test
   node app.mjs verify validation
   node check.mjs
   ```
   You can also open `Xem-mau.html` (byte-identical to `validation/review.html`) directly in any browser to inspect the archived Spark run interactively (`node app.mjs replay` opens the saved run and explicitly labels it as a replay).
3. **Fresh local Spark-X2.6-1.7B inference:**
   - Download `Spark-X2.6-1.7B-Q4_K_M.gguf` (rev `6173371e7265619b7728626fe2259f5d6f3a048d`) and `llama-b13368-bin-win-cpu-x64.zip` into your `Downloads` folder (or point `SPARK_MODEL` / `SPARK_BIN` to custom paths).
   - Run `Chuan-bi.cmd` once to verify the `llama.cpp` ZIP SHA-256 and extract the local runtime.
   - Run fresh inference and verify the newly generated artifacts:
     ```powershell
     node app.mjs doctor --engine spark
     node app.mjs run data/sample_tickets.json --engine spark --device cpu --profile light --threads 3 --fresh --open
     node app.mjs verify
     ```
   - Optional 24-ticket hardware qualification check: run `Kiem-tra-may.cmd`.

## Results and limitations

### Measured Benchmark Across 4 Synthetic Datasets (72 Tickets Total)

All figures below are taken directly from `validation/metrics.json` and `validation/first-audit.json` on the recorded CPU machine (English + Vietnamese synthetic support tickets; `sample_tickets` scores priority on 10 of 12 rows while 2 rows test missing-field holds):

| Dataset | Variant | Tickets (Scored Prio) | Raw Spark Priority | Raw Spark Category | After TriageGate Priority | After TriageGate Category | P1 Found | Flagged Review | CPU Latency |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `sample_tickets` | `codes` (abbreviated) | 12 (10) | 3 / 10 | 7 / 12 | 9 / 10 | 12 / 12 | 2 / 3 | 12 | 56.9 s |
| `sample_tickets` | `words` (full labels) | 12 (10) | 9 / 10 | 7 / 12 | **10 / 10** | **12 / 12** | **3 / 3** | 11 | 66.0 s |
| `validation` | `codes` (abbreviated) | 16 (16) | 6 / 16 | 7 / 16 | 16 / 16 | 16 / 16 | 4 / 4 | 16 | 44.5 s |
| `validation` | `words` (full labels) | 16 (16) | 9 / 16 | 8 / 16 | **16 / 16** | **16 / 16** | **4 / 4** | 15 | 48.2 s |
| `extended` | `words` (full labels) | 24 (24) | 18 / 24 | 13 / 24 | **24 / 24** | **24 / 24** | **5 / 5** | 19 | 66.8 s |
| `audit` *(1st-pass frozen)* | `words` (full labels) | 20 (20) | 8 / 20 | 11 / 20 | 19 / 20 | 19 / 20 | **3 / 4** | 20 | 60.8 s |
| `audit` *(post-fix replay)* | `words` (full labels) | 20 (20) | 8 / 20 | 11 / 20 | **20 / 20** | **20 / 20** | **4 / 4** | 20 | 60.8 s |

### Honest Findings and Limitations

- **Abbreviated codes vs. full label words:** Switching the GBNF grammar from short codes (`codes`) to full category words (`words`) improved raw Spark priority accuracy on `sample_tickets` from `3/10` to `9/10`, so the release ships with full category words.
- **First-pass audit miss (`19/20`):** On the separate 20-ticket blind audit set (`validation/first-audit.json`), the frozen pre-fix build scored `19/20` priorities (`3/4` P1s), missing one duplicate-debit case (`AUD-3023`, predicted `P3 how-to` vs. expected `P1 billing`, though still flagged `review: true`). A subsequent regression fix covered duplicate debit phrasing (`20/20` on replay). Those 20 cases are now explicitly classified as **development/regression data**, not unseen test proof.
- **CPU large-batch degradation (`18/24 → 9/24`):** Packing all 24 `extended` tickets into a single `8192`-context prompt on CPU (`validation/context-8192.json`, `43.1s`) reduced raw Spark priority matches from `18/24` down to `9/24` (and raw categories from `13/24` to `6/24`). Small default batches (`≤ 6` tickets/prompt, `ctx=2048`) were therefore retained across all automatic profiles.
- **No production validation or speedup claims:** All 72 evaluation tickets are synthetic. Deterministic rules govern most final overrides on these sets, and current data does not claim Spark beats standalone rules on final accuracy, nor is any measured operator time-savings or physical GPU benchmark claimed (all real inference trials ran on CPU only).

## Contributors and disclosure

- **Human participant:** **Nguyễn Minh Khang** ([github.com/Khoangye536](https://github.com/Khoangye536)) — Solo contributor responsible for task selection, local hardware execution (`Spark-X2.6-1.7B-Q4_K_M.gguf` + `llama.cpp b13368` on Windows x64 CPU), verification, audit review, and submission.
- **AI assistance disclosure:**
  - **Antigravity (Gemini):** Assisted with initial dataset/pipeline design, illustrated walkthrough packaging, and final submission audit.
  - **ChatGPT:** Assisted with TriageGate 2.0 implementation, the `StructuredSkillExecutor` Python bridge, local test suites, and technical documentation.
  - **ECC patterns:** Informed the development, regression testing, and verification workflow (`25` pinned reference files under `dev/ecc/` from commit `40de59afeb0e345d880c9847ee7e4abaf77a918e`).
- **Datasets, licenses & attribution:** All bundled ticket datasets are fictional/synthetic. Upstream `SparkACEHarness` (`vendor/spark-ace-harness/LICENSE`, `NOTICE`) and `ECC` (`dev/ecc/LICENSE`) licenses and notices are preserved intact. The model (`XHToken/Spark-X2.6-1.7B-GGUF`) and runtime (`ggml-org/llama.cpp`) are not bundled in this repository and must be obtained directly from their publishers.

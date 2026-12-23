# [HER Hack-Astron #10] [Spark × SparkACEHarness] TriageGate

Working draft. Add the public walkthrough, code link and verified participant details before posting. Check the current submission window on [the event issue](https://github.com/XHToken/spark-ace-harness/issues/7). This draft has not been published.

## Project and track

TriageGate 2.0, Local Support Desk.

## User and task

A support lead needs to decide which tickets to open first. A quiet request can describe a production lockout, while a loud subject can refer to a cosmetic change. TriageGate puts the original text, proposed priority, routing suggestion and reasons for human review in one offline page.

For the 12-ticket demonstration we require each source ID once, holds on tickets 1009 and 1010, a conflict flag and P3 on 1011, a conflict flag and P1 on 1012, and consistent outputs. An operator retains authority over every business action.

## SparkACEHarness and Spark-X2.6 setup

A Node.js host invokes StructuredSkillExecutor from [SparkACEHarness v0.1.0](https://github.com/XHToken/spark-ace-harness/tree/45b8d5fa06f744e035667becd115bef1b1b212e1). Two upstream source modules are bundled with notices. A project-specific Python bridge implements the classify operation. It prepares a plan, obtains the host's authorization for input and output paths, then invokes local llama.cpp. The full workbench and unrelated agent features are outside this demo.

We used [XHToken/Spark-X2.6-1.7B-GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/blob/6173371e7265619b7728626fe2259f5d6f3a048d/Spark-X2.6-1.7B-Q4_K_M.gguf), revision 6173371e7265619b7728626fe2259f5d6f3a048d, Q4_K_M from Hugging Face, reused locally. SHA-256 was 7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7. Spark proposed a category and priority per row under a grammar. Deterministic logic checked the full source and supplied routing, missing fields, conflict flags and action text. There was no remote inference.

## Demo

Insert public video or captioned walkthrough here. See DEMO-WALKTHROUGH-SCRIPT.md. Trace the first ticket from HTTP 503 through Spark's billing P1 proposal to a reviewed outage P1 with platform-oncall as owner. The CLI verifies row counts, IDs, CSV contents and file digests.

## Reproduction

Use Windows x64, Node 26.13.0, Python 3.12.11 and llama.cpp b13368 CPU. Place the GGUF and the Windows x64 CPU ZIP in Downloads. Run Chuan-bi.cmd. Use node app.mjs run --engine spark --device cpu --profile light --threads 3 --fresh, then node app.mjs verify. The recorded system had an i7-10610U, 7.69 GiB RAM, context 2048, temperature zero, seed 73 and up to six records per prompt. The sample used four batches. File checks and regression tests run with node check.mjs. The replay command uses saved output and is labeled as such.

## Results and limitations

The 12 synthetic records produced 12 verified rows with 11 flagged for review. Spark's original proposals matched 9 of 10 scored priorities and 7 of 12 categories. Source checks brought these to 10 of 10 and 12 of 12. A separate first-pass set of 20 synthetic tickets yielded 19 correct priorities after checks. One of four urgent issues was missed. A later regression replay covered the missed duplicate debit. The 20 cases are now development data. Neither the rules nor the model have been validated on a representative production sample. The CPU-only large-batch trial also reduced raw priority matches from 18 to 9 on the same 24 examples. We retained small default batches. No measured improvement in operator time or GPU performance is claimed.

## Contributors and disclosure

Add the human contributors, profile links and roles. Antigravity assisted with the original sample and pipeline. ChatGPT assisted with implementation, local tests, the bridge and documentation. ECC informed the development and evaluation process. The datasets are fictional. Retain the upstream SparkACEHarness and ECC licenses and notices. Obtain the model and runtime from their publishers. Neither is bundled in this code archive.

# Walkthrough for the support lead

Use only the bundled synthetic records. Record the screen or take consecutive screenshots for the public walkthrough. Crop usernames and file paths. The local HTML can also be used on its own.

1. Open data/sample_tickets.json. Show a checkout returning HTTP 503, a missing order number, and the contrast between the subjects on TKT-1011 and TKT-1012.
2. Show the output from node app.mjs doctor --engine spark. Run node app.mjs run --engine spark --fresh --open. Capture the batch count. For the saved run, use validation/trace.json and Xem-mau.html and identify it as a recording of earlier outputs.
3. Follow the first ticket through the classify operation in bridge/operations.json. Show the authorized reads and writes under the first record in trace.json and the returned plain text labels. The first saved label is billing P1.
4. Open TKT-1001 in the interface. The source describes an outage. The proposed owner changes to platform-oncall and the reviewer sees the reason. Filter by Khẩn cấp · P1, then select TKT-1012. A quiet subject masks a production lockout and a separate billing concern.
5. Compare TKT-1011, a cosmetic request, with TKT-1009 and TKT-1010, which are missing information. Mark one item as seen, export the filtered list and explain the limits on account changes and refunds.
6. Run node app.mjs verify for the latest run or node app.mjs verify validation for the archived sample. Show the ID count, three file checks and the first-pass error in validation/first-audit.json. End with the requirement for a human decision.

Different machines may produce different proposals. Use the actual run's files when presenting measured results.

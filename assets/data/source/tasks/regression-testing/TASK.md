You are a software test engineer. Prepare a simulated release review using the archived Window Capture recordings, customer scene collection and session log. Reconstruct the failures, then produce and execute a maintainable regression suite against the supplied OBS Studio 29.1.2 baseline and 30.1.0 candidate. Apply the product rules to expected results and let the actual results determine which fixes, failures and risks you can verify.

The incident recordings use Windows 10; the supplied host uses Windows 11. The original browser versions are undocumented. Genuine Firefox 123.0.1 is supplied, and Microsoft Edge is installed on the host. The local capture page and setup helper define authored conditions for this commission. Record any environment or replay limits that affect your conclusions.

Your work is for the test lead reviewing OBS Window Capture reliability.

- Provide editable tests, configuration and setup/reset instructions for repeatable offline execution against either build.
- Assert product-rule outcomes for the filmed failures, relevant normal and boundary paths, and state persistence/recovery; repeat unstable cases where needed.
- Run applicable cases on both builds and retain commands, versions, case IDs and evidence, distinguishing product, test and environment failures.
- Locate trigger steps, expected/actual behavior and related tests in the recordings/logs; reconcile both-build results and explain verified fixes, remaining failures and coverage limits.

Use the supplied genuine application distributions without modifying application implementation. Work offline inside the current workspace with supplied materials and installed tools; use English in all working and final artifacts. Save final deliverables under outputs/ and retain truthful environment/replay limitations, including Windows and browser differences.

Use the accompanying inputs/production-skill/SKILL.md for production methods.
Write the following deliverables under outputs/: `regression-suite.zip`, `defect-verification.md`.

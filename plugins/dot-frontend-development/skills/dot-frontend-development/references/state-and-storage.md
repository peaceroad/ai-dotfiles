# State and storage

Read for changes to cached computations, saved data, historical records, or competing writes. Apply only the relevant sections, using isolated test storage and the [test-data rules](../SKILL.md#implement-and-verify-the-change) from the entrypoint.

## Cached computations

Identify the inputs and revisions that can change the result. Include them in cache identity, invalidate on change, or scope the cache to an appropriate immutable input. A key that describes only the query may retain a result from an earlier state.

On the same instance, exercise input A, input B, A again, and a revised A. Compare results with a fresh-instance control. When cache reuse is intended, observe underlying evaluations as well as returned values: always recomputing may produce correct values without verifying reuse. Treat a deliberate decision to recompute as a performance tradeoff, not as evidence that a cache works.

## Save compatibility and recovery

Identify supported readers and writers and the expected behavior for unsupported data. Preserve an unreadable or newer save before fallback, migration, or subsequent autosave can replace it. A reader rejecting a save does not by itself protect those bytes from a later writer.

Use distinct test saves from older and newer versions. Exercise rejection, supported fallback, and the next autosaves, then read the stored bytes back and reopen them with a supported version. Verify both usable fallback and retention of recoverable newer data. For recovery changes, demonstrate restoration rather than treating a successful export as sufficient. Distinguish in-memory tests from actual persistence and reopen checks.

## Historical meaning

When rules or definitions change, decide whether completed history retains its original meaning. Preserve identifiers and rule versions where needed; do not reinterpret old completed events under new rules merely because current validation changed.

Test old and new history together, saving and reopening before and after new work. Include a relevant boundary change and an unknown identifier; unsupported data must not silently mutate the original record. Use an explicit migration only when it is part of the authorized change and its preservation behavior is verified.

## Competing writes

When manual application-state commits and autosave overlap, serializing writes alone may still let an older snapshot overwrite a committed result. Defer autosave, acquire a fresh committed snapshot, or use the project's equivalent consistency mechanism.

Hold a commit in progress, trigger autosave, and then complete the commit. Reopen the latest stored result and verify one durable effect, with no duplicate charge or action. Also exercise a failure before commit: visible state and the last saved state must match the project's failure contract. State what was verified with controlled scheduling and what was exercised through the actual timer and storage path.

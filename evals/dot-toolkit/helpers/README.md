# dot-toolkit collaboration helper tests

These synthetic tests cover the optional directory validator and local priority coordinator. They use temporary fixtures and do not read live participant directories, queues, credentials, or private configuration. Run from the ai-dotfiles repository root with Python 3:

```sh
python -B -m unittest discover -s evals/dot-toolkit/helpers -p 'test_directory.py'
```

The coordinator imports `fcntl` and requires Linux. On Linux, run both helpers:

```sh
python3 -B -m unittest discover -s evals/dot-toolkit/helpers -p 'test_*.py'
```

The tests moved with the common package in 0.6; helper implementations and state formats were preserved. This suite verifies local parsing, protection, and state transitions. It does not establish delivery, subscriptions, cross-host ownership, cloud adoption, or model behavior. Historical operational evaluations remain in their original private repository and are not current-version test results.

# Privacy

Your vault stays on your machine. The panel keeps its own data (history, threads, run records)
in `data/`, or in the folder set by `WRITING_STUDIO_DATA_DIR`. Text leaves the machine only
through the AI CLI you choose, under that CLI's own account and terms. What each CLI may read
is in [SECURITY.md](SECURITY.md).

## For contributors

Keep personal data out of this repository: real vaults, `data/registry.json`, names, email
addresses, home-directory paths and tokens.

CI scans every push and pull request with `tools/privacy_scan.py` and
[Betterleaks](https://github.com/betterleaks/betterleaks). Commit with your GitHub noreply
address, or the scan fails.

To run the scans before each commit, turn on the hooks once per clone:

```sh
brew install betterleaks
git config core.hooksPath .githooks
```

The pre-push hook accepts only this repository as the remote. In a fork, leave the hooks off
and let CI do the scan.

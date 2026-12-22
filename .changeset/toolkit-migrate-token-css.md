---
'@channel.io/bezier-toolkit': patch
---

Add `migrate <old name>` (also in `batch` and MCP), which reads the shipped `llms/migrations.txt` and manifest deprecations and says whether each target is installed, which platforms its guide lists, and what the guide says to use on web when the target is mobile only. `get` attaches the same migrations. `get-token` now treats a manifest-only name with no CSS variable in the installed bezier-react (for example `--color-surface-normal`) as a miss with candidates.

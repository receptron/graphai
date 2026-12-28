# Refresh the committed lib and keep it complete

Issue: [#1380](https://github.com/receptron/graphai/issues/1380)

## Problem

Some committed declarations import files that were never committed, and other committed output is older than its source. The `Update Build` workflow stages new files only under `packages/*/lib`. New files under `agents`, `llm_agents` and `agent_filters` are never added, while changes to files that are already tracked are.

## Change

- Commit the output of a build in a fresh clone.
- The workflow stages new files in all four folders.

## Not included

- The workflow cannot push to `main` at the moment, because the branch protection requires a pull request. That is a repository setting.
- `skipLibCheck: false`, which the issue suggests as a next step.
- Two generated documents that contain the absolute path of the machine that made them.

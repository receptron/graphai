# Send generated files through a pull request

Issue: [#1421](https://github.com/receptron/graphai/issues/1421)

## Problem

`Update Build` commits the generated files and pushes them to `main`. The branch protection requires a pull request, so the push is refused and the committed `lib` falls behind its source.

## Change

- The workflow pushes the generated files to the branch `chore/update-build`.
- It opens a pull request from that branch. When that fails, for example because GitHub Actions may not create pull requests, the run shows a warning and a link that opens one.
- An open pull request is updated by the next run. The branch is never force-pushed: the earlier tip is merged with the `ours` strategy, which keeps the new files.
- The run always builds the tip of `main`, so a re-run of an old run cannot revert newer source.
- When there is nothing to change, the run deletes the branch, which closes a pull request that is out of date.
- Runs do not overlap. A newer push to `main` cancels the run before it.

## Not included

- Changing the branch protection or the repository's Actions settings.
- The two generated documents that contain the absolute path of the runner.

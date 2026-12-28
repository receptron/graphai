# Declare the modules that published packages import

Issue: #1407

## Problem

The workspace root installs modules that some packages import but do not declare, so the packages work here and fail when installed on their own.

## Change

- Add the missing modules to each package's `dependencies`.
- `src/declaredDependencies.ts` lists the modules that a built file imports and the package does not declare. `test/test_declared_dependencies.ts` applies it to every published package, and CI runs it after the build.

`graphai` itself is not reported: agents run inside an application that already has it, and the READMEs show it as a separate install.

Imports used only for types are erased by the build, so the check reads the built files and not the sources.

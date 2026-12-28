# Declare the modules that published packages import

Issue: #1407

## Problem

The workspace root installs modules that some packages import but do not declare, so the packages work here and fail when installed on their own.

## Change

- Add the missing modules to each package's `dependencies`.
- `src/declaredDependencies.ts` lists the modules that a built file imports and the package does not declare. `test/test_declared_dependencies.ts` applies it to every published package, and CI runs it after the build.

`graphai` itself is not reported for agents: they run inside an application that already has it, and the READMEs show it as a separate install. Packages that run on their own must declare it.

The check reads the built `.js` files. Some `.d.ts` files also import packages that are not declared (`@graphai/agent_utils`, for example); TypeScript reports them only without `skipLibCheck`. That is not part of this change.

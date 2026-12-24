# Instructions for agents

Before you write or change Idyll code (`.idl`) in this repository, read
the idyll-org style guide,
[docs/STYLE.md in idyll-org/Idyll](https://github.com/idyll-org/Idyll/blob/master/docs/STYLE.md),
and follow it. `idyll fmt` settles layout, but it never changes a token, so
the guide's section 2 rules are yours to keep: one `let` block instead of
chained `let ... in let`, guards over `if`/`case`, `use` for a path written
more than once, unprefixed constructors, and upper-case codata
destructors.

Before every push, run `idyll fmt` on the `.idl` files you changed, and
`idyll fmt --check` on what CI checks (the "Format" step in
`.github/workflows/ci.yml`).

A new style rule goes in the guide in idyll-org/Idyll, not here.

## Releasing

A version is cut with `gh workflow run cut-release.yml -f version=X.Y.Z` on
the default branch, once a pull request that sets that version has merged.
It waits for `ci` to pass, makes the tag `vX.Y.Z`, and starts `release.yml`,
which publishes it (`.github/release/checks.sh` says what is checked). Do not
push a tag: sessions are refused, and the workflow is the way in. Start a
release only when Chris has said yes to that version, and ask him first for
the first version that is not an alpha.

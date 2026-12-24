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

# Swagger UI, as Trellis serves it

`swagger-ui-bundle.js`, `swagger-ui.css`, `LICENSE` and `NOTICE` are
[swagger-ui-dist](https://www.npmjs.com/package/swagger-ui-dist) 5.36.0, as
published on npm (integrity
`sha512-Lt6/Kb0gXmLdiabLhvso4VdJP9V7qJWB0zh0gzeXUV3+CMOTzMmvpJRSXN7EAjfwixwmoi9ezDbLHiexC7lA9A==`),
unchanged. Swagger UI is SmartBear Software's, under the Apache License 2.0
(`LICENSE`, `NOTICE`). `trellis-init.js` is Trellis's own, and starts it.

`Trellis.Swagger` embeds these files in the program with `includeStr`, so an
application serves them with nothing to install or copy.

To move to a newer release, replace the four files with the same files from
that release's npm package, and change the version here and in
`src/Swagger.idl`.

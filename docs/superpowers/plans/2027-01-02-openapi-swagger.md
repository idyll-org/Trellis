# OpenAPI and Swagger UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Trellis app serves an OpenAPI 3.1 document built from its own routes, and Swagger UI (with try-it-out) over it, turned on with one line of setup, as ASP.NET Core's `AddOpenApi` / `UseSwaggerUI` are.

**Architecture:** A `Route` stops being a bare function and becomes a record of the function and the operations it describes, so `router`'s routes are also the document's source. Path parameters come from the pattern (`:id:int` is an integer); everything else is added with builders (`summary`, `returns {Note} 200 ...`). Types describe themselves with a `ToSchema` trait, written by an `@derive(ToSchema)` Elab derive for records and enums. `swagger info routes` adds hidden routes for `/openapi.json` and `/swagger/`, whose assets are vendored swagger-ui-dist 5.36.0, embedded with `includeStr`.

**Tech Stack:** Idyll (Trellis, Std.Json, Std.Elab), swagger-ui-dist 5.36.0 (Apache-2.0).

**Spec:** Chris, 2027-01-02: "could we also add a swaggerUI to trellis? I want it to be nice an usable like C#'s web stuff". This plan is the design.

## Global Constraints

- Follow idyll-org/Idyll docs/STYLE.md; `idyll fmt --check .` and `idyll lint --deny warnings .` pass.
- Tests pass on Glade (`idyll test`) and Silo (`idyll test --release`), and the example's tests (`cd examples/Notes && idyll test`).
- Names re-exported by `Trellis.*` must not clash with existing ones (`param`, `header`, `status`, `json`, `text`, `query*`).
- OpenAPI version `3.1.0`. Swagger UI assets unmodified, with LICENSE and NOTICE beside them.
- Swagger routes set their own CSP (`default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'`), no inline script, so `securityHeaders` leaves them working.

## Review Focus

- A route inside `group "/api/:v"`: the group's capture is a path parameter of every operation under it.
- `*` and `*name` rest captures: documented as a path parameter `{name}` string, not dropped.
- `anyMethod` routes: not in the document (OpenAPI has no "any"), and no crash.
- A `GET` route: documented once as `get`, not also `head`.
- A recursive type (a record naming itself through `Vector`): schema by `$ref`, no endless expansion.

---

### Task 1: Routes carry operations

**Files:** Modify `src/Router.idl`, `src/Tests/Router.idl`; Create `src/OpenApi/Operation.idl`.

**Interfaces:**
- Produces: `record Route (e : Effect) = { operations : Vector Operation, answer : Request -> Vector String -> Outcome ! e }`; `routeOf : Vector Operation -> (Request -> Vector String -> Outcome ! e) -> Route e`; `record Operation = { method, path : String, params : Vector Parameter, summary, description, operationId : String, tags : Vector String, body : Maybe Content, responses : Vector Reply, hidden : Bool }`; `pathOf : String -> (String, Vector Parameter)` (pattern to OpenAPI path and its path parameters).
- `route`/`get`/… give one operation; `anyMethod` none; `group` prefixes its routes' operations' paths and adds its pattern's parameters.

- [ ] Test `anOperationComesFromEachRoute`: `get "/users/:id:int"` gives path `/users/{id}`, method `get`, one required path parameter `id` of schema integer.
- [ ] Test `aGroupPrefixesItsOperations`: `group "/api/:v" (vec (get "/x/*rest" h :: Nil))` gives `/api/{v}/x/{rest}` with parameters `v`, `rest`.
- [ ] Existing router tests still pass unchanged.

### Task 2: Schemas and the ToSchema derive

**Files:** Create `src/OpenApi/Schema.idl`, `src/OpenApi/Derive.idl`, `src/Tests/Schema.idl`.

**Interfaces:**
- Produces: `data Schema` (integer, number, string, boolean, array, nullable, object with fields, string enum, named ref, any); `trait ToSchema (a : Type) where schemaOf : Schema`; instances Int, Float, String, Bool, Char, Nat, Json, Vector a, List a, Array a, Maybe a; `object : Vector (String, Schema) -> Schema` (a `Maybe` field is not required); `named : String -> (() -> Schema) -> Schema`; `enumOf : Vector String -> Schema`; `schemaJson : Schema -> Json`; `components : Vector Schema -> Vector (String, Json)`.
- `@derive(ToSchema)`: a record is `named "T" (object fields)`; a data type of constructors without fields is `named "T" (enumOf names)`; anything else, or a type with parameters, fails with a message saying to write the instance.

- [ ] Tests: `Maybe String` field optional; recursive named type gives one component and `$ref`s; derive output for a record and an enum (run with `Std.Elab.elab`).

### Task 3: Builders and the document

**Files:** Create `src/OpenApi.idl`, `src/Tests/OpenApi.idl`; Modify `src/Lib.idl`.

**Interfaces:**
- Produces: `summary`, `describe`, `tag`, `operationId : String -> Route e -> Route e`; `accepts : {a : Type} -> ToSchema a => String -> Route e -> Route e`; `returns : {a : Type} -> ToSchema a => Int -> String -> Route e -> Route e`; `responds : Int -> String -> Route e -> Route e`; `query : {a : Type} -> ToSchema a => String -> String -> Route e -> Route e`; `hidden : Route e -> Route e`; `record ApiInfo`; `info : String -> String -> ApiInfo`; `openApi : ApiInfo -> Vector (Route e) -> Json`.
- An operation with no responses is documented with `200 OK`.

- [ ] Test `theDocumentListsEveryRoute`: paths, methods, a `$ref` to a derived component, `components.schemas`, `openapi = "3.1.0"`.

### Task 4: Swagger UI

**Files:** Create `src/Swagger.idl`, `swagger-ui/` (vendored `swagger-ui-bundle.js`, `swagger-ui.css`, `LICENSE`, `NOTICE`), `swagger-ui/index.js`; `src/Tests/Swagger.idl`.

**Interfaces:**
- Produces: `swagger : ApiInfo -> Vector (Route e) -> Vector (Route e)` (adds `GET /openapi.json`, `GET /swagger` redirect, `GET /swagger/`, `/swagger/index.js`, `/swagger/swagger-ui.css`, `/swagger/swagger-ui-bundle.js`, all hidden); `swaggerAt : String -> ApiInfo -> Vector (Route e) -> Vector (Route e)`.

- [ ] Tests: `/openapi.json` is JSON of the routes; `/swagger/` is HTML naming the assets; the CSP header; `/swagger` redirects.

### Task 5: Example, CI browser check, docs

**Files:** Modify `examples/Notes/src/Main.idl`, `README.md`, `.github/workflows/ci.yml`; Create `.github/swagger/check.mjs`.

- [ ] Notes documents its routes and serves `/swagger/`.
- [ ] CI job `swagger-ui`: runs Notes, opens `/swagger/` in headless Chromium (Playwright on Xvfb), expands an operation, runs try-it-out, asserts a 200/201, uploads screenshots.
- [ ] README section "OpenAPI and Swagger UI".

## As built

- Modules landed flat: `Trellis.Schema`, `Trellis.Derive`, `Trellis.Operation`, `Trellis.OpenApi`, `Trellis.Swagger`; assets in `assets/swagger-ui/` (the starter script is `trellis-init.js`).
- After review: one answer per status (the last said), the first operation per method and path, unique default `operationId`s, non-standard methods left out, relative URLs on the page so it works under a `group`, versioned immutable asset paths, derive refusals for unnamed fields, tuples and hidden parameters, derive tests (`src/Tests/Derive.idl`, `examples/Schemas`), and the Notes router built once.

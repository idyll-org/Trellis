# Trellis

A small web framework for [Idyll](https://github.com/idyll-org/Idyll). A
handler is a function from a request to a response, and middleware is a
function from a handler to a handler: a router is one, the server takes one,
and everything between them is composed by applying one to another.

```idris
use Trellis.*
use Std.Json as J
use Std.Collections.Vector as V

hello : Request -> Response ! {Halt Response | e}
hello r = text 200 ("hello, " ++ need (text 400 "who?\n") (param "name" r) ++ "\n")

user : Request -> Response ! {Halt Response | e}
user r =
  let id = need (status 400) (paramInt "id" r)
  in json 200 (J.jObject (V.singleton ("id", J.jInt id)))

main : () -> () ! Eff
main u =
  let app =
        router (V.fromList #[
          get "/hello/:name" hello,
          group "/api" (V.singleton (get "/users/:id:int" user)),
          get "/*" (serveDir "public")
        ])
  in case serve defaults (logRequests (securityHeaders (recover app))) of
    Err why -> putStrLn ("cannot serve: " ++ why)
    Ok v -> ()
```

## Requirements

Trellis is written over `Std.Net` and `Std.Http`, which Idyll v0.1.0-alpha
does not have. Until 0.1.0 is released, use a nightly build:
`idyllup install nightly`.

## Routing

`router` takes routes, tries them in order, and the first whose method and
pattern fit answers. A pattern's segments are words, `:name` (any one
non-empty segment, decoded), `:name:int` and a last `*` (the rest of the
path). `get`, `post`, `put`, `patch`, `delete` and `options` make a route for
their method, `route` one for a method you name, and `anyMethod` one for them
all. `group "/api" routes` puts routes under a prefix, which may capture too.
A path that fits no route is `404`; one that fits a route of another method is
`405 Method Not Allowed` with an `Allow` header. A `GET` route answers `HEAD`:
the server sends the same headers, the body's length among them, and no body.

A number is written one way: `:id:int` and `paramInt` take digits with an
optional `-`, no leading zeros, no `-0`, no `+`, and at most eighteen digits,
so the value always fits an `Int`. `:id:int` checks the segment as it was
sent, so `%31` does not match either.

## OpenAPI and Swagger UI

Every route is already an operation of the API: its method and path come
from its pattern, and its captures are path parameters (`:id:int` an
integer, the rest strings). `swagger` serves the OpenAPI 3.1 document of
the routes at `/openapi.json`, and Swagger UI over it at `/swagger/`, where
every operation can be tried from the page:

```idris
use Trellis.*
use Std.Collections.Vector as V

@derive(ToSchema)
record Note = { id : Int, text : String, due : Maybe String }

@derive(ToSchema)
record NewNote = { text : String }

routes =
  V.fromList #[
    get "/notes" list |> summary "Every note" |> returns {Vector Note} 200 "The notes",
    post "/notes" create
      |> accepts {NewNote} "What it says"
      |> returns {Note} 201 "The note"
      |> fails 422 "It says nothing",
    get "/notes/:id:int" one |> returns {Note} 200 "The note" |> fails 404 "No such note"
  ]

app = router (swagger (info "Notes" "1.0.0") routes)
```

What the pattern can't say, the builders do, each a function from a route
to a route: `summary`, `describe` (CommonMark), `tag` (Swagger UI groups by
it), `operationId` (one that has none is named for its method and path,
`getNotesId`), `query {Maybe Int} "limit" "How many"`, `accepts {T}` (a JSON
body), `returns {T} code about` (an answer with a JSON body), `responds code
about` (one without), `fails code about` (what `jsonError` answers) and
`hidden`. Said of a `group`, one is said of every route in it. An operation
that says nothing of its answers is documented as answering `200`, and one
status said twice keeps the last; `anyMethod` routes, and methods OpenAPI
has no name for, are left out. Where two routes have one method and path,
the document has the first, as the router tries it first. A rest capture
(`*`, `*name`) is one path parameter, `{path}` or `{name}`, so Swagger UI
sends its slashes escaped, which the router decodes.

A body's type says what it looks like with `ToSchema` (`Trellis.Schema`).
Std's types have instances: `Int`, `Float`, `String`, `Bool`, `Json` and the
rest, and `Maybe`, `Vector`, `List` and `Array` of them. `@derive(ToSchema)`
writes one for a record, an object whose `Maybe` fields may be left out, and
for a data type whose constructors have no fields, one of their names. Each
is a component of the document, under its type's name, which may refer to
itself. Any other type's instance is written with `object`, `named`,
`enumOf` and `plain`.

`swaggerAt "/docs" "/api/openapi.json"` puts the page and the document
elsewhere, and `openApi info routes` is the document alone, as JSON. Give
`swagger` every route, outside any `group`, since the document's paths are
the routes' as it sees them; and build it once, as the router is, not for
each request (`examples/Notes` does). A `jsonError` answer (`fails`) is the
component `JsonError`. The page
is [Swagger UI](https://github.com/swagger-api/swagger-ui) 5.36.0, whose
files are in `assets/swagger-ui/` (Apache-2.0) and embedded in the program:
nothing is fetched from anywhere else, and no files need copying. They are
served under a path with their version in it, and kept by browsers for good. Its answers
carry a `Content-Security-Policy` of their own (`swaggerPolicy`), which
allows the inline styles and `data:` images Swagger UI uses, so it works
behind `securityHeaders`. The document describes the API to whoever asks for
it: leave `swagger` out where that is not wanted.

A route of your own, not made by `route` and the rest, is `routeOf
operations answer`: what it is documented as (perhaps nothing), and a
function of the request and the path's segments not yet matched.

## Requests and responses

`param`, `paramInt`, `queryParam`, `queryAll`, `header` (whatever its case),
`cookie`, `form`, `formField` and `jsonBody` read a request; each answers a
`Maybe` or a `Result`, and `jsonBody`'s errors say what was wrong in words a
client can be shown. `jsonBody` refuses arrays and objects nested more than
512 deep (`jsonBodyWithin n` sets another depth), found by a scan of the
bytes before anything is parsed. A cookie's value is percent-decoded; its name
never is, so `%73=x` cannot pass for a cookie called `s`. A handler that
cannot go on answers early with `stop`, or with `need` and `needOk`, which
take a `Maybe` or a `Result` and what to answer when it is empty; their
effect is `Halt Response`. `requestMethod`, `requestPath`, `requestQuery`,
`requestHeaders`, `requestBody`, `captures` and `remoteAddress` read a
request's parts.

`text`, `html`, `json`, `bytes`, `status`, `redirect`, `stream`,
`withHeader`, `setHeader` and `setCookie` make and change a response, and
`responseStatus`, `responseHeader`, `responseHeaders` and `responseText`
read one. `serveDir root` answers a `*` route with the files under `root`,
typed by their extension; a relative `root` is taken from where the program
was started (`$PWD`).

## Middleware

| | |
|---|---|
| `logRequests` | a line per request: method, path (not the query), status, time |
| `timing` | a `Server-Timing` header |
| `recover` | what a handler throws (`Std.Exn`) is a `500`, logged and not sent |
| `isolate` | a handler on a thread of its own, so that even a failure no handler catches (a division by zero) is a `500` |
| `cors config` | CORS preflights and headers, for the origins `config` lets in. Apply it once, around everything; and `corsDefaults` lets any site in, so name the origins (`withOrigins`) for an API that changes anything |
| `securityHeaders` | `nosniff`, `X-Frame-Options`, a `Content-Security-Policy`, `Referrer-Policy`, `Cross-Origin-Opener-Policy` |
| `limitBody n` | `413` for a body over `n` bytes, for a server other than Trellis's |

## Effects and state

A handler's type says what it does: `Request -> Response ! {Store Note | e}`
is a handler that uses an effect, `Store`, of the application's own.
Something between the router and the server handles it, as middleware would,
and the handlers never learn how. `examples/Notes` keeps its notes in a
`TVar`, which every connection's thread shares, behind such an effect:

```idris
effect Store (n : Type) where
  allNotes : () -> Vector n
  addNote : String -> n

list : Request -> Response ! {Store Note | e}
list r = allNotes () |> V.map noteJson |> J.jArray |> json 200

withStore
   : TVar Db
  -> (Request -> Response ! {Store Note, Thread, Div | e})
  -> Request
  -> Response ! {Thread, Div | e}
withStore db h req =
  handle h req with
    return x -> x
    allNotes u k -> k (atomically (\(v : ()) -> Db.notes (readTVar db)))
    addNote words k -> k (atomically (\(v : ()) -> adding db words))
```

Since a handler is a function, a test calls it, with no socket:
`app (request "GET" "/api/notes")`. `examples/Notes` has such tests; run it
with `cd examples/Notes && idyll run` and open `http://127.0.0.1:8080/`.

## The server and its limits

`serve config handler` speaks HTTP/1.1 over `Std.Net`, each connection on a
green thread of its own. `defaults` listens on `127.0.0.1:8080`; takes a body
of up to 1 MiB and a head of up to 32 KiB; waits 30 seconds for a read; gives
a request 60 seconds in all (the deadline), from waiting for it to writing the
last byte of its answer, so a client that reads slowly is cut off too; and
answers 1024 connections at once, the next waiting to be accepted. The
deadline is the whole server's: serve a stream meant to run long
(server-sent events, a large download) from a second `serve` on a port of its
own, with a deadline of 0 and a connection limit of its own.

```idris
serve (withMaxBody 65536 (withPort 3000 (withHost "0.0.0.0" defaults))) app
```

`withTimeout`, `withDeadline`, `withMaxHead` and `withMaxConnections` change
the rest. `serveOn config listener handler` serves on a listener of your own,
until it is closed; on a thread of its own, run it as
`Thread.spawn (\u -> Http.onItsOwn (\v -> serveOn config l app))`, since a
thread may not give up (`abort`).

A body's size is checked before it is read: a `Content-Length` over the
limit is answered `413` and not read, and a chunked body is read only that
far. A request whose length could be read two ways -- `Content-Length` and
`Transfer-Encoding` both, two lengths, a length with a sign -- is refused, as
is a header folded onto the line before or with a space before its colon:
these are what request smuggling is made of. So is a chunk's size line that is
not RFC 9112's, a trailer field that is not a header, `Transfer-Encoding` from
an HTTP/1.0 client, a control character in the target, and an HTTP/1.1 request
without exactly one well-formed `Host` (`host[:port]`, IPv6 in brackets, a port
up to 65535), or any request with two. A target may also be a whole URL
(`http://host/a?b`), whose authority is then the `Host` the handler sees; one
with a user in it, and a `#` anywhere in a target, are refused. A stream to an
HTTP/1.0 client is written as it comes and ends with the connection; it stops
when the client goes. `asHttp` adapts a handler to `Std.Http.serve` and
`serveTls`, which read a body whole first.

A handler that fails -- a division by zero, a give-up (`abort`) -- ends its
connection with no answer, and the server logs that it did; wrap the handler
in `isolate` to answer `500` instead.

## Safety

- **Headers.** A response is checked before it is sent. A header whose name
  is not a token, or whose value holds a CR, an LF, a NUL or another control
  character, is never written: the response is logged and answered `500`
  instead. `Content-Length` and `Transfer-Encoding` are the server's to say,
  so a handler cannot describe its body wrongly.
- **Cookies.** `setCookie` percent-encodes a cookie's name and value, and
  escapes `;` and control characters in its path and domain, so whatever they
  hold, the header is one cookie with the attributes it was given.
  `newCookie` makes one `HttpOnly` and `SameSite=Lax`, for the whole site;
  `withSecure`, `withMaxAge`, `withPath`, `withDomain`, `withHttpOnly` and
  `withSameSite` change it.
- **Files.** `serveDir` refuses `..` and `.` segments, after decoding (so
  `%2e%2e` too), absolute paths, backslashes, colons, NULs and other control
  characters, and any name beginning with a dot. For Windows it also refuses
  a `~` anywhere (short names: `ENV~1` is `.env`), a name ending in a dot or
  a space (`index.html.` is `index.html`), and device names (`CON`,
  `nul.txt`, `con .txt`, `COM¹`), taking a name's part before its first dot,
  without trailing spaces and dots, as Windows does. Names are matched as the
  file system matches them, so on Windows and macOS `INDEX.HTML` is
  `index.html`: nothing hidden is reached that way, but two URLs can name one
  file. It cannot see symbolic links: keep none in the directory it serves.
- **Logs.** What a client sent is logged with its control characters as `?`,
  so it cannot forge a line.

## What it does not do yet

- `serveDir` reads a file whole, and as text: a file that is not UTF-8 (an
  image, say) is answered `404`, a large one is held in memory while it is
  sent, and there are no ranges.
- The server watches each connection's thread, and `isolate` each handler's,
  by a listening socket on a free port of 127.0.0.1 that the thread opens and
  the runtime closes when it ends, looked at every 20 milliseconds. Each
  connection costs that socket and two more threads, and an isolated request
  two sockets and two threads.
- A connection's deadline is kept by cancelling its thread from a watchdog:
  it ends the connection, not just the read or write. There is no deadline
  per route.
- `asHttp` gathers a stream whole for `Std.Http`, up to 16 MiB, and answers
  `500` for a longer one.
- No TLS of its own: use `asHttp` with `Std.Http.serveTls`.
- No multipart forms, sessions, templates or WebSockets.
- OpenAPI: no security schemes (so no Authorize button), headers or cookies
  as parameters, examples, or bodies other than JSON yet. `@derive(ToSchema)`
  takes records and enums, not types with parameters, constructors with
  fields, or tuples; components are named by their type's name alone, so
  two types of one name share one.

## AI disclosure

Trellis is written with AI coding agents: Anthropic's Claude, through Claude
Code. Most of the code, the tests, the documentation and the commit messages in
this repository were written by an agent, under the direction of the project's
author, who decides the design and what goes in. Read it, and rely on it, with
that in mind.

## Install

In `Idyll.toml`:

```toml
[dependencies]
Trellis = { git = "https://github.com/idyll-org/Trellis", branch = "main" }
```

## Licence

BSD 3-Clause: see [LICENSE](LICENSE).

// Starts Swagger UI on the page Trellis.Swagger serves. The document's URL
// is the page's `data-url`, so no script is written into the page itself and
// a Content-Security-Policy of `script-src 'self'` holds.
window.addEventListener("load", function () {
  var root = document.getElementById("swagger-ui");
  window.ui = SwaggerUIBundle({
    // relative to the page, so it is found under any prefix; shown as a path
    url: new URL(root.getAttribute("data-url"), window.location.href).pathname,
    dom_id: "#swagger-ui",
    deepLinking: true,
    presets: [SwaggerUIBundle.presets.apis],
    layout: "BaseLayout",
    docExpansion: "list",
    defaultModelsExpandDepth: 1,
    displayRequestDuration: true,
    filter: true,
    persistAuthorization: true,
    tryItOutEnabled: true,
    validatorUrl: null
  });
});

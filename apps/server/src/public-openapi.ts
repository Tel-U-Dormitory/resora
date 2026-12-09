import { publicCmsOpenApiSpec } from "@resora/api/modules/cms/cms.public";
import express from "express";

const SWAGGER_UI_CSS =
	"https://unpkg.com/swagger-ui-dist@5.20.1/swagger-ui.css";
const SWAGGER_UI_BUNDLE =
	"https://unpkg.com/swagger-ui-dist@5.20.1/swagger-ui-bundle.js";

function renderSwaggerHtml(specUrl: string) {
	return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RESORA v2 — Public Landing Page API Docs</title>
  <link rel="stylesheet" href="${SWAGGER_UI_CSS}" />
  <style>
    body { margin: 0; background: #fafafa; }
    .resora-banner {
      padding: 10px 20px;
      background: #111827;
      color: #f9fafb;
      font-family: system-ui, sans-serif;
      font-size: 13px;
    }
    .resora-banner a { color: #93c5fd; }
  </style>
</head>
<body>
  <div class="resora-banner">
    Canonical OpenAPI 3.1 source: <a href="${specUrl}">${specUrl}</a>.
    Operations tagged <strong>(Planned)</strong> are contract targets not yet active on this server.
  </div>
  <div id="swagger-ui"></div>
  <noscript>
    <p>JavaScript is required for Swagger UI. Read the raw OpenAPI 3.1 JSON at <a href="${specUrl}">${specUrl}</a>.</p>
  </noscript>
  <script src="${SWAGGER_UI_BUNDLE}"></script>
  <script>
    window.addEventListener("load", function () {
      if (window.SwaggerUIBundle) {
        window.SwaggerUIBundle({
          url: "${specUrl}",
          dom_id: "#swagger-ui",
          deepLinking: true,
          docExpansion: "list",
          defaultModelsExpandDepth: 1
        });
      }
    });
  </script>
</body>
</html>`;
}

// Read-only documentation routes for the canonical public OpenAPI 3.1 contract.
export function createPublicOpenApiRouter() {
	const router = express.Router();
	const applyReadOnlyHeaders = (
		req: express.Request,
		res: express.Response,
		next: express.NextFunction,
	) => {
		res.set({
			"Access-Control-Allow-Origin": "*",
			"Access-Control-Allow-Methods": "GET, OPTIONS",
			"Access-Control-Allow-Headers": "Content-Type",
			"Access-Control-Max-Age": "600",
			"Cache-Control": "no-store",
		});
		if (req.method === "OPTIONS") {
			res.status(204).end();
			return;
		}
		if (req.method !== "GET" && req.method !== "HEAD") {
			res.status(405).json({ code: "METHOD_NOT_ALLOWED" });
			return;
		}
		next();
	};

	router.all("/openapi.json", applyReadOnlyHeaders, (_req, res) => {
		res.json(publicCmsOpenApiSpec);
	});

	router.all("/docs", applyReadOnlyHeaders, (_req, res) => {
		res
			.type("text/html; charset=utf-8")
			.send(renderSwaggerHtml("/api/v1/public/cms/openapi.json"));
	});

	return router;
}

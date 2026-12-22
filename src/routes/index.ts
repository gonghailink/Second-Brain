import type { Env } from "../env";
import { CORS_HEADERS } from "../lib/http";
import { handleOAuthAuthorize } from "../oauth/authorize";
import { ensureDbReady } from "../runtime/state";
import { handleCaptureRoutes } from "./capture";
import { handlePromptCapsuleRoutes } from "./prompt-capsule";
import { handleProjectsRoutes } from "./projects";
import { handleRecallRoutes } from "./recall";
import { handleEntriesRoutes } from "./entries";
import { handleGraphRoutes } from "./graph";
import { handleIntegrationsRoutes } from "./integrations";
import { handleAdminRoutes } from "./admin";
import { handlePushRoutes } from "./push";
import { handleBriefRoutes } from "./brief";
import { handleConfigRoutes } from "./config";
import { handleMigrationRoutes } from "./migration";
import { handleOAuthRevokeRoutes } from "./oauth-revoke";
import { handleStandingRoutes } from "./standing";
import { handleLedgerRoutes } from "./ledger";
import { handleAnnounceRoutes } from "./announce";
import { handleCockpitRoutes } from "./cockpit-auth";
import { capRestWriteBody, restBodyDenyResponse } from "../lib/rest-body-cap";

type RouteHandler = (
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
) => Promise<Response | null>;

const routeHandlers: RouteHandler[] = [
  handleCaptureRoutes,
  handlePromptCapsuleRoutes,
  handleProjectsRoutes,
  handleRecallRoutes,
  handleEntriesRoutes,
  handleGraphRoutes,
  handleIntegrationsRoutes,
  handleAdminRoutes,
  handlePushRoutes,
  handleBriefRoutes,
  handleConfigRoutes,
  handleMigrationRoutes,
  handleOAuthRevokeRoutes,
  handleStandingRoutes,
  handleLedgerRoutes,
  handleAnnounceRoutes,
  handleCockpitRoutes,
];

export function createDefaultHandler() {
  return {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
      const url = new URL(request.url);

      // OAuth authorize endpoint — hosted login page for browser-based MCP clients.
      if (url.pathname === "/oauth/authorize") {
        return handleOAuthAuthorize(request, env);
      }

      ensureDbReady(ctx, env);

      if (request.method === "OPTIONS") {
        return new Response(null, { headers: CORS_HEADERS });
      }

      // Firewall (registry: REST write-body cap): write routes read
      // request.json() unbounded, so an oversize body reached isolate
      // memory (and a D1 identity read) before any field limit ran.
      // Capped here, on the actual stream, ahead of routing; /import
      // takes its own generous whole-file bound, the tighter-capped
      // cockpit/OAuth faces are exempt.
      const capped = await capRestWriteBody(request, url.pathname);
      if (capped === null) return restBodyDenyResponse();

      for (const handler of routeHandlers) {
        const response = await handler(capped, url, env, ctx);
        if (response) return response;
      }

      return new Response("Not found", { status: 404 });
    },
  };
}

export const defaultHandler = createDefaultHandler();

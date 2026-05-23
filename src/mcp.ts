import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerCsvLogTools } from "./tools/csv-logs/index.ts";

const defaultHttpPort = 1355;

export const createMcpServer = () => {
  const server = new McpServer({
    name: "mcpkits",
    version: "0.1.0",
  });

  registerCsvLogTools(server);

  return server;
};

export const startStdioMcpServer = async () => {
  const server = createMcpServer();
  const transport = new StdioServerTransport();

  await server.connect(transport);
  console.error("mcpkits server running on stdio");
};

const getCorsHeaders = () => ({
  "Access-Control-Allow-Headers":
    "Content-Type, mcp-session-id, Last-Event-ID, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Expose-Headers": "mcp-session-id, mcp-protocol-version",
});

const setCorsHeaders = (headers: {
  setHeader: (key: string, value: string) => void;
}) => {
  for (const [key, value] of Object.entries(getCorsHeaders())) {
    headers.setHeader(key, value);
  }
};

export const startHttpMcpServer = () => {
  const port = Number(process.env.PORT ?? defaultHttpPort);
  const hostname = process.env.HOST ?? "127.0.0.1";

  const httpServer = createServer(async (request, response) => {
    setCorsHeaders(response);

    const url = new URL(request.url ?? "/", `http://${request.headers.host}`);

    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }

    if (url.pathname === "/health") {
      response.writeHead(200, {
        "Content-Type": "application/json",
      });
      response.end(
        JSON.stringify({
          name: "mcpkits",
          status: "ok",
        })
      );
      return;
    }

    if (url.pathname === "/mcp") {
      const transport = new StreamableHTTPServerTransport();
      const server = createMcpServer();

      await server.connect(transport);
      await transport.handleRequest(request, response);
      return;
    }

    response.writeHead(404);
    response.end("Not found");
  });

  httpServer.listen({
    host: hostname,
    port,
  });

  console.error(
    `mcpkits HTTP server running at http://${hostname}:${port}/mcp`
  );
};

export const startMcpServer = async () => {
  if (process.env.PORT) {
    startHttpMcpServer();
    return;
  }

  await startStdioMcpServer();
};

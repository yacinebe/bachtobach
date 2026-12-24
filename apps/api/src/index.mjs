import { fileURLToPath } from "node:url";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import { songRoutes } from "./song-engine.mjs";

// Set TRUST_PROXY=1 behind a load balancer, so limits count visitors and not the proxy.
const app = Fastify({ logger: true, trustProxy: process.env.TRUST_PROXY === "1" });

app.get("/health", async () => ({ status: "ok" }));
app.register(songRoutes);
app.register(fastifyStatic, { root: fileURLToPath(new URL("../../web", import.meta.url)) });

await app.listen({ port: Number(process.env.PORT ?? 3001), host: "0.0.0.0" });

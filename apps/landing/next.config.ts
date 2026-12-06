import type { NextConfig } from "next";
import { resolve } from "node:path";

const config: NextConfig = {
  agentRules: false,
  output: "standalone",
  outputFileTracingRoot: resolve(import.meta.dirname, "../.."),
  poweredByHeader: false,
};

export default config;

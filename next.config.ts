import type { NextConfig } from "next";

const pagesBasePath = process.env.PAGES_BASE_PATH;

const config: NextConfig = {
  ...(pagesBasePath === undefined ? {} : { output: "export", basePath: pagesBasePath }),
  // This folder can sit inside a parent that has its own lockfile.
  turbopack: { root: import.meta.dirname },
};

export default config;

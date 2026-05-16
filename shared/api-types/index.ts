// Shared request/response contracts for the web app's /api/* routes.
// Both the Next.js route handlers and the mobile API client import from here
// so a contract change is a compile-time error on both sides.
//
// Coverage is currently scoped to the routes mobile hits most often. As new
// screens or refactors land, add a file here for the relevant route before
// (or alongside) editing route.ts.

export * from "./generate";
export * from "./preprocess-image";
export * from "./projects";
export * from "./shares";
export * from "./usage";
export * from "./visibility";

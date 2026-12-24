import type { ExhaustiveDataCollection } from "@sentry/nextjs";

/**
 * SEC-1: send no reader data to Sentry. Version 11 turns every category on by
 * default, so each one is switched off here. Stack traces and route names still
 * ship. The type breaks the build when Sentry adds a category, so a new one is
 * never collected without a decision.
 */
export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  // Local variables can hold comment text, emails and form values.
  stackFrameVariables: false,
  // Lines of our own source code around an error, not reader data.
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection;

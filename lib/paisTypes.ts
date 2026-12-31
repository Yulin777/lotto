// Shared shape for the Pais parsers' failures (#112).

export interface ParseError {
  reason: string;
  rawSnippet?: string;
  skippedErrors?: string[];
}

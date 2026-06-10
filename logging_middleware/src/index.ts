// Whitelisted types and values
export type Stack = "backend" | "frontend";
export type Level = "debug" | "info" | "warn" | "error" | "fatal";

export type BackendPackage = "cache" | "controller" | "cron_job" | "db" | "domain" | "handler" | "repository" | "route" | "service";
export type FrontendPackage = "api" | "component" | "hook" | "page" | "state" | "style";
export type SharedPackage = "auth" | "config" | "middleware" | "utils";
export type Package = BackendPackage | FrontendPackage | SharedPackage;

export const STACKS: Set<Stack> = new Set(["backend", "frontend"]);
export const LEVELS: Set<Level> = new Set(["debug", "info", "warn", "error", "fatal"]);

export const BACKEND_ONLY_PACKAGES: Set<BackendPackage> = new Set([
  "cache", "controller", "cron_job", "db", "domain", "handler", "repository", "route", "service"
]);

export const FRONTEND_ONLY_PACKAGES: Set<FrontendPackage> = new Set([
  "api", "component", "hook", "page", "state", "style"
]);

export const SHARED_PACKAGES: Set<SharedPackage> = new Set([
  "auth", "config", "middleware", "utils"
]);

export const ALL_PACKAGES: Set<Package> = new Set([
  ...BACKEND_ONLY_PACKAGES,
  ...FRONTEND_ONLY_PACKAGES,
  ...SHARED_PACKAGES
] as Package[]);

export interface LogOptions {
  token: string;
  apiBaseUrl?: string;
}

let _token = "";
let _apiBaseUrl = "http://4.224.186.213";

/**
 * Configure the logging middleware with the access token and custom base URL.
 */
export function configure(options: LogOptions): void {
  if (options.token) {
    _token = options.token;
  }
  if (options.apiBaseUrl) {
    _apiBaseUrl = options.apiBaseUrl;
  }
}

/**
 * Validate log parameters before dispatching.
 */
export function validateLogParams(stack: Stack, level: Level, pkg: Package, message: string): void {
  if (!STACKS.has(stack)) {
    throw new Error(`Invalid stack: "${stack}". Must be one of: ${Array.from(STACKS).join(", ")}`);
  }
  if (!LEVELS.has(level)) {
    throw new Error(`Invalid level: "${level}". Must be one of: ${Array.from(LEVELS).join(", ")}`);
  }
  if (!ALL_PACKAGES.has(pkg)) {
    throw new Error(`Invalid package: "${pkg}". Must be one of the whitelisted packages.`);
  }

  // Cross-stack validation checks
  if (stack === "backend" && FRONTEND_ONLY_PACKAGES.has(pkg as FrontendPackage)) {
    throw new Error(`Package "${pkg}" is frontend-only and cannot be used in a backend stack.`);
  }
  if (stack === "frontend" && BACKEND_ONLY_PACKAGES.has(pkg as BackendPackage)) {
    throw new Error(`Package "${pkg}" is backend-only and cannot be used in a frontend stack.`);
  }
  if (!message || typeof message !== "string" || message.trim() === "") {
    throw new Error("Log message must be a non-empty string.");
  }
}

/**
 * Reusable Log function
 */
export async function Log(stack: Stack, level: Level, pkg: Package, message: string): Promise<{ success: boolean; logID?: string; error?: string }> {
  try {
    validateLogParams(stack, level, pkg, message);

    const payload = {
      stack,
      level,
      package: pkg,
      message: String(message)
    };

    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };

    // Retrieve token from configure option or fallback to process.env
    const envToken = (typeof process !== "undefined" && process.env) ? process.env.ACCESS_TOKEN : "";
    const tokenToUse = _token || envToken;

    if (tokenToUse) {
      headers["Authorization"] = `Bearer ${tokenToUse}`;
    }

    const url = `${_apiBaseUrl}/evaluation-service/logs`;

    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Logging Middleware Error] Status ${response.status}: ${errorText}`);
      return { success: false, error: `Status ${response.status}: ${errorText}` };
    }

    const data: any = await response.json();
    return { success: true, logID: data.logID };
  } catch (error: any) {
    console.error(`[Logging Middleware Connection Error]: ${error.message}`);
    return { success: false, error: error.message };
  }
}

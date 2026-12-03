export declare function apiErrorMessage(payload: unknown, status: number): string;
export declare function isJwtExpired(token: string | null | undefined, nowMs?: number): boolean;
export declare function safeRedirectPath(next: string | null | undefined, fallback?: string): string;

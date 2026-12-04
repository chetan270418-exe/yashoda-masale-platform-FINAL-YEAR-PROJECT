export const MAX_COA_FILE_BYTES: number;
export const ALLOWED_COA_TYPES: string[];
export function validateCoaFileSelection(file: { name?: string; type?: string; size?: number } | null | undefined): {
  valid: boolean;
  error: string;
};
export function arrayBufferToBase64(buffer: ArrayBuffer): string;

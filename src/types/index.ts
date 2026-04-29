/**
 * Shared API response envelope (see PROJECT_SPEC.md).
 */
export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data?: T;
  message?: string;
  error: null;
}

export interface ApiErrorResponse {
  success: false;
  message?: string;
  error?: unknown;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

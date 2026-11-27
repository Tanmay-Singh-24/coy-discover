import { SwipeError, type SwipeErrorCode } from "./discover";

// Feed and match state is per-user and changes on every swipe:
// nothing here may be cached by the browser or a proxy.
const NO_STORE = { "Cache-Control": "no-store" };

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: NO_STORE });
}

export function errorResponse(code: string, message: string, status: number) {
  return json({ error: { code, message } }, status);
}

const STATUS: Record<SwipeErrorCode, number> = {
  INVALID_DIRECTION: 400,
  INVALID_PROFILE: 400,
  NOT_FOUND: 404,
  ALREADY_SWIPED: 409,
};

export function swipeErrorResponse(err: unknown) {
  if (err instanceof SwipeError) return errorResponse(err.code, err.message, STATUS[err.code]);
  throw err;
}

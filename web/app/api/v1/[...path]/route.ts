/** Unknown /api/v1 paths get the API's JSON error shape instead of an HTML 404 page. */
const notFound = () =>
  Response.json(
    { error: { code: "not_found", message: "No such endpoint. See https://flexihost.ng/docs for the API reference." } },
    { status: 404 },
  );

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;

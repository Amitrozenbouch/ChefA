import { NextResponse, type NextRequest } from "next/server";

/** The opening screen's buttons: remember it was seen (a year), then open the feed on the chosen tab. */
export function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type");
  const target = new URL("/", request.url);
  if (type === "private_chef" || type === "catering") target.searchParams.set("type", type);
  const response = NextResponse.redirect(target);
  response.cookies.set("chefa_intro", "1", { maxAge: 60 * 60 * 24 * 365, path: "/", sameSite: "lax" });
  return response;
}

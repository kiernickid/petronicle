import { NextResponse, type NextRequest } from "next/server";

// There is no login yet, so the app must only answer to this computer. The server
// binds to 127.0.0.1; checking Host as well stops a web page that points its own
// domain at 127.0.0.1 from reading records through the browser.
const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

export function proxy(request: NextRequest) {
  if (!LOCAL.test(request.headers.get("host") ?? "")) {
    return new NextResponse("Not available", { status: 403 });
  }
  return NextResponse.next();
}

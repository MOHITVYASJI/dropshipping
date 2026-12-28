// Browser crashes don't reach the server log on their own; the error page reports them here.
import { NextRequest } from "next/server";

let count = 0;
let since = 0;

export async function POST(request: NextRequest) {
  if (Date.now() - since > 60_000) { since = Date.now(); count = 0; }
  if (++count <= 20 && Number(request.headers.get("content-length") || 0) < 4000) {
    const text = (await request.text()).slice(0, 2000).replace(/[\r\n]+/g, " ").replace(/secretKey=\w+/g, "secretKey=…");
    console.error("Browser crash:", text);
  }
  return new Response(null, { status: 204 });
}

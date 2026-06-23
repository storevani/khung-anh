import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, setSessionCookie } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { username, password } = body;

  const adminUser = process.env.ADMIN_USER || "admin";
  const adminPass = process.env.ADMIN_PASSWORD ||
    (process.env.NODE_ENV === "production" ? "" : "changeme123");

  if (!adminPass || (process.env.NODE_ENV === "production" && adminPass === "changeme123")) {
    return NextResponse.json(
      { error: "ADMIN_PASSWORD must be configured before production use" },
      { status: 503 }
    );
  }

  if (username === adminUser && password === adminPass) {
    const token = createSessionToken(username);
    await setSessionCookie(token);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
}

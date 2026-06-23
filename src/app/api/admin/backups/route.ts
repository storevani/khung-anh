import { NextResponse } from "next/server";
import { createBackup, listBackups } from "@/lib/backup";
import { isAuthenticated } from "@/lib/auth";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const backups = await listBackups();
  return NextResponse.json({ backups });
}

export async function POST() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const backup = await createBackup();
    return NextResponse.json({
      success: true,
      backup: {
        filename: backup.filename,
        size: backup.size,
        createdAt: backup.createdAt.toISOString(),
      },
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not create backup" },
      { status: 500 }
    );
  }
}

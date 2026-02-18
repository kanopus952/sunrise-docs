import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { canEdit } from "@/lib/rbac";
import { renderSourceToHtml } from "@/lib/content/render";
import { ContentFormat } from "@prisma/client";
import { z } from "zod";

const schema = z.object({
  format: z.nativeEnum(ContentFormat),
  sourceRaw: z.string()
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !canEdit(user.roleNames)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const output = renderSourceToHtml(parsed.data.format, parsed.data.sourceRaw);
  return NextResponse.json(output);
}
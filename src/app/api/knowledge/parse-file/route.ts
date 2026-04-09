import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  const type = file.type;

  if (type === "application/pdf" || name.endsWith(".pdf")) {
    const pdfParse = (await import("pdf-parse")).default as (
      b: Buffer,
    ) => Promise<{ text?: string }>;
    const data = await pdfParse(buf);
    const text = typeof data.text === "string" ? data.text : "";
    return NextResponse.json({ text: text.slice(0, 50_000) });
  }

  if (
    type.startsWith("text/") ||
    type === "application/json" ||
    /\.(txt|md|markdown|csv|json)$/i.test(name)
  ) {
    return NextResponse.json({
      text: buf.toString("utf8").slice(0, 50_000),
    });
  }

  return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
}

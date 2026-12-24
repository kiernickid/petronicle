import { currentOwnerId } from "@/lib/owner.ts";
import { readStored } from "@/lib/storage.ts";
import { getDocument } from "@/lib/store.ts";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const document = await getDocument(await currentOwnerId(), (await params).id);
  if (!document) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await readStored(document.id)), {
    headers: {
      // Set from the file's contents at upload, so it is only ever a PDF or an image.
      "Content-Type": document.mime,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(document.filename)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

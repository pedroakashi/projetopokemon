// Serve a foto enviada de uma carta (guardada no banco).
// A URL leva ?v=<data da última troca>, então pode ficar em cache por muito tempo.
import { connection } from "next/server";
import { db } from "@/lib/db";

export async function GET(_req: Request, ctx: RouteContext<"/fotos/[cardId]">) {
  await connection();
  const { cardId } = await ctx.params;
  const photo = await db.cardPhoto.findUnique({ where: { cardId }, select: { data: true, mime: true } });
  if (!photo) return new Response("Foto não encontrada", { status: 404 });

  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

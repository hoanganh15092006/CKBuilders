import { getNft } from "@/app/services/nftService";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { id } = await ctx.params;
  const nft = await getNft(Number(id));
  if (!nft) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(nft);
}

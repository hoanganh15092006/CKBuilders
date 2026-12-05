import { readSporeState } from "@/app/services/chainService";
import { buildDelistTx } from "@/app/services/dexService";
import { getNft } from "@/app/services/nftService";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const { seller } = (await req.json()) as { seller?: string };
    if (!seller) {
      return Response.json({ error: "Missing seller address" }, { status: 400 });
    }

    const nft = await getNft(Number(id));
    if (!nft) return Response.json({ error: "DOB not found" }, { status: 404 });

    const onChain = await readSporeState(nft.sporeId);
    if (!onChain) {
      return Response.json({ error: "Spore not found on-chain" }, { status: 404 });
    }
    if (onChain.state.kind !== "listed") {
      return Response.json({ error: "DOB is not listed on DEX" }, { status: 400 });
    }
    if (onChain.state.owner !== seller) {
      return Response.json({ error: "Only the seller can cancel this order" }, { status: 403 });
    }

    const built = await buildDelistTx({
      seller,
      orderOutPoint: onChain.state.orderOutPoint,
    });
    return Response.json(built);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}

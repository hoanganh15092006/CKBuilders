import { readSporeState } from "@/app/services/chainService";
import { buildBuyTx } from "@/app/services/dexService";
import { getNft } from "@/app/services/nftService";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const { buyer } = (await req.json()) as { buyer?: string };
    if (!buyer) {
      return Response.json({ error: "Missing buyer address" }, { status: 400 });
    }

    const nft = await getNft(Number(id));
    if (!nft) return Response.json({ error: "DOB not found" }, { status: 404 });

    const onChain = await readSporeState(nft.sporeId);
    if (!onChain) {
      return Response.json({ error: "Spore not found on-chain" }, { status: 404 });
    }
    if (onChain.state.kind !== "listed") {
      return Response.json({ error: "DOB is not currently listed on DEX" }, { status: 400 });
    }
    if (onChain.state.owner === buyer) {
      return Response.json({ error: "You cannot buy your own listing" }, { status: 400 });
    }

    const built = await buildBuyTx({
      buyer,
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

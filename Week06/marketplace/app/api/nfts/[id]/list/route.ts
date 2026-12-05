import { ccc } from "@ckb-ccc/shell";
import { readSporeState } from "@/app/services/chainService";
import { buildListTx } from "@/app/services/dexService";
import { getNft } from "@/app/services/nftService";

const MIN_PRICE_SHANNONS = ccc.fixedPointFrom(61);

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const { seller, priceCkb } = (await req.json()) as {
      seller?: string;
      priceCkb?: string;
    };
    if (!seller || !priceCkb) {
      return Response.json({ error: "Missing seller or price" }, { status: 400 });
    }

    const price = ccc.fixedPointFrom(priceCkb);
    if (price < MIN_PRICE_SHANNONS) {
      return Response.json({ error: "Minimum price is 61 CKB" }, { status: 400 });
    }

    const nft = await getNft(Number(id));
    if (!nft) return Response.json({ error: "DOB not found" }, { status: 404 });

    const onChain = await readSporeState(nft.sporeId);
    if (!onChain) {
      return Response.json({ error: "Spore not found on-chain" }, { status: 404 });
    }
    if (onChain.state.kind !== "owned") {
      return Response.json({ error: "DOB is already listed on DEX" }, { status: 400 });
    }
    if (onChain.state.owner !== seller) {
      return Response.json({ error: "You do not own this DOB on-chain" }, { status: 403 });
    }
    if (!onChain.cell.cellOutput.type) {
      return Response.json({ error: "Missing Spore type script" }, { status: 500 });
    }

    const built = await buildListTx({
      seller,
      sporeType: onChain.cell.cellOutput.type,
      price,
    });
    return Response.json(built);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}

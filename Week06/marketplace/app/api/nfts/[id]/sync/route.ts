import { readSporeState } from "@/app/services/chainService";
import { getNft, syncNftState } from "@/app/services/nftService";

export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const nft = await getNft(Number(id));
    if (!nft) return Response.json({ error: "DOB not found" }, { status: 404 });

    const onChain = await readSporeState(nft.sporeId);
    if (!onChain) {
      return Response.json({ error: "Spore not found on-chain" }, { status: 404 });
    }

    const updated =
      onChain.state.kind === "listed"
        ? await syncNftState(nft.id, {
            status: "listed",
            owner: onChain.state.owner,
            price: onChain.state.price,
          })
        : await syncNftState(nft.id, {
            status: "owned",
            owner: onChain.state.owner,
            price: null,
          });

    return Response.json(updated);
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}

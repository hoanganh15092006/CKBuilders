import { ccc } from "@ckb-ccc/shell";
import {
  buildCancelTx,
  buildMakerTx,
  buildTakerTx,
  calculateNFTMakerListPackage,
  CKBAsset,
  Collector,
  getDexCellDep,
} from "@nervina-labs/ckb-dex";
import { getClient } from "./chainService";

const RPC_URL = process.env.CKB_RPC_URL ?? "https://testnet.ckb.dev/rpc";
const INDEXER_URL = process.env.CKB_INDEXER_URL ?? "https://testnet.ckb.dev/indexer";

const WITNESS_SIZE = 400;

const globalForDex = globalThis as unknown as { dexCollector?: Collector };

function getCollector() {
  globalForDex.dexCollector ??= new Collector({
    ckbNodeUrl: RPC_URL,
    ckbIndexerUrl: INDEXER_URL,
  });
  return globalForDex.dexCollector;
}

const DEX_TYPE_ID: ccc.ScriptLike = {
  codeHash: "0x00000000000000000000000000000000000000000000000000545950455f4944",
  hashType: "type",
  args: "0xa0bd91e56267557b0abe7ab743ce6a0327b4a8048cf29eb45df7660b62ccc902",
};
const sdkDexDep = getDexCellDep(false).outPoint!;

async function liveDexCellDep(): Promise<CKBComponents.CellDep> {
  const cell = await getClient().findSingletonCellByType(DEX_TYPE_ID, false);
  if (!cell) throw new Error("DEX contract is not deployed on this network");
  return {
    outPoint: {
      txHash: cell.outPoint.txHash,
      index: ccc.numToHex(cell.outPoint.index),
    },
    depType: "code",
  };
}

export type UnsignedTx = {
  rawTx: unknown;
  txFee: string;
};

async function withLiveDexDep<T extends { rawTx: CKBComponents.RawTransaction }>(
  built: T
): Promise<T> {
  const live = await liveDexCellDep();
  built.rawTx.cellDeps = built.rawTx.cellDeps.map((dep) =>
    dep.outPoint?.txHash === sdkDexDep.txHash && dep.outPoint?.index === sdkDexDep.index
      ? live
      : dep
  );
  return built;
}

const hexOfScript = (script: ccc.ScriptLike) =>
  ccc.hexFrom(ccc.Script.from(script).toBytes());

const hexOfOutPoint = (o: { txHash: string; index: number }) =>
  ccc.hexFrom(ccc.OutPoint.from({ txHash: o.txHash, index: o.index }).toBytes());

export async function buildListTx(params: {
  seller: string;
  sporeType: ccc.ScriptLike;
  price: bigint;
}): Promise<UnsignedTx & { listPackage: string }> {
  const { rawTx, txFee, listPackage } = await buildMakerTx({
    collector: getCollector(),
    seller: params.seller,
    totalValue: params.price + calculateNFTMakerListPackage(params.seller),
    assetType: hexOfScript(params.sporeType),
    ckbAsset: CKBAsset.SPORE,
    estimateWitnessSize: WITNESS_SIZE,
  });
  return { rawTx, txFee: txFee.toString(), listPackage: listPackage.toString() };
}

export async function buildBuyTx(params: {
  buyer: string;
  orderOutPoint: { txHash: string; index: number };
}): Promise<UnsignedTx> {
  const { rawTx, txFee } = await withLiveDexDep(
    await buildTakerTx({
      collector: getCollector(),
      buyer: params.buyer,
      orderOutPoints: [hexOfOutPoint(params.orderOutPoint)],
      ckbAsset: CKBAsset.SPORE,
      estimateWitnessSize: WITNESS_SIZE,
    })
  );
  return { rawTx, txFee: txFee.toString() };
}

export async function buildDelistTx(params: {
  seller: string;
  orderOutPoint: { txHash: string; index: number };
}): Promise<UnsignedTx> {
  const { rawTx, txFee } = await withLiveDexDep(
    await buildCancelTx({
      collector: getCollector(),
      seller: params.seller,
      orderOutPoints: [hexOfOutPoint(params.orderOutPoint)],
      ckbAsset: CKBAsset.SPORE,
      estimateWitnessSize: WITNESS_SIZE,
    })
  );
  return { rawTx, txFee: txFee.toString() };
}

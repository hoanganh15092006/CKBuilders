import "dotenv/config";
import { ccc } from "@ckb-ccc/shell";

export const TYPE_ID_CODE_HASH =
  "0x00000000000000000000000000000000000000000000000000545950455f4944";

export const EXPLORER_TX_URL = "https://pudge.explorer.nervos.org/transaction/";
export const TOKEN_DECIMALS = 8n;

export function getOwnerSigner() {
  const key = process.env.OWNER_PRIVATE_KEY?.trim();
  if (!key || key.includes("YOUR_")) {
    throw new Error("Missing OWNER_PRIVATE_KEY in Week10/scripts/.env");
  }
  const client = new ccc.ClientPublicTestnet();
  const signer = new ccc.SignerCkbPrivateKey(client, key);
  return { client, signer };
}

export function getUserSigner() {
  const key = process.env.USER_PRIVATE_KEY?.trim();
  if (!key || key.includes("YOUR_")) {
    throw new Error("Missing USER_PRIVATE_KEY in Week10/scripts/.env");
  }
  const client = new ccc.ClientPublicTestnet();
  const signer = new ccc.SignerCkbPrivateKey(client, key);
  return { client, signer };
}

export function encodeUdtAmount(wholeTokens: bigint): Uint8Array {
  const scaled = wholeTokens * 10n ** TOKEN_DECIMALS;
  const buf = new Uint8Array(16);
  let val = scaled;
  for (let i = 0; i < 16; i++) {
    buf[i] = Number(val & 0xffn);
    val >>= 8n;
  }
  return buf;
}

export function buildXudtCapArgs(
  ownerLockHashHex: string,
  flags: number,
  capWholeTokens: bigint
): string {
  const ownerBytes = ccc.bytesFrom(ownerLockHashHex);
  const flagBuf = new Uint8Array(4);
  new DataView(flagBuf.buffer).setUint32(0, flags, true);
  const capBytes = encodeUdtAmount(capWholeTokens);

  const combined = new Uint8Array(ownerBytes.length + 4 + 16);
  combined.set(ownerBytes, 0);
  combined.set(flagBuf, ownerBytes.length);
  combined.set(capBytes, ownerBytes.length + 4);
  return ccc.hexFrom(combined);
}

export type DeploymentInfo = {
  network: "testnet";
  contractName: string;
  deployTxHash: string;
  outPoint: { txHash: string; index: number };
  typeIdArgs: string;
  codeHash: string;
  hashType: "type";
  binaryBytes: number;
  deployer: string;
};

export type TokenCellInfo = {
  txHash: string;
  outPoint: { txHash: string; index: number };
  xudtArgs: string;
  amountWholeHax: string;
  capWholeHax: string;
  holderAddress: string;
};

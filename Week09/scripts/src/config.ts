import "dotenv/config";
import { ccc } from "@ckb-ccc/shell";

export const TYPE_ID_CODE_HASH =
  "0x00000000000000000000000000000000000000000000000000545950455f4944";

export const EXPLORER_TX_URL = "https://pudge.explorer.nervos.org/transaction/";
export const TOKEN_DECIMALS = 8n;

export function getSigner() {
  const privateKey = process.env.PRIVATE_KEY?.trim();
  if (!privateKey || privateKey.includes("YOUR_CKB")) {
    throw new Error(
      "Missing PRIVATE_KEY in Week09/scripts/.env (must be a 32-byte hex private key funded on CKB Testnet)"
    );
  }
  const client = new ccc.ClientPublicTestnet();
  const signer = new ccc.SignerCkbPrivateKey(client, privateKey);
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

export function ssriMethodPathHex(methodName: string): string {
  const fullHash = ccc.hashCkb(ccc.bytesFrom(methodName, "utf8"));
  return fullHash.slice(0, 18);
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
  ownerLockHash: string;
  amountWholeHat: string;
  capacityCkb: string;
};

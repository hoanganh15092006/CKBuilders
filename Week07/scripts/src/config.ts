import "dotenv/config";
import { ccc } from "@ckb-ccc/shell";

export const TYPE_ID_CODE_HASH =
  "0x00000000000000000000000000000000000000000000000000545950455f4944";

export const EXPLORER_TX_URL = "https://pudge.explorer.nervos.org/transaction/";

export function getSigner() {
  const privateKey = process.env.PRIVATE_KEY?.trim();
  if (!privateKey || privateKey.includes("YOUR_CKB")) {
    throw new Error(
      "Missing PRIVATE_KEY in Week07/scripts/.env (must be a 32-byte hex private key funded on CKB Testnet)"
    );
  }
  const client = new ccc.ClientPublicTestnet();
  const signer = new ccc.SignerCkbPrivateKey(client, privateKey);
  return { client, signer };
}

export function getSecret(): string {
  return process.env.HASHLOCK_SECRET?.trim() || "HOANGANH-WEEK07-SECRET";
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

export type LockedCellInfo = {
  lockTxHash: string;
  outPoint: { txHash: string; index: number };
  capacityCkb: string;
  expectedHash: string;
  codeHash: string;
  hashType: "type";
};

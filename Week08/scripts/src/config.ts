import "dotenv/config";
import { ccc } from "@ckb-ccc/shell";

export const TYPE_ID_CODE_HASH =
  "0x00000000000000000000000000000000000000000000000000545950455f4944";

export const EXPLORER_TX_URL = "https://pudge.explorer.nervos.org/transaction/";

export function getSigner() {
  const privateKey = process.env.PRIVATE_KEY?.trim();
  if (!privateKey || privateKey.includes("YOUR_CKB")) {
    throw new Error(
      "Missing PRIVATE_KEY in Week08/scripts/.env (must be a 32-byte hex private key funded on CKB Testnet)"
    );
  }
  const client = new ccc.ClientPublicTestnet();
  const signer = new ccc.SignerCkbPrivateKey(client, privateKey);
  return { client, signer };
}

export function encodeCounterState(count: bigint, step: bigint): Uint8Array {
  const buf = new ArrayBuffer(16);
  const view = new DataView(buf);
  view.setBigUint64(0, count, true);
  view.setBigUint64(8, step, true);
  return new Uint8Array(buf);
}

export function decodeCounterState(hexData: string): { count: bigint; step: bigint } {
  const bytes = ccc.bytesFrom(hexData);
  if (bytes.length !== 16) {
    throw new Error(`Invalid Molecule CounterState length: ${bytes.length}`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    count: view.getBigUint64(0, true),
    step: view.getBigUint64(8, true),
  };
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

export type CounterCellInfo = {
  txHash: string;
  outPoint: { txHash: string; index: number };
  typeArgs: string;
  count: string;
  step: string;
  capacityCkb: string;
};

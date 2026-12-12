import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  DeploymentInfo,
  EXPLORER_TX_URL,
  getSecret,
  getSigner,
  LockedCellInfo,
} from "./config.js";

async function main() {
  const useWrongSecret = process.argv.includes("--wrong");
  const deployPath = path.resolve(process.cwd(), "deployment.json");
  const lockedPath = path.resolve(process.cwd(), "locked-cell.json");

  if (!fs.existsSync(deployPath) || !fs.existsSync(lockedPath)) {
    throw new Error(
      "Missing deployment.json or locked-cell.json. Run 'npm run deploy' and 'npm run lock' first."
    );
  }

  const deployment = JSON.parse(
    fs.readFileSync(deployPath, "utf8")
  ) as DeploymentInfo;
  const locked = JSON.parse(
    fs.readFileSync(lockedPath, "utf8")
  ) as LockedCellInfo;

  const { client, signer } = getSigner();
  const receiverAddr = await signer.getRecommendedAddressObj();
  const preimageText = useWrongSecret ? "WRONG-SECRET" : getSecret();
  const preimageBytes = ccc.bytesFrom(preimageText, "utf8");

  console.log(
    useWrongSecret
      ? "=== Negative Test: Unlock hoanganh-hashlock with WRONG secret ==="
      : "=== Unlock hoanganh-hashlock Cell on CKB Testnet ==="
  );
  console.log("Locked OutPoint :", `${locked.outPoint.txHash}:${locked.outPoint.index}`);
  console.log("Preimage Tried  :", preimageText);
  console.log("Receiver        :", receiverAddr.toString());

  const inputCapacity = ccc.fixedPointFrom(locked.capacityCkb);
  const fee = ccc.fixedPointFrom("0.001");
  const witnessArgs = ccc.WitnessArgs.from({
    lock: preimageBytes,
  });

  const tx = ccc.Transaction.from({
    cellDeps: [
      {
        outPoint: deployment.outPoint,
        depType: "code",
      },
    ],
    inputs: [
      {
        previousOutput: locked.outPoint,
      },
    ],
    outputs: [
      {
        capacity: inputCapacity - fee,
        lock: receiverAddr.script,
      },
    ],
    outputsData: ["0x"],
    witnesses: [witnessArgs.toBytes()],
  });

  const txHash = await client.sendTransaction(tx);
  console.log("Unlock Tx Hash  :", txHash);
  console.log("Explorer        :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);
  console.log("Cell unlocked successfully on CKB Testnet!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Unlock rejected / failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});

import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  CounterCellInfo,
  DeploymentInfo,
  encodeCounterState,
  EXPLORER_TX_URL,
  getSigner,
} from "./config.js";

async function main() {
  const deployPath = path.resolve(process.cwd(), "deployment.json");
  if (!fs.existsSync(deployPath)) {
    throw new Error("deployment.json not found. Run 'npm run deploy' first.");
  }

  const deployment = JSON.parse(
    fs.readFileSync(deployPath, "utf8")
  ) as DeploymentInfo;
  const { client, signer } = getSigner();
  const ownerAddr = await signer.getRecommendedAddressObj();

  const step = BigInt(process.env.COUNTER_STEP?.trim() || "5");
  const typeArgs = ccc.hexFrom(ccc.bytesFrom(`HOANGANH-W08-${Date.now()}`, "utf8"));
  const counterData = encodeCounterState(0n, step);

  console.log("=== Create Molecule Counter Cell on CKB Testnet ===");
  console.log("Owner          :", ownerAddr.toString());
  console.log("Type CodeHash  :", deployment.codeHash);
  console.log("Initial State  :", `{ count: 0, step: ${step.toString()} }`);
  console.log("Molecule Hex   :", ccc.hexFrom(counterData));

  const tx = ccc.Transaction.from({
    cellDeps: [
      {
        outPoint: deployment.outPoint,
        depType: "code",
      },
    ],
    outputs: [
      {
        capacity: ccc.fixedPointFrom(150),
        lock: ownerAddr.script,
        type: {
          codeHash: deployment.codeHash,
          hashType: deployment.hashType,
          args: typeArgs,
        },
      },
    ],
    outputsData: [counterData],
  });

  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);

  const txHash = await signer.sendTransaction(tx);
  console.log("Create Tx Hash :", txHash);
  console.log("Explorer       :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);

  const info: CounterCellInfo = {
    txHash,
    outPoint: { txHash, index: 0 },
    typeArgs,
    count: "0",
    step: step.toString(),
    capacityCkb: "150",
  };
  const outPath = path.resolve(process.cwd(), "counter-cell.json");
  fs.writeFileSync(outPath, JSON.stringify(info, null, 2));
  console.log("Counter cell created & confirmed! Saved to:", outPath);
  process.exit(0);
}

main().catch((err) => {
  console.error("Create failed:", err);
  process.exit(1);
});

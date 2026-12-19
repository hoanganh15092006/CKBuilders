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
  const useWrongCount = process.argv.includes("--wrong");
  const deployPath = path.resolve(process.cwd(), "deployment.json");
  const counterPath = path.resolve(process.cwd(), "counter-cell.json");

  if (!fs.existsSync(deployPath) || !fs.existsSync(counterPath)) {
    throw new Error(
      "Missing deployment.json or counter-cell.json. Run 'npm run deploy' and 'npm run create' first."
    );
  }

  const deployment = JSON.parse(
    fs.readFileSync(deployPath, "utf8")
  ) as DeploymentInfo;
  const current = JSON.parse(
    fs.readFileSync(counterPath, "utf8")
  ) as CounterCellInfo;

  const { client, signer } = getSigner();
  const ownerAddr = await signer.getRecommendedAddressObj();

  const oldCount = BigInt(current.count);
  const step = BigInt(current.step);
  const nextCount = useWrongCount ? 999n : oldCount + step;
  const nextData = encodeCounterState(nextCount, step);

  console.log(
    useWrongCount
      ? "=== Negative Test: Invalid Counter Transition (count -> 999) ==="
      : "=== Valid Molecule State Transition on CKB Testnet ==="
  );
  console.log("Input OutPoint :", `${current.outPoint.txHash}:${current.outPoint.index}`);
  console.log("Transition     :", `${oldCount} -> ${nextCount} (step=${step})`);
  console.log("Molecule Hex   :", ccc.hexFrom(nextData));

  const tx = ccc.Transaction.from({
    cellDeps: [
      {
        outPoint: deployment.outPoint,
        depType: "code",
      },
    ],
    inputs: [
      {
        previousOutput: current.outPoint,
      },
    ],
    outputs: [
      {
        capacity: ccc.fixedPointFrom(current.capacityCkb),
        lock: ownerAddr.script,
        type: {
          codeHash: deployment.codeHash,
          hashType: deployment.hashType,
          args: current.typeArgs,
        },
      },
    ],
    outputsData: [nextData],
  });

  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);

  const txHash = await signer.sendTransaction(tx);
  console.log("Increment Tx   :", txHash);
  console.log("Explorer       :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);

  const updated: CounterCellInfo = {
    ...current,
    txHash,
    outPoint: { txHash, index: 0 },
    count: nextCount.toString(),
  };
  fs.writeFileSync(counterPath, JSON.stringify(updated, null, 2));
  console.log("State transition confirmed on CKB Testnet!");
  process.exit(0);
}

main().catch((err) => {
  console.error(
    "State transition rejected / failed:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});

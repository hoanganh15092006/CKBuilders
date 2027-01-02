import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  DeploymentInfo,
  encodeUdtAmount,
  EXPLORER_TX_URL,
  getUserSigner,
  TokenCellInfo,
} from "./config.js";

async function main() {
  const overCap = process.argv.includes("--overcap");
  const deployPath = path.resolve(process.cwd(), "deployment.json");
  const tokenPath = path.resolve(process.cwd(), "token-cell.json");
  if (!fs.existsSync(deployPath) || !fs.existsSync(tokenPath)) {
    throw new Error(
      "Missing deployment.json or token-cell.json. Run 'npm run deploy' and 'npm run mint' first."
    );
  }

  const deployment = JSON.parse(
    fs.readFileSync(deployPath, "utf8")
  ) as DeploymentInfo;
  const tokenCell = JSON.parse(
    fs.readFileSync(tokenPath, "utf8")
  ) as TokenCellInfo;

  const { client, signer: userSigner } = getUserSigner();
  const userAddr = await userSigner.getRecommendedAddressObj();

  const tokenType = {
    codeHash: deployment.codeHash,
    hashType: deployment.hashType,
    args: tokenCell.xudtArgs,
  };

  const outputs = overCap
    ? [
        { capacity: ccc.fixedPointFrom(180), lock: userAddr.script, type: tokenType },
        { capacity: ccc.fixedPointFrom(180), lock: userAddr.script, type: tokenType },
      ]
    : [
        { capacity: ccc.fixedPointFrom(180), lock: userAddr.script, type: tokenType },
        { capacity: ccc.fixedPointFrom(180), lock: userAddr.script, type: tokenType },
        { capacity: ccc.fixedPointFrom(180), lock: userAddr.script, type: tokenType },
      ];

  const outputsData = overCap
    ? [encodeUdtAmount(700n), encodeUdtAmount(300n)]
    : [encodeUdtAmount(400n), encodeUdtAmount(400n), encodeUdtAmount(200n)];

  console.log(
    overCap
      ? "=== Negative Test (Non-Owner): Transfer 700 + 300 HAX (Exceeds 500 HAX Cap!) ==="
      : "=== Valid Non-Owner Transfer: 1000 HAX -> 400 + 400 + 200 HAX (Within 500 HAX Cap) ==="
  );
  console.log("User Wallet    :", userAddr.toString());
  console.log("Input OutPoint :", `${tokenCell.outPoint.txHash}:${tokenCell.outPoint.index}`);

  const tx = ccc.Transaction.from({
    cellDeps: [
      {
        outPoint: deployment.outPoint,
        depType: "code",
      },
    ],
    inputs: [
      {
        previousOutput: tokenCell.outPoint,
      },
    ],
    outputs,
    outputsData,
  });

  await tx.completeInputsByCapacity(userSigner);
  await tx.completeFeeBy(userSigner);

  const txHash = await userSigner.sendTransaction(tx);
  console.log("Transfer Tx    :", txHash);
  console.log("Explorer       :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);
  console.log("Cap-enforced xUDT transfer confirmed on CKB Testnet!");
  process.exit(0);
}

main().catch((err) => {
  console.error(
    "Transfer rejected / failed:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});

import fs from "node:fs";
import path from "node:path";
import { ccc } from "@ckb-ccc/shell";
import {
  DeploymentInfo,
  EXPLORER_TX_URL,
  getSigner,
  TYPE_ID_CODE_HASH,
} from "./config.js";

async function main() {
  const binaryPath = path.resolve(
    process.cwd(),
    "../ckb-rust-script/build/release/hoanganh-counter"
  );
  if (!fs.existsSync(binaryPath)) {
    throw new Error(
      `Contract binary not found at ${binaryPath}. Run 'make build' in Week08/ckb-rust-script first.`
    );
  }

  const binary = new Uint8Array(fs.readFileSync(binaryPath));
  const { client, signer } = getSigner();
  const deployerAddr = await signer.getRecommendedAddressObj();
  const balance = await signer.getBalance();

  console.log("=== Deploy hoanganh-counter Type Script (Type ID) to CKB Testnet ===");
  console.log("Deployer :", deployerAddr.toString());
  console.log("Balance  :", ccc.fixedPointToString(balance), "CKB");
  console.log("Binary   :", binary.length, "bytes");

  const tx = ccc.Transaction.from({
    outputs: [
      {
        lock: deployerAddr.script,
        type: {
          codeHash: TYPE_ID_CODE_HASH,
          hashType: "type",
          args: "0x" + "00".repeat(32),
        },
      },
    ],
    outputsData: [binary],
  });

  await tx.completeInputsByCapacity(signer);

  const typeIdArgs = ccc.hashTypeId(tx.inputs[0], 0);
  const typeIdScript = ccc.Script.from({
    codeHash: TYPE_ID_CODE_HASH,
    hashType: "type",
    args: typeIdArgs,
  });
  tx.outputs[0].type = typeIdScript;

  await tx.completeFeeBy(signer);

  console.log("Sending Type ID deployment transaction...");
  const txHash = await signer.sendTransaction(tx);
  console.log("Tx Hash  :", txHash);
  console.log("Explorer :", `${EXPLORER_TX_URL}${txHash}`);
  console.log("Waiting for on-chain confirmation...");
  await client.waitTransaction(txHash);

  const deployment: DeploymentInfo = {
    network: "testnet",
    contractName: "hoanganh-counter",
    deployTxHash: txHash,
    outPoint: { txHash, index: 0 },
    typeIdArgs,
    codeHash: typeIdScript.hash(),
    hashType: "type",
    binaryBytes: binary.length,
    deployer: deployerAddr.toString(),
  };

  const outPath = path.resolve(process.cwd(), "deployment.json");
  fs.writeFileSync(outPath, JSON.stringify(deployment, null, 2));
  console.log("Deployment confirmed! Saved to:", outPath);
  console.log("Type Script Code Hash (Type ID):", deployment.codeHash);
  process.exit(0);
}

main().catch((err) => {
  console.error("Deploy failed:", err);
  process.exit(1);
});

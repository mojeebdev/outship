"use client";

// "Attest my 2026 on Base" on the owner's Wrapped card (DECISIONS.md, option b).
// The owner's own wallet sends it and pays the gas; outship only signs the
// year's final numbers. Hidden until the resolver is deployed; before the year
// is final it only says when it opens.

import { useState } from "react";
import { connect, getAccount, simulateContract, switchChain, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { injected } from "wagmi/connectors";
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError, type Address, type Hex } from "viem";

import { Web3Provider } from "@/components/web3-provider";
import { BUILDER_CODE_SUFFIX } from "@/lib/web3/builder-code";
import { activeChain, wagmiConfig } from "@/lib/web3/config";
import { EAS_ABI } from "@/lib/web3/eas-abi";
import { EAS_CONTRACT_ADDRESS, easscanUrl, isWrappedAttestationConfigured } from "@/lib/web3/eas";

type Authorization = {
  deadline: number;
  request: { schema: Hex; data: { recipient: Address; expirationTime: string; revocable: boolean; refUID: Hex; data: Hex; value: string } };
};

const revertName = (error: unknown) => {
  if (!(error instanceof BaseError)) return undefined;
  const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
  return reverted instanceof ContractFunctionRevertedError ? reverted.data?.errorName : undefined;
};
const rejected = (error: unknown) =>
  error instanceof BaseError ? Boolean(error.walk((e) => e instanceof UserRejectedRequestError)) : (error as { code?: number } | null)?.code === 4001;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: response.status, ok: response.ok, json: (await response.json().catch(() => ({}))) as Record<string, unknown> };
}

function Flow({ year }: { year: number }) {
  const [label, setLabel] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);

  async function run() {
    setNote(null);
    try {
      let account = getAccount(wagmiConfig);
      if (!account.address) {
        setLabel("Connect your wallet…");
        await connect(wagmiConfig, { connector: injected() });
        account = getAccount(wagmiConfig);
      }
      const wallet = account.address;
      if (!wallet) throw new Error("no wallet account available");
      if (account.chainId !== activeChain.id) {
        setLabel(`Switch to ${activeChain.name}…`);
        await switchChain(wagmiConfig, { chainId: activeChain.id });
      }

      setLabel("Signing with Outship…");
      const authorized = await postJson("/api/wrapped/attest/authorize", { recipient: wallet });
      if (!authorized.ok) throw new Error(typeof authorized.json.error === "string" ? authorized.json.error : "couldn't authorize");
      const auth = authorized.json as unknown as Authorization;
      const args = [
        { schema: auth.request.schema, data: { ...auth.request.data, expirationTime: BigInt(auth.request.data.expirationTime), value: BigInt(auth.request.data.value) } },
      ] as const;

      try {
        await simulateContract(wagmiConfig, { address: EAS_CONTRACT_ADDRESS, abi: EAS_ABI, functionName: "attest", args, account: wallet, chainId: activeChain.id });
      } catch (error) {
        const name = revertName(error);
        if (name === "WrapAlreadyAttested") throw new Error(`your ${year} is already attested. Refresh to see it.`);
        if (name === "YearNotFinished") throw new Error(`your ${year} can be attested once it's final.`);
        if (name === "SignatureExpired") throw new Error("Outship's signature expired. Try again.");
        throw error;
      }

      setLabel("Confirm in your wallet…");
      const hash = await writeContract(wagmiConfig, {
        address: EAS_CONTRACT_ADDRESS,
        abi: EAS_ABI,
        functionName: "attest",
        args,
        account: wallet,
        chainId: activeChain.id,
        dataSuffix: BUILDER_CODE_SUFFIX,
      });
      setLabel("Waiting for Base…");
      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: activeChain.id });
      if (receipt.status !== "success") throw new Error("the transaction failed onchain");

      setLabel("Verifying onchain…");
      for (let attempt = 0; attempt < 10; attempt++) {
        const saved = await postJson("/api/wrapped/attest", { txHash: hash, wallet });
        const attestation = saved.json.attestation as { uid?: string } | undefined;
        if (saved.ok && attestation?.uid) {
          setUid(attestation.uid);
          setLabel(null);
          return;
        }
        if (saved.status !== 202) throw new Error(typeof saved.json.error === "string" ? saved.json.error : "couldn't save the attestation");
        await sleep(1500 + attempt * 500);
      }
      throw new Error("attested onchain, but Outship couldn't confirm it yet. Refresh in a minute.");
    } catch (error) {
      setLabel(null);
      setNote(rejected(error) ? "You rejected it in your wallet. Nothing was sent." : error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : "attestation failed");
    }
  }

  if (uid) {
    return (
      <a className="wr-btn" href={easscanUrl(activeChain.name, uid)} target="_blank" rel="noopener noreferrer">
        Attested on Base
      </a>
    );
  }
  return (
    <>
      <button type="button" className="wr-btn" onClick={run} disabled={label !== null}>
        {label ?? `Attest my ${year} on Base`}
      </button>
      {note && <span role="status">{note}</span>}
    </>
  );
}

export function AttestWrapButton({
  year,
  final,
  attestedUid,
  opensAt,
}: {
  year: number;
  final: boolean;
  attestedUid: string | null;
  opensAt: string;
}) {
  if (!isWrappedAttestationConfigured()) return null;
  if (attestedUid) {
    return (
      <a className="wr-btn" href={easscanUrl(activeChain.name, attestedUid)} target="_blank" rel="noopener noreferrer">
        Attested on Base
      </a>
    );
  }
  if (!final) return <span>Attest your final {year} on Base from {opensAt}.</span>;
  return (
    <Web3Provider>
      <Flow year={year} />
    </Web3Provider>
  );
}

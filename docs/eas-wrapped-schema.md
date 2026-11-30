# Outship Wrapped year attestation on EAS ("Attest my 2026 on Base")

A builder can put their **final** year on Base: once per GitHub login per
year, from their own wallet, which pays the gas. Outship signs the year's
final numbers; the resolver refuses anything it didn't sign, any year that
hasn't ended, and a second attestation for the same login and year. Same
design as the ship attestation (`docs/eas-schema.md`).

## Schema

```
string githubLogin,uint16 year,uint16 score,string tier,uint32 contributions,uint16 activeDays,uint16 longestStreak,uint32 releases,uint32 pullRequestsMerged,uint64 asOf,uint64 deadline,bytes outshipSig
```

- `githubLogin` is lowercase. `tier` is empty while the pool is under 500 wraps.
- `asOf` is when outship fetched the final numbers (on or after Jan 1 of the next year).
- `outshipSig` is outship's EIP-712 signature (domain `outship-wrapped`, version `1`) over everything else plus
  `recipient` and `attester`, which must both be the builder's wallet.
- Registered **non-revocable**; the resolver's `onRevoke` returns false.

## Deploying (Mojeeb, with a funded wallet; two transactions)

1. Run the contract tests (Foundry):
   ```
   git submodule update --init --recursive contracts/lib
   npm run test:contracts
   ```
2. Deploy the resolver and register the schema on Base (owner = a wallet you hold offline; signer = the address of
   `OUTSHIP_ATTESTER_PRIVATE_KEY`, the same signer as ships):
   ```
   cd contracts
   OUTSHIP_OWNER=0x... OUTSHIP_SIGNER=0xa1c01560D74d6c8eB7B48A1A6Ee47BD13b61CfDD \
     forge script script/DeployWrapped.s.sol --rpc-url https://mainnet.base.org --account deployer --broadcast
   ```
   Or deploy from Remix: open `contracts/flat/OutshipWrappedResolver.flat.sol` (one file with OpenZeppelin 4.9.3
   and eas-contracts v1.3.0 inlined, the versions pinned in `contracts/lib`; it compiles to the same runtime code).
   Don't paste `src/OutshipWrappedResolver.sol` into Remix: Remix fetches the newest OpenZeppelin (5.x), which
   fails ("No arguments passed to the base constructor", "mcopy ... Cancun"). Compiler 0.8.27, EVM paris,
   optimizer on, 200 runs. Constructor: EAS `0x4200000000000000000000000000000000000021`, owner, signer. Then
   register the schema at base.easscan.org with the resolver address, non-revocable.
3. Put the printed resolver address and schema UID in `WRAPPED_DEPLOYMENTS.base` in `src/lib/web3/eas.ts`
   (or set `NEXT_PUBLIC_WRAPPED_RESOLVER` / `NEXT_PUBLIC_WRAPPED_SCHEMA_UID` for the build), merge, deploy.
4. Run migration `0029_wrapped_attestations.sql` (`npx wrangler d1 migrations apply DB --remote`).

Until step 3, nothing about attesting appears anywhere. After it, owners see "Attest your final 2026 on Base
from January 1, 2027" until their wrap is final, then the button.

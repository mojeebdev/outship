// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.27;

import { Script, console2 } from "forge-std/Script.sol";
import { IEAS } from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";
import { ISchemaRegistry } from "@ethereum-attestation-service/eas-contracts/contracts/ISchemaRegistry.sol";
import { ISchemaResolver } from "@ethereum-attestation-service/eas-contracts/contracts/resolver/ISchemaResolver.sol";
import { OutshipWrappedResolver } from "../src/OutshipWrappedResolver.sol";

/// Deploys OutshipWrappedResolver ("Attest my 2026 on Base") against Base's EAS predeploy and,
/// unless told not to, registers the year schema with it (non-revocable) in the same broadcast.
///
/// No key lives here: the deploying wallet comes from forge's own flags (--account, --ledger).
/// Env: OUTSHIP_OWNER (may rotate the signer), OUTSHIP_SIGNER (address of OUTSHIP_ATTESTER_PRIVATE_KEY),
/// REGISTER_SCHEMA (optional, "false" to skip registering).
///
///   forge script script/DeployWrapped.s.sol --rpc-url https://mainnet.base.org --account deployer --broadcast
contract DeployWrapped is Script {
    IEAS internal constant EAS = IEAS(0x4200000000000000000000000000000000000021);
    ISchemaRegistry internal constant REGISTRY = ISchemaRegistry(0x4200000000000000000000000000000000000020);

    // Must equal WRAPPED_ATTESTATION_SCHEMA in src/lib/attest/wrapped-typed-data.ts, character for character.
    string internal constant SCHEMA =
        "string githubLogin,uint16 year,uint16 score,string tier,uint32 contributions,uint16 activeDays,"
        "uint16 longestStreak,uint32 releases,uint32 pullRequestsMerged,uint64 asOf,uint64 deadline,bytes outshipSig";

    function run() external returns (OutshipWrappedResolver resolver, bytes32 schemaUid) {
        address owner = vm.envAddress("OUTSHIP_OWNER");
        address signer = vm.envAddress("OUTSHIP_SIGNER");
        bool register = vm.envOr("REGISTER_SCHEMA", true);

        vm.startBroadcast();
        resolver = new OutshipWrappedResolver(EAS, owner, signer);
        if (register) schemaUid = REGISTRY.register(SCHEMA, ISchemaResolver(address(resolver)), false);
        vm.stopBroadcast();

        console2.log("OutshipWrappedResolver:", address(resolver));
        console2.log("owner:", owner);
        console2.log("outshipSigner:", signer);
        if (register) {
            console2.log("Wrapped year schema UID:");
            console2.logBytes32(schemaUid);
        }
    }
}

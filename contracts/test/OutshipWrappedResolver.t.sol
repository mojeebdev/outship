// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.27;

import { Test } from "forge-std/Test.sol";
import {
    IEAS,
    Attestation,
    AttestationRequest,
    AttestationRequestData,
    RevocationRequest,
    RevocationRequestData
} from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";
import { ISchemaRegistry } from "@ethereum-attestation-service/eas-contracts/contracts/ISchemaRegistry.sol";
import { ISchemaResolver } from "@ethereum-attestation-service/eas-contracts/contracts/resolver/ISchemaResolver.sol";
import { OutshipWrappedResolver } from "../src/OutshipWrappedResolver.sol";

/// "Attest my 2026 on Base": the resolver behind the real EAS v1.3.0 contracts, as Base runs them.
contract OutshipWrappedResolverTest is Test {
    string internal constant SCHEMA =
        "string githubLogin,uint16 year,uint16 score,string tier,uint32 contributions,uint16 activeDays,"
        "uint16 longestStreak,uint32 releases,uint32 pullRequestsMerged,uint64 asOf,uint64 deadline,bytes outshipSig";

    address internal constant RESOLVER_ADDRESS = 0x00000000000000000000000000000000000057a2;
    uint256 internal constant END_OF_2026 = 1_798_761_600; // 2027-01-01T00:00:00Z

    IEAS internal eas;
    ISchemaRegistry internal registry;
    OutshipWrappedResolver internal resolver;
    bytes32 internal schemaUid;

    address internal owner = makeAddr("owner");
    uint256 internal signerKey;
    address internal signer;
    address internal builder = makeAddr("builder");
    address internal stranger = makeAddr("stranger");

    function setUp() public {
        vm.warp(END_OF_2026 + 1 days);
        (signer, signerKey) = makeAddrAndKey("outship-signer");
        registry = ISchemaRegistry(deployCode("SchemaRegistry.sol:SchemaRegistry"));
        eas = IEAS(deployCode("EAS.sol:EAS", abi.encode(registry)));
        deployCodeTo("OutshipWrappedResolver.sol:OutshipWrappedResolver", abi.encode(eas, owner, signer), RESOLVER_ADDRESS);
        resolver = OutshipWrappedResolver(payable(RESOLVER_ADDRESS));
        schemaUid = registry.register(SCHEMA, ISchemaResolver(address(resolver)), false);
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    function _wrap() internal view returns (OutshipWrappedResolver.Wrap memory wrap) {
        wrap.githubLogin = "mojeebdev";
        wrap.year = 2026;
        wrap.score = 758;
        wrap.tier = "Epic";
        wrap.contributions = 4071;
        wrap.activeDays = 268;
        wrap.longestStreak = 18;
        wrap.releases = 11;
        wrap.pullRequestsMerged = 97;
        wrap.asOf = uint64(END_OF_2026);
        wrap.deadline = uint64(block.timestamp + 15 minutes);
    }

    function _sign(uint256 key, address recipient, address attester, OutshipWrappedResolver.Wrap memory wrap)
        internal
        view
        returns (bytes memory)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, resolver.wrapDigest(recipient, attester, wrap));
        return abi.encodePacked(r, s, v);
    }

    /// The schema data is the Wrap tuple's encoding without the leading offset word a dynamic
    /// struct carries: the exact inverse of the resolver's _decode.
    function _encode(OutshipWrappedResolver.Wrap memory wrap) internal pure returns (bytes memory data) {
        bytes memory full = abi.encode(wrap);
        data = new bytes(full.length - 32);
        for (uint256 i = 0; i < data.length; i++) data[i] = full[i + 32];
    }

    function _request(address recipient, bytes memory data) internal view returns (AttestationRequest memory) {
        return AttestationRequest({
            schema: schemaUid,
            data: AttestationRequestData({
                recipient: recipient,
                expirationTime: 0,
                revocable: false,
                refUID: bytes32(0),
                data: data,
                value: 0
            })
        });
    }

    function _signed() internal view returns (OutshipWrappedResolver.Wrap memory wrap) {
        wrap = _wrap();
        wrap.outshipSig = _sign(signerKey, builder, builder, wrap);
    }

    function _attestAs(address from, address recipient, bytes memory data) internal returns (bytes32) {
        vm.prank(from);
        return eas.attest(_request(recipient, data));
    }

    // ── the happy path ───────────────────────────────────────────────────────

    function test_ValidSignatureAttestsAFinishedYear() public {
        OutshipWrappedResolver.Wrap memory wrap = _signed();
        bytes32 uid = _attestAs(builder, builder, _encode(wrap));
        Attestation memory attestation = eas.getAttestation(uid);
        assertEq(attestation.schema, schemaUid);
        assertEq(attestation.attester, builder);
        assertEq(attestation.recipient, builder);
        assertFalse(attestation.revocable);
        assertEq(resolver.attestationForWrap(resolver.wrapKey("mojeebdev", 2026)), uid);
    }

    function test_YearEndIsJanuaryFirstUtc() public view {
        assertEq(resolver.yearEnd(2026), END_OF_2026);
        assertEq(resolver.yearEnd(2027), 1_830_297_600); // 2028-01-01
        assertEq(resolver.yearEnd(2028), 1_861_920_000); // 2029-01-01, after a leap year
    }

    // ── refusals ─────────────────────────────────────────────────────────────

    function test_RevertWhen_YearNotFinished() public {
        vm.warp(END_OF_2026 - 1 hours);
        OutshipWrappedResolver.Wrap memory wrap = _wrap();
        wrap.deadline = uint64(block.timestamp + 15 minutes);
        wrap.outshipSig = _sign(signerKey, builder, builder, wrap);
        vm.expectRevert(abi.encodeWithSelector(OutshipWrappedResolver.YearNotFinished.selector, uint16(2026)));
        _attestAs(builder, builder, _encode(wrap));
    }

    function test_RevertWhen_NumbersFromBeforeYearEnd() public {
        OutshipWrappedResolver.Wrap memory wrap = _wrap();
        wrap.asOf = uint64(END_OF_2026 - 1);
        wrap.outshipSig = _sign(signerKey, builder, builder, wrap);
        vm.expectRevert(abi.encodeWithSelector(OutshipWrappedResolver.YearNotFinished.selector, uint16(2026)));
        _attestAs(builder, builder, _encode(wrap));
    }

    function test_RevertWhen_WrongSigner() public {
        (, uint256 otherKey) = makeAddrAndKey("not-outship");
        OutshipWrappedResolver.Wrap memory wrap = _wrap();
        wrap.outshipSig = _sign(otherKey, builder, builder, wrap);
        vm.expectRevert(OutshipWrappedResolver.InvalidOutshipSignature.selector);
        _attestAs(builder, builder, _encode(wrap));
    }

    function test_RevertWhen_DeadlinePassed() public {
        OutshipWrappedResolver.Wrap memory wrap = _signed();
        vm.warp(block.timestamp + 16 minutes);
        vm.expectRevert(OutshipWrappedResolver.SignatureExpired.selector);
        _attestAs(builder, builder, _encode(wrap));
    }

    function test_RevertWhen_DataTampered() public {
        OutshipWrappedResolver.Wrap memory wrap = _signed();
        wrap.score = 999;
        vm.expectRevert(OutshipWrappedResolver.InvalidOutshipSignature.selector);
        _attestAs(builder, builder, _encode(wrap));
    }

    function test_RevertWhen_SomeoneElseUsesTheSignature() public {
        OutshipWrappedResolver.Wrap memory wrap = _signed();
        vm.expectRevert(OutshipWrappedResolver.InvalidOutshipSignature.selector);
        _attestAs(stranger, stranger, _encode(wrap));
    }

    function test_RevertWhen_RecipientIsNotTheAttester() public {
        OutshipWrappedResolver.Wrap memory wrap = _wrap();
        wrap.outshipSig = _sign(signerKey, stranger, builder, wrap);
        vm.expectRevert(OutshipWrappedResolver.RecipientNotAttester.selector);
        _attestAs(builder, stranger, _encode(wrap));
    }

    function test_RevertWhen_YearAttestedTwice() public {
        bytes32 first = _attestAs(builder, builder, _encode(_signed()));
        OutshipWrappedResolver.Wrap memory again = _wrap();
        again.deadline = uint64(block.timestamp + 10 minutes); // a fresh signature, so a different digest
        again.outshipSig = _sign(signerKey, builder, builder, again);
        vm.expectRevert(abi.encodeWithSelector(OutshipWrappedResolver.WrapAlreadyAttested.selector, first));
        _attestAs(builder, builder, _encode(again));
    }

    function test_RevertWhen_DigestReplayed() public {
        OutshipWrappedResolver.Wrap memory wrap = _signed();
        _attestAs(builder, builder, _encode(wrap));
        vm.expectRevert(OutshipWrappedResolver.DigestAlreadyUsed.selector);
        _attestAs(builder, builder, _encode(wrap));
    }

    function test_RevertWhen_AttestationWouldExpire() public {
        OutshipWrappedResolver.Wrap memory wrap = _signed();
        AttestationRequest memory request = _request(builder, _encode(wrap));
        request.data.expirationTime = uint64(block.timestamp + 365 days);
        vm.prank(builder);
        vm.expectRevert(OutshipWrappedResolver.ExpiringAttestation.selector);
        eas.attest(request);
    }

    function test_AttestationsCantBeRevoked() public {
        bytes32 uid = _attestAs(builder, builder, _encode(_signed()));
        vm.prank(builder);
        vm.expectRevert();
        eas.revoke(RevocationRequest({ schema: schemaUid, data: RevocationRequestData({ uid: uid, value: 0 }) }));
    }

    // ── keys and ownership ───────────────────────────────────────────────────

    function test_SignerRotation() public {
        (address next, uint256 nextKey) = makeAddrAndKey("next-signer");
        vm.prank(owner);
        resolver.setOutshipSigner(next);
        OutshipWrappedResolver.Wrap memory stale = _signed();
        vm.expectRevert(OutshipWrappedResolver.InvalidOutshipSignature.selector);
        _attestAs(builder, builder, _encode(stale));
        OutshipWrappedResolver.Wrap memory fresh = _wrap();
        fresh.outshipSig = _sign(nextKey, builder, builder, fresh);
        _attestAs(builder, builder, _encode(fresh));
    }

    function test_RevertWhen_StrangerRotatesSigner() public {
        vm.prank(stranger);
        vm.expectRevert();
        resolver.setOutshipSigner(stranger);
    }

    function test_DeployerIsNotOwner() public view {
        assertEq(resolver.owner(), owner);
        assertEq(resolver.outshipSigner(), signer);
    }

    // ── agreement with the server's signer ───────────────────────────────────

    /// The same inputs as src/lib/attest/__tests__/wrapped-typed-data.test.ts.
    function test_DigestMatchesViem() public {
        vm.chainId(84_532);
        address wallet = 0x1111111111111111111111111111111111111111;
        OutshipWrappedResolver.Wrap memory wrap = _wrap();
        wrap.asOf = 1_798_761_600;
        wrap.deadline = 1_798_762_500;
        assertEq(resolver.wrapDigest(wallet, wallet, wrap), 0x790f1368e19d7aa647967077b34a388230102e4f338486624ba344bbb8ea4118);
    }
}

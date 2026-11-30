// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.27;

import { IEAS, Attestation } from "@ethereum-attestation-service/eas-contracts/contracts/IEAS.sol";
import { SchemaResolver } from "@ethereum-attestation-service/eas-contracts/contracts/resolver/SchemaResolver.sol";
import { Ownable2Step } from "@openzeppelin/contracts/access/Ownable2Step.sol";
import { ECDSA } from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import { EIP712 } from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/// @title OutshipWrappedResolver
/// @notice The EAS resolver for Outship Wrapped's year schema: "Attest my 2026 on Base". It accepts
///         only attestations whose data outship signed, for a year that has ended, once per GitHub
///         login per year. The builder submits from their own wallet and pays the gas; outship's
///         key only signs. Same design and reasons as OutshipShipResolver (see its notes).
/// @dev Schema (decode order matters, append-only):
///      string githubLogin,uint16 year,uint16 score,string tier,uint32 contributions,uint16 activeDays,
///      uint16 longestStreak,uint32 releases,uint32 pullRequestsMerged,uint64 asOf,uint64 deadline,
///      bytes outshipSig
contract OutshipWrappedResolver is SchemaResolver, EIP712, Ownable2Step {
    bytes32 public constant WRAP_TYPEHASH = keccak256(
        "Wrap(address recipient,address attester,string githubLogin,uint16 year,uint16 score,string tier,"
        "uint32 contributions,uint16 activeDays,uint16 longestStreak,uint32 releases,uint32 pullRequestsMerged,"
        "uint64 asOf,uint64 deadline)"
    );

    /// @notice The only key whose signatures this resolver accepts.
    address public outshipSigner;

    /// @notice EIP-712 digests that already produced an attestation. One signature, one receipt.
    mapping(bytes32 digest => bool used) public usedDigests;

    /// @notice The attestation each (login, year) already has, keyed by wrapKey(login, year).
    ///         One year, one receipt. Public, so outship can find a receipt whose save never happened.
    mapping(bytes32 wrapKey => bytes32 uid) public attestationForWrap;

    event OutshipSignerRotated(address indexed previousSigner, address indexed newSigner);

    error ZeroAddress();
    error SignatureExpired();
    error InvalidOutshipSignature();
    error RecipientNotAttester();
    error DigestAlreadyUsed();
    error ExpiringAttestation();
    error YearNotFinished(uint16 year);
    error WrapAlreadyAttested(bytes32 uid);

    struct Wrap {
        string githubLogin;
        uint16 year;
        uint16 score;
        string tier;
        uint32 contributions;
        uint16 activeDays;
        uint16 longestStreak;
        uint32 releases;
        uint32 pullRequestsMerged;
        uint64 asOf;
        uint64 deadline;
        bytes outshipSig;
    }

    constructor(IEAS eas, address initialOwner, address initialSigner)
        SchemaResolver(eas)
        EIP712("outship-wrapped", "1")
    {
        if (initialOwner == address(0) || initialSigner == address(0)) revert ZeroAddress();
        _transferOwnership(initialOwner);
        outshipSigner = initialSigner;
        emit OutshipSignerRotated(address(0), initialSigner);
    }

    /// @notice Replace the signing key. Signatures from the old key stop working immediately.
    function setOutshipSigner(address newSigner) external onlyOwner {
        if (newSigner == address(0)) revert ZeroAddress();
        emit OutshipSignerRotated(outshipSigner, newSigner);
        outshipSigner = newSigner;
    }

    /// @notice The key a (login, year) receipt is stored under. The login is lowercase, as outship signs it.
    function wrapKey(string memory githubLogin, uint16 year) public pure returns (bytes32) {
        return keccak256(abi.encode(keccak256(bytes(githubLogin)), year));
    }

    /// @notice 00:00:00 UTC on January 1 of `year + 1`: the moment `year` is final.
    function yearEnd(uint16 year) public pure returns (uint256) {
        // Days from 1970-01-01 to Jan 1 of y (Gregorian), for y >= 1970.
        uint256 y = uint256(year) + 1;
        uint256 days_ = 365 * (y - 1970) + ((y - 1969) / 4) - ((y - 1901) / 100) + ((y - 1601) / 400);
        return days_ * 1 days;
    }

    /// @notice The digest outship signs. Public so the server's signature can be checked in tests.
    function wrapDigest(address recipient, address attester, Wrap memory wrap) public view returns (bytes32) {
        // Every member is one 32-byte word; split in two only for the legacy compiler's stack.
        bytes memory head = abi.encode(
            WRAP_TYPEHASH,
            recipient,
            attester,
            keccak256(bytes(wrap.githubLogin)),
            wrap.year,
            wrap.score,
            keccak256(bytes(wrap.tier))
        );
        bytes memory tail = abi.encode(
            wrap.contributions,
            wrap.activeDays,
            wrap.longestStreak,
            wrap.releases,
            wrap.pullRequestsMerged,
            wrap.asOf,
            wrap.deadline
        );
        return _hashTypedDataV4(keccak256(bytes.concat(head, tail)));
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    function onAttest(Attestation calldata attestation, uint256 /* value */ ) internal override returns (bool) {
        Wrap memory wrap = _decode(attestation.data);

        if (block.timestamp > wrap.deadline) revert SignatureExpired();
        if (attestation.attester != attestation.recipient) revert RecipientNotAttester();
        if (attestation.expirationTime != 0) revert ExpiringAttestation();
        // Only a finished year: its numbers can't change any more.
        if (block.timestamp < yearEnd(wrap.year) || wrap.asOf < yearEnd(wrap.year)) revert YearNotFinished(wrap.year);

        bytes32 digest = wrapDigest(attestation.recipient, attestation.attester, wrap);
        (address signer, ECDSA.RecoverError recoverError) = ECDSA.tryRecover(digest, wrap.outshipSig);
        if (recoverError != ECDSA.RecoverError.NoError || signer != outshipSigner) revert InvalidOutshipSignature();

        if (usedDigests[digest]) revert DigestAlreadyUsed();
        usedDigests[digest] = true;

        bytes32 key = wrapKey(wrap.githubLogin, wrap.year);
        bytes32 existing = attestationForWrap[key];
        if (existing != bytes32(0)) revert WrapAlreadyAttested(existing);
        attestationForWrap[key] = attestation.uid;

        return true;
    }

    /// @notice Year attestations are permanent. (The schema is also registered non-revocable.)
    function onRevoke(Attestation calldata, uint256) internal pure override returns (bool) {
        return false;
    }

    function _decode(bytes calldata data) private pure returns (Wrap memory wrap) {
        wrap = abi.decode(bytes.concat(abi.encode(uint256(32)), data), (Wrap));
    }
}

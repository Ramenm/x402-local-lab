// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MockUSDC} from "../src/MockUSDC.sol";

interface Vm {
    function addr(uint256 privateKey) external returns (address);
    function sign(uint256 privateKey, bytes32 digest) external returns (uint8 v, bytes32 r, bytes32 s);
    function expectRevert(bytes memory revertData) external;
    function prank(address account) external;
    function warp(uint256 timestamp) external;
}

contract MockUSDCTest {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    MockUSDC internal token;

    uint256 internal authorizerPk = 0xA11CE;
    uint256 internal attackerPk = 0xBAD;
    address internal authorizer;
    address internal attacker;
    address internal recipient = address(0xB0B);
    address internal otherRecipient = address(0xCAFE);

    function setUp() public {
        vm.warp(1_700_000_000);
        token = new MockUSDC();
        authorizer = vm.addr(authorizerPk);
        attacker = vm.addr(attackerPk);
        token.mint(authorizer, 1_000_000e6);
    }

    function testMintAndTransfer() public {
        vm.prank(authorizer);
        token.transfer(recipient, 100e6);
        assertEq(token.balanceOf(recipient), 100e6, "recipient balance");
    }

    function testTransferWithAuthorization() public {
        uint256 amount = 1_000;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 nonce = keccak256("nonce-1");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);

        assertEq(token.balanceOf(recipient), amount, "recipient balance");
        assertTrue(token.authorizationState(authorizer, nonce), "nonce should be marked used");
    }

    function testCannotReplayAuthorization() public {
        uint256 amount = 1_000;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 nonce = keccak256("nonce-replay");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);

        vm.expectRevert(bytes("authorization already used"));
        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);
    }

    function testRejectsExpiredAuthorization() public {
        uint256 amount = 1_000;
        uint256 validAfter = block.timestamp - 2 hours;
        uint256 validBefore = block.timestamp - 1 hours;
        bytes32 nonce = keccak256("nonce-expired");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        vm.expectRevert(bytes("authorization expired"));
        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);
    }

    function testRejectsNotYetValidAuthorization() public {
        uint256 amount = 1_000;
        uint256 validAfter = block.timestamp + 1 hours;
        uint256 validBefore = block.timestamp + 2 hours;
        bytes32 nonce = keccak256("nonce-not-yet-valid");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        vm.expectRevert(bytes("authorization not yet valid"));
        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);
    }

    function testRejectsZeroAmount() public {
        uint256 amount = 0;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 nonce = keccak256("nonce-zero-amount");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        vm.expectRevert(bytes("zero amount"));
        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);
    }

    function testRejectsWrongSigner() public {
        uint256 amount = 1_000;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 nonce = keccak256("nonce-wrong-signer");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(attackerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        vm.expectRevert(bytes("invalid signature"));
        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);
    }

    function testRejectsTamperedRecipient() public {
        uint256 amount = 1_000;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 nonce = keccak256("nonce-tamper-recipient");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        vm.expectRevert(bytes("invalid signature"));
        token.transferWithAuthorization(authorizer, otherRecipient, amount, validAfter, validBefore, nonce, v, r, s);
    }

    function testRejectsInsufficientBalance() public {
        uint256 amount = 2_000_000e6;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 nonce = keccak256("nonce-insufficient-balance");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, recipient, amount, validAfter, validBefore, nonce);

        vm.expectRevert(bytes("balance too low"));
        token.transferWithAuthorization(authorizer, recipient, amount, validAfter, validBefore, nonce, v, r, s);
    }

    function testRejectsZeroRecipient() public {
        uint256 amount = 1_000;
        uint256 validAfter = block.timestamp - 1;
        uint256 validBefore = block.timestamp + 1 hours;
        bytes32 nonce = keccak256("nonce-zero-recipient");

        (uint8 v, bytes32 r, bytes32 s) = signTransfer(authorizerPk, authorizer, address(0), amount, validAfter, validBefore, nonce);

        vm.expectRevert(bytes("transfer to zero"));
        token.transferWithAuthorization(authorizer, address(0), amount, validAfter, validBefore, nonce, v, r, s);
    }

    function signTransfer(
        uint256 pk,
        address from,
        address to,
        uint256 amount,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce
    ) internal returns (uint8 v, bytes32 r, bytes32 s) {
        bytes32 digest = token.authorizationDigest(from, to, amount, validAfter, validBefore, nonce);
        return vm.sign(pk, digest);
    }

    function assertEq(uint256 left, uint256 right, string memory message) internal pure {
        require(left == right, message);
    }

    function assertTrue(bool value, string memory message) internal pure {
        require(value, message);
    }
}

// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import { Test } from "forge-std/Test.sol";

import { msgValue } from "src/Constraint.sol";
import { Deployment } from "src/Deployment.sol";
import { PolicyBuilder } from "src/PolicyBuilder.sol";
import { PolicyEnforcer } from "src/PolicyEnforcer.sol";
import { PolicyEnforcerExternal } from "src/PolicyEnforcerExternal.sol";

import { PolicyEnforcerExternalHarness } from "test/harnesses/PolicyEnforcerExternalHarness.sol";

contract DeploymentDeployPolicyEnforcerExternalTest is Test {
    /// @dev Calldata of `foo(uint256)` with a zero argument.
    bytes internal constant CALLDATA = abi.encodeWithSignature("foo(uint256)", uint256(0));

    /// @dev Exposes `Deployment.deployPolicyEnforcerExternal`, so that an expected revert is this call's revert.
    function deploy() external {
        Deployment.deployPolicyEnforcerExternal();
    }

    /// @dev Returns the policy on `foo(uint256)` that holds when the message value is one.
    function _policy() private pure returns (bytes memory) {
        return PolicyBuilder.create("foo(uint256)").add(msgValue().eq(uint256(1))).build();
    }

    function test_SkipsAnAddressWithCode() public {
        assertEq(Deployment.deployPolicyEnforcerExternal(), Deployment.deployPolicyEnforcerExternal());
    }

    function test_DeployedEnforcerSeesTheDelegatingCallValue() public {
        address deployed = Deployment.deployPolicyEnforcerExternal();
        assertGt(deployed.code.length, 0);

        new PolicyEnforcerExternalHarness(deployed).enforce{ value: 1 }(_policy(), CALLDATA);
    }

    function test_RevertWhen_ProxyIsAbsent() public {
        vm.etch(Deployment.DETERMINISTIC_DEPLOYMENT_PROXY, "");

        vm.expectRevert(Deployment.DeploymentFailed.selector);
        this.deploy();
    }

    function test_RevertWhen_ProxyCallFails() public {
        // The revert data spells the address of the deployment, so only the failure of the call breaks the guard.
        address deployed = vm.computeCreate2Address(
            bytes32(0), keccak256(type(PolicyEnforcerExternal).creationCode), Deployment.DETERMINISTIC_DEPLOYMENT_PROXY
        );
        vm.mockCallRevert(Deployment.DETERMINISTIC_DEPLOYMENT_PROXY, bytes(""), abi.encodePacked(deployed));

        vm.expectRevert(Deployment.DeploymentFailed.selector);
        this.deploy();
    }

    function test_RevertWhen_DelegatingCallViolatesThePolicy() public {
        PolicyEnforcerExternalHarness harness =
            new PolicyEnforcerExternalHarness(Deployment.deployPolicyEnforcerExternal());

        vm.expectRevert(abi.encodeWithSelector(PolicyEnforcer.PolicyViolation.selector, uint32(0), uint32(0)));
        harness.enforce(_policy(), CALLDATA);
    }
}

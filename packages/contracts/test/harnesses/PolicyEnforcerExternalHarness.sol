// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import { PolicyEnforcerExternal } from "src/PolicyEnforcerExternal.sol";

/// @notice Harness contract that reaches a deployed PolicyEnforcerExternal by delegatecall.
contract PolicyEnforcerExternalHarness {
    address internal immutable POLICY_ENFORCER_EXTERNAL;

    constructor(address policyEnforcerExternal) {
        POLICY_ENFORCER_EXTERNAL = policyEnforcerExternal;
    }

    /// @dev Payable entry point that reaches `PolicyEnforcerExternal.enforce` by delegatecall.
    function enforce(bytes memory policy, bytes calldata callData) external payable {
        (bool success, bytes memory result) = POLICY_ENFORCER_EXTERNAL.delegatecall(
            abi.encodeWithSelector(PolicyEnforcerExternal.enforce.selector, policy, callData)
        );
        if (!success) {
            assembly ("memory-safe") {
                revert(add(result, 0x20), mload(result))
            }
        }
    }
}

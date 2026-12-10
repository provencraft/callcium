// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import { PolicyEnforcer } from "./PolicyEnforcer.sol";

/// @title PolicyEnforcerExternal
/// @notice Evaluation of ABI-encoded data against policy blobs, through an external function.
library PolicyEnforcerExternal {
    /// @notice Reverts when `callData` violates `policy`.
    /// @dev Requires a structurally validated policy blob. Behavior on an unvalidated blob is undefined.
    /// @param policy The policy blob with embedded descriptor.
    /// @param callData The calldata to validate.
    function enforce(bytes memory policy, bytes calldata callData) external view {
        PolicyEnforcer.enforce(policy, callData);
    }
}

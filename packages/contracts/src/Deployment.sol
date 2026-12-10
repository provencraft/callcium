// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import { PolicyEnforcerExternal } from "./PolicyEnforcerExternal.sol";

/// @title Deployment
/// @notice Deterministic deployment of the external policy enforcer.
library Deployment {
    /// @dev CREATE2 factory whose calldata is a 32-byte salt followed by creation code.
    address internal constant DETERMINISTIC_DEPLOYMENT_PROXY = 0x4e59b44847b379578588920cA78FbF26c0B4956C;

    /// @notice Thrown when the proxy does not deploy the external policy enforcer.
    error DeploymentFailed();

    /// @notice Deploys the external policy enforcer unless its address already has code.
    /// @dev The address follows from the proxy, a zero salt and the creation code.
    /// @return deployed The address of the external policy enforcer.
    function deployPolicyEnforcerExternal() internal returns (address deployed) {
        bytes memory creationCode = type(PolicyEnforcerExternal).creationCode;
        bytes32 hash = keccak256(
            abi.encodePacked(bytes1(0xff), DETERMINISTIC_DEPLOYMENT_PROXY, bytes32(0), keccak256(creationCode))
        );
        deployed = address(uint160(uint256(hash)));
        if (deployed.code.length != 0) return deployed;

        (bool success, bytes memory result) =
            DETERMINISTIC_DEPLOYMENT_PROXY.call(abi.encodePacked(bytes32(0), creationCode));
        require(success && keccak256(result) == keccak256(abi.encodePacked(deployed)), DeploymentFailed());
    }
}

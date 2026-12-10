// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import { Script } from "forge-std/Script.sol";

import { Deployment } from "src/Deployment.sol";

/// @notice Deploys PolicyEnforcerExternal through the Deterministic Deployment Proxy.
contract DeployPolicyEnforcerExternal is Script {
    /// @dev Broadcasts the deployment and returns its address.
    function run() public returns (address deployed) {
        try vm.activeFork() returns (uint256) { }
        catch {
            revert("RPC URL is missing, pass --rpc-url");
        }
        vm.broadcast();
        deployed = Deployment.deployPolicyEnforcerExternal();
    }
}

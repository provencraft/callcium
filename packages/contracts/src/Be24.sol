// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Be24
/// @notice Helpers for reading big-endian uint24 values.
library Be24 {
    /*/////////////////////////////////////////////////////////////////////////
                                     FUNCTIONS
    /////////////////////////////////////////////////////////////////////////*/

    /// @notice Reads a big-endian uint24 without bounds checks.
    /// @dev Caller must ensure `offset + 3 <= data.length`.
    /// @param data The byte buffer to read from.
    /// @param offset The byte offset to start reading.
    /// @return value The decoded uint24.
    function readUnchecked(bytes memory data, uint256 offset) internal pure returns (uint24 value) {
        assembly ("memory-safe") {
            let ptr := add(add(data, 32), offset)
            value := shr(232, mload(ptr))
        }
    }
}

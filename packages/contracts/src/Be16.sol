// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Be16
/// @notice Helpers for reading big-endian uint16 values.
library Be16 {
    /*/////////////////////////////////////////////////////////////////////////
                                     FUNCTIONS
    /////////////////////////////////////////////////////////////////////////*/

    /// @notice Reads a big-endian uint16 without bounds checks.
    /// @dev Caller must ensure `offset + 2 <= data.length`.
    /// @param data The byte buffer to read from.
    /// @param offset The byte offset to start reading.
    /// @return value The decoded uint16.
    function readUnchecked(bytes memory data, uint256 offset) internal pure returns (uint16 value) {
        assembly ("memory-safe") {
            let ptr := add(add(data, 32), offset)
            value := shr(240, mload(ptr))
        }
    }
}

import { CallciumError } from "./errors";

import type { Context } from "./types";

///////////////////////////////////////////////////////////////////////////
// Descriptor format
///////////////////////////////////////////////////////////////////////////

/** Binary layout constants for the Callcium descriptor format. */
export const DescriptorFormat = {
  VERSION: 0x02,
  HEADER_PARAMCOUNT_OFFSET: 1,
  HEADER_SIZE: 2,
  TYPECODE_SIZE: 1,
  COMPOSITE_META_SIZE: 3,
  TUPLE_HEADER_SIZE: 6,
  ARRAY_HEADER_SIZE: 4,
  ARRAY_LENGTH_SIZE: 2,
  TUPLE_FIELDCOUNT_SIZE: 2,
  META_STATIC_WORDS_SHIFT: 12,
  META_NODE_LENGTH_MASK: 0x0fff,
  MAX_NODE_LENGTH: 0x0fff,
  MAX_STATIC_ARRAY_LENGTH: 4095,
  MAX_TUPLE_FIELDS: 4089,
  MAX_STATIC_WORDS: 4095,
  MAX_PARAMS: 255,
  MAX_NESTING_DEPTH: 64,
} as const satisfies Record<string, number>;

///////////////////////////////////////////////////////////////////////////
// Policy format
///////////////////////////////////////////////////////////////////////////

/** Highest value a big-endian field of `byteWidth` bytes can represent. */
export function fieldMax(byteWidth: number): number {
  return 256 ** byteWidth - 1;
}

/** Lowest minor version, the minor of a blob that uses no extension. */
const MINOR = 0;

/** Binary layout constants and normative limits for the Callcium policy format. */
export const PolicyFormat = {
  MAJOR: 3,
  MINOR,
  SUPPORTED_MINOR: MINOR,
  MAJOR_SHIFT: 5,
  MINOR_SHIFT: 1,
  MINOR_MASK: 0x0f,
  FLAG_NO_SELECTOR: 0x01,
  SELECTOR_OFFSET: 1,
  SELECTOR_SIZE: 4,
  DESC_LENGTH_OFFSET: 5,
  DESC_LENGTH_SIZE: 2,
  DESC_OFFSET: 7,
  GROUP_COUNT_SIZE: 1,
  GROUP_RULECOUNT_SIZE: 2,
  GROUP_HEADER_SIZE: 6,
  RULE_SIZE_SIZE: 2,
  RULE_SCOPE_OFFSET: 2,
  RULE_SCOPE_SIZE: 1,
  RULE_DEPTH_OFFSET: 3,
  RULE_DEPTH_SIZE: 1,
  RULE_PATH_OFFSET: 4,
  PATH_STEP_SIZE: 2,
  PROPERTY_ID_SIZE: 2,
  RULE_QUANTIFIER_OFFSET: 3,
  RULE_QUANTIFIER_SIZE: 1,
  LOOP_DEPTH_OFFSET: 4,
  RULE_OPCODE_SIZE: 1,
  RULE_DATALENGTH_SIZE: 2,
  HINT_HEADER_SIZE: 1,
  HINT_HOP_SIZE: 8,
  HINT_HOP_INDEX_OFFSET: 4,
  HINT_HOP_META_OFFSET: 6,
  HINT_FRAME_PREFIX_SIZE: 8,
  HINT_FRAME_COUNT_OFFSET: 4,
  HINT_FRAME_META_OFFSET: 6,
  HINT_TARGET_SIZE: 7,
  HINT_TARGET_META_OFFSET: 4,
  HINT_TARGET_TYPECODE_OFFSET: 6,
  HINT_HOP_COUNT_MASK: 0x3f,
  HINT_HEADER_RESERVED_MASK: 0xc0,
  HINT_NO_INDEX: 0xffff,
  PATH_MARKER_BASE: 0xff00,
  HINT_META_ELEM_DYNAMIC: 0x8000,
  HINT_META_DYNAMIC_ARRAY: 0x4000,
  HINT_META_RESERVED_MASK: 0x3000,
  HINT_META_STRIDE_MASK: 0x0fff,
  // Normative limits.
  MAX_PATH_DEPTH: 32,
  MAX_QUANTIFIED_ARRAY_LENGTH: 256,
} as const satisfies Record<string, number>;

///////////////////////////////////////////////////////////////////////////
// Table-derived helpers
///////////////////////////////////////////////////////////////////////////

/**
 * Extract a `{ KEY: code }` map from a table with `key` and `code` fields.
 * @internal
 */
type CodeMap<T extends readonly { readonly key: string; readonly code: number }[]> = {
  readonly [E in T[number] as E["key"]]: E["code"];
};

/**
 * Render a wire code as fixed-width hex.
 * @param code - Code value.
 * @param byteWidth - Byte width of the field the code occupies.
 * @returns The code as `0x`-prefixed hex, or its decimal form when no such field can represent it.
 */
export function formatCode(code: number, byteWidth: number): string {
  if (!Number.isInteger(code) || code < 0 || code > fieldMax(byteWidth)) return String(code);
  return `0x${code.toString(16).padStart(byteWidth * 2, "0")}`;
}

/** Build a plain `{ KEY: code }` object from a table at runtime. */
export function buildCodeMap<T extends readonly { readonly key: string; readonly code: number }[]>(
  table: T,
): CodeMap<T> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- derived from the same const table that defines the type.
  return Object.fromEntries(table.map((entry) => [entry.key, entry.code])) as CodeMap<T>;
}

///////////////////////////////////////////////////////////////////////////
// Type code ranges
///////////////////////////////////////////////////////////////////////////

/** ABI type code ranges and sentinel values for the descriptor format. */
export const TypeCode = {
  UINT_MIN: 0x01,
  UINT_MAX: 0x20,
  INT_MIN: 0x21,
  INT_MAX: 0x40,
  ADDRESS: 0x41,
  BOOL: 0x42,
  FUNCTION: 0x43,
  FIXED_BYTES_MIN: 0x50,
  FIXED_BYTES_MAX: 0x6f,
  BYTES: 0x70,
  STRING: 0x71,
  STATIC_ARRAY: 0x80,
  DYNAMIC_ARRAY: 0x81,
  TUPLE: 0x90,
} as const satisfies Record<string, number>;

///////////////////////////////////////////////////////////////////////////
// Context property IDs
///////////////////////////////////////////////////////////////////////////

// oxfmt-ignore
const CTX_PROPERTY_TABLE = [
  { key: "MSG_SENDER", code: 0x0000, label: "msg.sender", contextKey: "msgSender", typeCode: TypeCode.ADDRESS },
  { key: "MSG_VALUE", code: 0x0001, label: "msg.value", contextKey: "msgValue", typeCode: TypeCode.UINT_MAX },
  { key: "BLOCK_TIMESTAMP", code: 0x0002, label: "block.timestamp", contextKey: "blockTimestamp", typeCode: TypeCode.UINT_MAX },
  { key: "BLOCK_NUMBER", code: 0x0003, label: "block.number", contextKey: "blockNumber", typeCode: TypeCode.UINT_MAX },
  { key: "CHAIN_ID", code: 0x0004, label: "block.chainid", contextKey: "chainId", typeCode: TypeCode.UINT_MAX },
  { key: "TX_ORIGIN", code: 0x0005, label: "tx.origin", contextKey: "txOrigin", typeCode: TypeCode.ADDRESS },
  { key: "BASE_FEE", code: 0x0006, label: "block.basefee", contextKey: "baseFee", typeCode: TypeCode.UINT_MAX },
  { key: "GAS_PRICE", code: 0x0007, label: "tx.gasprice", contextKey: "gasPrice", typeCode: TypeCode.UINT_MAX },
] as const;

/** Well-known context property IDs for context-scope rules. */
export const ContextProperty = buildCodeMap(CTX_PROPERTY_TABLE);

/** Maximum valid context property ID. */
export const MAX_CONTEXT_PROPERTY_ID = Math.max(...CTX_PROPERTY_TABLE.map((entry) => entry.code));

/** Display metadata for a context property code. */
export type ContextPropertyInfo = { label: string; contextKey: keyof Context; typeCode: number };

const ctxPropertyByCode: ReadonlyMap<number, ContextPropertyInfo> = new Map<number, ContextPropertyInfo>(
  CTX_PROPERTY_TABLE.map((entry) => [
    entry.code,
    { label: entry.label, contextKey: entry.contextKey, typeCode: entry.typeCode },
  ]),
);

/**
 * Look up a context property code in the assigned set.
 * @param code - Context property ID.
 * @returns Display metadata, or undefined when the ID names no assigned property.
 */
export function findContextProperty(code: number): ContextPropertyInfo | undefined {
  return ctxPropertyByCode.get(code);
}

/**
 * Map a context property code to its display label and ABI type code.
 * @param code - Context property ID.
 * @returns Display metadata including the ABI type code for the property value.
 * @throws {CallciumError} If the code is not a recognised context property.
 */
export function lookupContextProperty(code: number): ContextPropertyInfo {
  const info = ctxPropertyByCode.get(code);
  if (!info) {
    throw new CallciumError(
      "UNKNOWN_CONTEXT_PROPERTY",
      `Unknown context property ID ${formatCode(code, PolicyFormat.PROPERTY_ID_SIZE)}`,
    );
  }
  return info;
}

///////////////////////////////////////////////////////////////////////////
// Scope codes
///////////////////////////////////////////////////////////////////////////

const SCOPE_TABLE = [
  { key: "CONTEXT", code: 0x00, label: "context" },
  { key: "CALLDATA", code: 0x01, label: "calldata" },
  { key: "LOOP", code: 0x02, label: "loop" },
] as const;

/** Rule scope discriminant: context (EVM environment), calldata (ABI payload) or loop (array elements). */
export const Scope = buildCodeMap(SCOPE_TABLE);

/** A defined scope code. */
export type ScopeCode = (typeof SCOPE_TABLE)[number]["code"];

/** Display metadata for a scope code. */
export type ScopeInfo = { label: string };

const scopeByCode: ReadonlyMap<number, ScopeInfo> = new Map<number, ScopeInfo>(
  SCOPE_TABLE.map((entry) => [entry.code, { label: entry.label }]),
);

/** Check whether a scope byte is a defined scope code. */
export function isScopeCode(code: number): code is ScopeCode {
  return scopeByCode.has(code);
}

/**
 * Map a scope code to its display label.
 * @param code - Scope byte value.
 * @returns Display metadata for the scope.
 * @throws {CallciumError} If the code is not a recognised scope.
 */
export function lookupScope(code: number): ScopeInfo {
  const info = scopeByCode.get(code);
  if (!info) throw new CallciumError("UNKNOWN_SCOPE", `Unknown scope value ${code}`);
  return info;
}

///////////////////////////////////////////////////////////////////////////
// Quantifier codes
///////////////////////////////////////////////////////////////////////////

const QUANTIFIER_TABLE = [
  { key: "ALL", code: 0x01, label: "all" },
  { key: "ANY", code: 0x02, label: "any" },
] as const;

/** Loop quantifier: the body holds for every element (`ALL`) or for some element (`ANY`). */
export const LoopQuantifier = buildCodeMap(QUANTIFIER_TABLE);

/** A defined loop quantifier code. */
export type QuantifierCode = (typeof QUANTIFIER_TABLE)[number]["code"];

/** Display metadata for a loop quantifier code. */
export type QuantifierInfo = { label: string };

const quantifierByCode: ReadonlyMap<number, QuantifierInfo> = new Map<number, QuantifierInfo>(
  QUANTIFIER_TABLE.map((entry) => [entry.code, { label: entry.label }]),
);

/** Check whether a quantifier byte is a defined quantifier code. */
export function isQuantifierCode(code: number): code is QuantifierCode {
  return quantifierByCode.has(code);
}

/**
 * Map a loop quantifier code to its display label.
 * @param code - Quantifier byte value.
 * @returns Display metadata for the quantifier.
 * @throws {CallciumError} If the code is not a recognised quantifier.
 */
export function lookupQuantifier(code: number): QuantifierInfo {
  const info = quantifierByCode.get(code);
  if (!info) throw new CallciumError("UNKNOWN_QUANTIFIER", `Unknown quantifier value ${code}`);
  return info;
}

///////////////////////////////////////////////////////////////////////////
// Operator codes
///////////////////////////////////////////////////////////////////////////

/** Operand count category of an operator. */
export type Operands = "single" | "range" | "variadic";

/** @internal */
const OP_TABLE = [
  { key: "EQ", code: 0x01, label: "==", operands: "single" },
  { key: "GT", code: 0x02, label: ">", operands: "single" },
  { key: "LT", code: 0x03, label: "<", operands: "single" },
  { key: "GTE", code: 0x04, label: ">=", operands: "single" },
  { key: "LTE", code: 0x05, label: "<=", operands: "single" },
  { key: "BETWEEN", code: 0x06, label: "between", operands: "range" },
  { key: "IN", code: 0x07, label: "in", operands: "variadic" },
  { key: "BITMASK_ALL", code: 0x10, label: "bitmask all", operands: "single" },
  { key: "BITMASK_ANY", code: 0x11, label: "bitmask any", operands: "single" },
  { key: "BITMASK_NONE", code: 0x12, label: "bitmask none", operands: "single" },
  { key: "LENGTH_EQ", code: 0x18, label: "length ==", operands: "single" },
  { key: "LENGTH_GT", code: 0x19, label: "length >", operands: "single" },
  { key: "LENGTH_LT", code: 0x1a, label: "length <", operands: "single" },
  { key: "LENGTH_GTE", code: 0x1b, label: "length >=", operands: "single" },
  { key: "LENGTH_LTE", code: 0x1c, label: "length <=", operands: "single" },
  { key: "LENGTH_BETWEEN", code: 0x1d, label: "length between", operands: "range" },
] as const;

/** Callcium policy operator codes, with the NOT flag and the operand source fields. */
export const Op = { ...buildCodeMap(OP_TABLE), NOT: 0x80, SOURCE_SHIFT: 5, COMPARISON_MASK: 0x1f } as const;

/** A defined comparison code. */
export type ComparisonCode = (typeof OP_TABLE)[number]["code"];

const SOURCE_TABLE = [
  { key: "CONSTANT", code: 0, labelSuffix: "" },
  { key: "CONTEXT", code: 1, labelSuffix: " ctx" },
] as const;

/** Operand source: constant values, or a context property. */
export const Source = buildCodeMap(SOURCE_TABLE);

/** A defined operand source code. */
export type SourceCode = (typeof SOURCE_TABLE)[number]["code"];

/** Display metadata for an operator code. */
export type OpInfo = { label: string; operands: Operands };

const opByCode: ReadonlyMap<number, OpInfo> = new Map<number, OpInfo>(
  OP_TABLE.map((entry) => [entry.code, { label: entry.label, operands: entry.operands }]),
);

const labelSuffixBySource: ReadonlyMap<number, string> = new Map<number, string>(
  SOURCE_TABLE.map((entry) => [entry.code, entry.labelSuffix]),
);

/** Check whether a comparison is a defined comparison code. */
export function isComparisonCode(code: number): code is ComparisonCode {
  return opByCode.has(code);
}

/** Check whether a source is a defined operand source code. */
export function isSourceCode(code: number): code is SourceCode {
  return labelSuffixBySource.has(code);
}

/** The comparison bits of an operator code. */
export function comparisonOf(opCode: number): number {
  return opCode & Op.COMPARISON_MASK;
}

/** The operand source bits of an operator code. */
export function sourceOf(opCode: number): number {
  return (opCode & ~Op.NOT) >> Op.SOURCE_SHIFT;
}

/**
 * Map an operator code to its display label. Strips the NOT flag automatically. A context source adds ` ctx`.
 * @param code - Operator byte value (can include the NOT flag).
 * @returns Display metadata for the base operator.
 * @throws {CallciumError} If the base code is not a recognised operator.
 */
export function lookupOp(code: number): OpInfo {
  const base = code & ~Op.NOT;
  const info = opByCode.get(comparisonOf(base));
  const labelSuffix = labelSuffixBySource.get(sourceOf(base));
  if (!info || labelSuffix === undefined)
    throw new CallciumError(
      "UNKNOWN_OPERATOR",
      `Unknown operator code ${formatCode(base, PolicyFormat.RULE_OPCODE_SIZE)}`,
    );
  return { label: `${info.label}${labelSuffix}`, operands: info.operands };
}

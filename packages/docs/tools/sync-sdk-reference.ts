import { existsSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

///////////////////////////////////////////////////////////////////////////
// Configuration
///////////////////////////////////////////////////////////////////////////

const TYPEDOC_JSON = join(import.meta.dirname, "../../sdk/.typedoc/api.json");
const OUTPUT_ROOT = join(import.meta.dirname, "../content/docs/sdk/reference");
const SDK_SRC_REL = relative(OUTPUT_ROOT, join(import.meta.dirname, "../../sdk/src"));

type SectionKey = "primary" | "helpers" | "types";

interface PageSpec {
  title: string;
  description: string;
  sections: Record<SectionKey, string[]>;
  /** Pages that render types via AutoTypeTable instead of inline signatures. */
  autoTypeTable?: boolean;
  /** Source module file used by AutoTypeTable (relative to packages/sdk/src). */
  autoTypeTableSource?: string;
}

/**
 * Every export name here must be a top-level export from the SDK barrel (packages/sdk/src/index.ts). The barrel is the
 * canonical public API surface.
 */
export const ASSEMBLY_MAP: Record<string, PageSpec> = {
  "policy-builder": {
    title: "PolicyBuilder",
    description: "Fluent builder for Callcium policies.",
    sections: { primary: ["PolicyBuilder"], helpers: [], types: [] },
  },
  constraint: {
    title: "Constraint",
    description: "Constraint helpers and builder types.",
    sections: {
      primary: [],
      helpers: [
        "arg",
        "msgSender",
        "msgValue",
        "blockTimestamp",
        "blockNumber",
        "chainId",
        "txOrigin",
        "baseFee",
        "gasPrice",
      ],
      types: ["ConstraintBuilder", "ScalarValue"],
    },
  },
  "policy-validator": {
    title: "PolicyValidator",
    description: "Static validation of policies against their declared signatures.",
    sections: { primary: ["PolicyValidator"], helpers: ["isOpAllowed"], types: [] },
  },
  "policy-enforcer": {
    title: "PolicyEnforcer",
    description: "Offchain policy enforcement against ABI-encoded data.",
    sections: { primary: ["PolicyEnforcer"], helpers: [], types: [] },
  },
  "policy-coder": {
    title: "PolicyCoder",
    description: "Encode policies in canonical form, and decode and inspect binary policy blobs.",
    sections: { primary: ["PolicyCoder"], helpers: [], types: [] },
  },
  path: {
    title: "Path",
    description: "Path step encoding and quantifier steps.",
    sections: {
      primary: [],
      helpers: ["parsePathSteps"],
      types: ["Quantifier"],
    },
  },
  descriptor: {
    title: "Descriptor",
    description: "Encode ABI type strings into binary descriptors, inspect them, and read the type strings back.",
    sections: { primary: ["DescriptorCoder"], helpers: [], types: [] },
  },
  hint: {
    title: "Hint",
    description: "Compile paths into the hints that address their targets in calldata.",
    sections: {
      primary: ["Hint"],
      helpers: [],
      types: ["HintResult", "CompiledHint", "HintFault", "HintFaultCode"],
    },
    autoTypeTable: true,
    autoTypeTableSource: "hint.ts",
  },
  bytes: {
    title: "Bytes",
    description: "Convert between 0x-prefixed hex strings and byte arrays.",
    sections: { primary: [], helpers: ["hexToBytes", "bytesToHex"], types: [] },
  },
  constants: {
    title: "Constants",
    description: "Protocol constants, enums, and lookup helpers.",
    sections: {
      primary: [],
      helpers: ["lookupOp", "lookupScope", "lookupQuantifier", "lookupContextProperty", "lookupTypeCode"],
      types: [
        "Op",
        "Source",
        "TypeCode",
        "Scope",
        "LoopQuantifier",
        "ContextProperty",
        "Operands",
        "OpInfo",
        "ScopeInfo",
        "QuantifierInfo",
        "ContextPropertyInfo",
        "ComparisonCode",
        "ScopeCode",
        "QuantifierCode",
        "TypeCodeInfo",
        "TypeClassInfo",
        "TypeClass",
      ],
    },
  },
  types: {
    title: "Types",
    description: "Core TypeScript types exported by the SDK.",
    sections: {
      primary: [],
      helpers: [],
      types: [
        "Hex",
        "Address",
        "Span",
        "Field",
        "PolicyData",
        "Rule",
        "BodyRule",
        "LoopRule",
        "Constraint",
        "DecodedPolicy",
        "DecodedGroup",
        "DecodedRule",
        "DecodedTest",
        "DecodedLoop",
        "DecodedHint",
        "DecodedFrameHint",
        "DecodedHop",
        "ArrayMeta",
        "DecodedOperator",
        "DecodedDescriptor",
        "DecodedNode",
        "Issue",
        "IssueCode",
        "IssueSeverity",
        "IssueCategory",
        "RuleLocation",
        "Context",
        "EnforceResult",
        "Violation",
        "ViolationCode",
        "NavigationViolationCode",
        "MissingSelectorViolation",
        "SelectorMismatchViolation",
        "MissingContextViolation",
        "ValueMismatchViolation",
        "CalldataNavigationViolation",
        "NonCanonicalValueViolation",
        "QuantifierLimitExceededViolation",
        "QuantifierNoMatchViolation",
      ],
    },
    autoTypeTable: true,
    autoTypeTableSource: "types.ts",
  },
  errors: {
    title: "Errors",
    description:
      "Error classes the SDK throws for malformed input, failed validation and policy violations, with their error codes.",
    sections: {
      primary: ["CallciumError", "ValidationError", "PolicyViolationError"],
      helpers: [],
      types: ["CallciumErrorCode"],
    },
    autoTypeTable: true,
    autoTypeTableSource: "errors.ts",
  },
};

///////////////////////////////////////////////////////////////////////////
// Coverage validation
///////////////////////////////////////////////////////////////////////////

interface CoverageReport {
  missing: string[];
  stale: string[];
}

export function validateCoverage(publicExports: readonly string[], map: Record<string, PageSpec>): CoverageReport {
  const mapped = new Set<string>();
  for (const page of Object.values(map)) {
    for (const group of Object.values(page.sections)) {
      for (const name of group) mapped.add(name);
    }
  }
  const exportSet = new Set(publicExports);

  const missing = [...exportSet].filter((name) => !mapped.has(name)).toSorted();
  const stale = [...mapped].filter((name) => !exportSet.has(name)).toSorted();
  return { missing, stale };
}

///////////////////////////////////////////////////////////////////////////
// Error reporting
///////////////////////////////////////////////////////////////////////////

function formatCoverageError(report: CoverageReport, mapSource: string): string {
  const lines: string[] = [];
  if (report.missing.length > 0) {
    lines.push(`Unmapped public SDK exports (${report.missing.length}):`);
    for (const name of report.missing) {
      lines.push(`  - ${name}    [missing: not in ASSEMBLY_MAP]`);
    }
  }
  if (report.stale.length > 0) {
    lines.push(`Stale assembly entries (${report.stale.length}):`);
    for (const name of report.stale) {
      lines.push(`  - ${name}    [stale: mapped but not exported or @internal]`);
    }
  }
  lines.push("");
  lines.push(`Edit ASSEMBLY_MAP in ${mapSource} to add missing entries or remove stale ones.`);
  lines.push(`To intentionally omit an export from docs, mark it with @internal in the source TSDoc.`);
  return lines.join("\n");
}

///////////////////////////////////////////////////////////////////////////
// TypeDoc JSON model — index + helpers
///////////////////////////////////////////////////////////////////////////

interface TypeDocComment {
  summary?: Array<{ kind: string; text: string }>;
  blockTags?: Array<{ tag: string; content: Array<{ kind: string; text: string }> }>;
}

interface TypeDocType {
  type: string;
  name?: string;
  element?: TypeDocType;
  elementType?: TypeDocType;
  typeArguments?: TypeDocType[];
  value?: string | number;
  types?: TypeDocType[];
  declaration?: TypeDocReflection;
  head?: string;
  tail?: [TypeDocType, string][];
  operator?: string;
  target?: TypeDocType;
}

interface TypeDocParam {
  name: string;
  type?: TypeDocType;
  flags?: { isOptional?: boolean; isRest?: boolean };
  comment?: TypeDocComment;
}

interface TypeDocSignature {
  name: string;
  parameters?: TypeDocParam[];
  type?: TypeDocType;
  comment?: TypeDocComment;
}

interface TypeDocReflection {
  id: number;
  name: string;
  kind: number;
  comment?: TypeDocComment;
  signatures?: TypeDocSignature[];
  children?: TypeDocReflection[];
  type?: TypeDocType;
  sources?: Array<{ fileName: string; line: number; url?: string }>;
  flags?: { isOptional?: boolean; isReadonly?: boolean };
}

interface TypeDocRoot {
  children?: TypeDocReflection[];
}

export function buildIndex(root: TypeDocRoot): Map<string, TypeDocReflection> {
  return new Map((root.children ?? []).map((child) => [child.name, child]));
}

function summaryText(comment: TypeDocComment | undefined): string {
  if (!comment?.summary) return "";
  return comment.summary
    .map((part) => part.text)
    .join("")
    .trim();
}

/** Escape bare `<` in prose so MDX doesn't parse it as a JSX tag. */
function escapeForMdx(text: string): string {
  return text.replace(/</g, "&lt;");
}

/**
 * Wrap a rendered type as inline code. A template-literal type carries backticks of its own, so the delimiter widens
 * past the longest run inside and pads to keep them literal.
 */
function inlineCode(text: string): string {
  const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map((run) => run[0].length));
  const fence = "`".repeat(longest + 1);
  const pad = longest > 0 ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** Escape a type for a table cell, where an unescaped pipe ends the cell. */
function escapeCellCode(text: string): string {
  return text.replace(/\|/g, "\\|");
}

/** Quote a string for YAML frontmatter — handles embedded quotes. */
function yamlString(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** Build a "Git Source" link from a reflection's first source entry. */
function sourceLink(ref: TypeDocReflection): string | null {
  const source = ref.sources?.[0];
  if (!source?.url) return null;
  return `[Git Source](${source.url})`;
}

function renderType(t: TypeDocType | undefined): string {
  if (!t) return "unknown";
  switch (t.type) {
    case "intrinsic":
      return t.name ?? "unknown";
    case "reference": {
      const name = t.name ?? "unknown";
      const args = t.typeArguments ?? [];
      return args.length > 0 ? `${name}<${args.map(renderType).join(", ")}>` : name;
    }
    case "literal":
      return JSON.stringify(t.value);
    case "array":
      return `${renderType(t.elementType)}[]`;
    case "union":
      return (t.types ?? []).map(renderType).join(" | ");
    case "intersection":
      return (t.types ?? []).map(renderType).join(" & ");
    case "reflection":
      return "object";
    case "typeOperator":
      return `${t.operator ?? ""} ${renderType(t.target)}`.trim();
    case "templateLiteral": {
      const spans = (t.tail ?? []).map(([inner, literal]) => `\${${renderType(inner)}}${literal}`).join("");
      return `\`${t.head ?? ""}${spans}\``;
    }
    default:
      return t.name ?? t.type;
  }
}

export function renderFunctionSignature(signature: TypeDocSignature): string {
  const params = (signature.parameters ?? [])
    .map((p) => {
      const optional = p.flags?.isOptional ? "?" : "";
      const rest = p.flags?.isRest ? "..." : "";
      return `${rest}${p.name}${optional}: ${renderType(p.type)}`;
    })
    .join(", ");
  return `function ${signature.name}(${params}): ${renderType(signature.type)};`;
}

///////////////////////////////////////////////////////////////////////////
// Page renderer
///////////////////////////////////////////////////////////////////////////

const KIND = {
  Class: 128,
  Function: 64,
  Interface: 256,
  TypeAlias: 2097152,
  Variable: 32,
  Method: 2048,
  Enumeration: 8,
  Property: 1024,
} as const;

function renderParamTable(params: TypeDocParam[]): string {
  const lines = ["**Parameters**", "", "| Name | Type | Description |", "| --- | --- | --- |"];
  for (const p of params) {
    const desc = escapeForMdx(summaryText(p.comment) || "-");
    lines.push(`| \`${p.name}\` | ${inlineCode(escapeCellCode(renderType(p.type)))} | ${desc} |`);
  }
  lines.push("");
  return lines.join("\n");
}

function renderReturns(signature: TypeDocSignature): string {
  const desc = signature.comment?.blockTags?.find((tag) => tag.tag === "@returns");
  const descText = desc ? escapeForMdx(desc.content.map((c) => c.text).join("")) : "";
  return ["**Returns**", "", `${inlineCode(renderType(signature.type))}${descText ? ` — ${descText}` : ""}`, ""].join(
    "\n",
  );
}

function renderFunction(ref: TypeDocReflection): string {
  const parts: string[] = [];
  parts.push(`### ${ref.name}`);
  parts.push("");
  const signature = ref.signatures?.[0];
  if (!signature) {
    parts.push(escapeForMdx(summaryText(ref.comment)));
    parts.push("");
    return parts.join("\n");
  }
  parts.push(escapeForMdx(summaryText(signature.comment) || summaryText(ref.comment)));
  parts.push("");
  const src = sourceLink(ref);
  if (src) {
    parts.push(src);
    parts.push("");
  }
  parts.push("```ts");
  parts.push(renderFunctionSignature(signature));
  parts.push("```");
  parts.push("");
  if (signature.parameters && signature.parameters.length > 0) {
    parts.push(renderParamTable(signature.parameters));
  }
  if (signature.type) {
    parts.push(renderReturns(signature));
  }
  return parts.join("\n");
}

function renderClass(ref: TypeDocReflection): string {
  const parts: string[] = [];
  parts.push(`## ${ref.name}`);
  parts.push("");
  parts.push(escapeForMdx(summaryText(ref.comment)));
  parts.push("");
  const src = sourceLink(ref);
  if (src) {
    parts.push(src);
    parts.push("");
  }
  const methods = (ref.children ?? []).filter((c) => c.kind === KIND.Method);
  if (methods.length === 0) return parts.join("\n");
  parts.push("### Methods");
  parts.push("");
  for (const method of methods) {
    parts.push(renderFunction(method));
  }
  return parts.join("\n");
}

function renderTypeHeading(ref: TypeDocReflection): string {
  const parts: string[] = [];
  parts.push(`### ${ref.name}`);
  parts.push("");
  parts.push(escapeForMdx(summaryText(ref.comment)));
  parts.push("");
  const src = sourceLink(ref);
  if (src) {
    parts.push(src);
    parts.push("");
  }
  return parts.join("\n");
}

function isNamespaceVariable(ref: TypeDocReflection): boolean {
  if (ref.kind !== KIND.Variable) return false;
  const decl = ref.type?.declaration;
  if (!decl || !decl.children) return false;
  return decl.children.some((c) => c.type?.type === "reflection" && (c.type.declaration?.signatures?.length ?? 0) > 0);
}

function renderNamespaceVariable(ref: TypeDocReflection): string {
  const parts: string[] = [];
  parts.push(`## ${ref.name}`);
  parts.push("");
  parts.push(escapeForMdx(summaryText(ref.comment)));
  parts.push("");
  const src = sourceLink(ref);
  if (src) {
    parts.push(src);
    parts.push("");
  }

  const props = ref.type?.declaration?.children ?? [];
  const methods = props.filter(
    (p) => p.type?.type === "reflection" && (p.type.declaration?.signatures?.length ?? 0) > 0,
  );
  if (methods.length === 0) return parts.join("\n");

  parts.push("### Methods");
  parts.push("");
  for (const property of methods) {
    const sigs = property.type!.declaration!.signatures!;
    // Rename anonymous signatures (e.g. "__type") to the owning property name so both the heading and the
    // `function X(...)` line agree.
    const namedSigs = sigs.map((signature) => ({ ...signature, name: property.name }));
    const pseudoFunc: TypeDocReflection = {
      id: property.id,
      name: property.name,
      kind: KIND.Function,
      comment: property.comment ?? sigs[0]?.comment,
      signatures: namedSigs,
    };
    parts.push(renderFunction(pseudoFunc));
  }
  return parts.join("\n");
}

function renderSymbol(ref: TypeDocReflection, autoTypeTablePath: string | undefined): string {
  if (ref.kind === KIND.Class) return renderClass(ref);
  if (ref.kind === KIND.Function) return renderFunction(ref);
  if (isNamespaceVariable(ref)) return renderNamespaceVariable(ref);
  const heading = renderTypeHeading(ref);
  if (autoTypeTablePath && (ref.kind === KIND.TypeAlias || ref.kind === KIND.Interface)) {
    return `${heading}<auto-type-table path="${autoTypeTablePath}" name="${ref.name}" />\n`;
  }
  return heading;
}

export function renderPage(slug: string, spec: PageSpec, index: Map<string, TypeDocReflection>): string {
  const lookup = (name: string): TypeDocReflection => {
    const ref = index.get(name);
    if (!ref) {
      throw new Error(
        `Export "${name}" is in ASSEMBLY_MAP for page "${slug}" but not in TypeDoc JSON. Ensure it is exported from src/index.ts and not marked @internal.`,
      );
    }
    return ref;
  };

  const autoTypeTablePath =
    spec.autoTypeTable && spec.autoTypeTableSource ? join(SDK_SRC_REL, spec.autoTypeTableSource) : undefined;

  const parts = ["---", `title: ${yamlString(spec.title)}`, `description: ${yamlString(spec.description)}`, "---", ""];

  for (const name of spec.sections.primary) {
    parts.push(renderSymbol(lookup(name), autoTypeTablePath));
  }

  if (spec.sections.helpers.length > 0) {
    parts.push("## Functions", "");
    for (const name of spec.sections.helpers) {
      parts.push(renderSymbol(lookup(name), autoTypeTablePath));
    }
  }

  if (spec.sections.types.length > 0) {
    parts.push("## Types", "");
    for (const name of spec.sections.types) {
      parts.push(renderSymbol(lookup(name), autoTypeTablePath));
    }
  }

  return parts.join("\n");
}

///////////////////////////////////////////////////////////////////////////
// Main
///////////////////////////////////////////////////////////////////////////

async function main(): Promise<void> {
  if (!existsSync(TYPEDOC_JSON)) {
    throw new Error(`TypeDoc JSON not found at ${TYPEDOC_JSON}. Run: bun run --cwd ../sdk typedoc`);
  }
  const apiRoot = JSON.parse(readFileSync(TYPEDOC_JSON, "utf8")) as TypeDocRoot;
  const index = buildIndex(apiRoot);

  const publicExports = [...index.keys()].toSorted();
  const report = validateCoverage(publicExports, ASSEMBLY_MAP);
  if (report.missing.length > 0 || report.stale.length > 0) {
    console.error(formatCoverageError(report, "tools/sync-sdk-reference.ts"));
    process.exit(1);
  }

  await rm(OUTPUT_ROOT, { recursive: true, force: true });
  await mkdir(OUTPUT_ROOT, { recursive: true });

  for (const [slug, spec] of Object.entries(ASSEMBLY_MAP)) {
    const mdx = renderPage(slug, spec, index);
    const outPath = join(OUTPUT_ROOT, `${slug}.mdx`);
    await writeFile(outPath, mdx);
    console.log(`  wrote ${relative(process.cwd(), outPath)}`);
  }

  // Generate meta.json from ASSEMBLY_MAP to prevent drift when pages are added or removed.
  const meta = {
    title: "API",
    pages: Object.keys(ASSEMBLY_MAP),
  };
  await writeFile(join(OUTPUT_ROOT, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
}

if (import.meta.main) {
  await main();
}

// #34 (atelier#669 V1, operator decision D6) — cardinality-aware relationship
// helpers for ActionFormRenderer. Pure functions over the two param shapes the
// renderer meets:
//   form-surface.v1 field summary — `type: "relationship"` with a top-level
//     `relationship: {relCode, targetTypeCode, cardinality}`;
//   derived-action param — `type: "object_reference"` with `object_type`,
//     `multiple: true` for many_to_many, and the same relationship meta under
//     `ui_schema.relationship` (see atelier derived_crud._member_to_param).

export type RelationshipMeta = {
  relCode?: string;
  targetTypeCode: string;
  /** Human display name for the target type (e.g. "Pessoa Vulneravel" instead
   *  of "vulnerable_person"). Consumers pass it from the ontology schema; the
   *  renderer prefers it for the picker placeholder. Falls back to
   *  `targetTypeCode` when absent (backward-compatible). */
  targetDisplayName?: string;
  cardinality?: string;
  /** Whether inline creation is allowed for this relationship target.
   *  Absent or true → allowed when the host provides `createEntity`;
   *  explicit false → suppressed (e.g. caller lacks create permission). */
  canCreateInline?: boolean;
};

type Entity = Record<string, unknown>;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** The relationship meta, from the field summary's `relationship` or the
 *  derived-action param's `ui_schema.relationship`. Null for non-rel params. */
export function relationshipMeta(parameter: Entity): RelationshipMeta | null {
  const carrier =
    asRecord(parameter.relationship) ??
    asRecord(asRecord(parameter.ui_schema)?.relationship);
  if (!carrier) return null;
  const targetTypeCode = String(
    carrier.targetTypeCode ?? carrier.target_type_code ?? "",
  );
  if (!targetTypeCode) return null;
  const relCode = carrier.relCode ?? carrier.rel_code;
  const cardinality = carrier.cardinality;
  const targetDisplayName =
    carrier.targetDisplayName ?? carrier.target_display_name;
  const canCreateInline =
    carrier.canCreateInline ?? carrier.can_create_inline;
  return {
    relCode: relCode ? String(relCode) : undefined,
    targetTypeCode,
    ...(targetDisplayName
      ? { targetDisplayName: String(targetDisplayName) }
      : {}),
    cardinality: cardinality ? String(cardinality) : undefined,
    ...(typeof canCreateInline === "boolean" ? { canCreateInline } : {}),
  };
}

/** True for both rel lanes: the form-surface `relationship` summary and the
 *  action-lane `object_reference` param. */
export function isRelationshipParam(parameter: Entity): boolean {
  const type = String(parameter.type ?? "");
  return (
    type === "relationship" ||
    type === "object_reference" ||
    relationshipMeta(parameter) !== null
  );
}

/** Multi-value (chips) when the param says `multiple: true` (derived-action
 *  lane) or the relationship meta says many_to_many (form-surface lane). */
export function isMultiRelationship(parameter: Entity): boolean {
  if (parameter.multiple === true) return true;
  return relationshipMeta(parameter)?.cardinality === "many_to_many";
}

/** A picker whose target type a SIBLING parameter chooses
 *  (`object_type_by_param: { param, types }`), or null. */
export function objectTypeByParam(
  parameter: Entity,
): { param: string; types: Record<string, string> } | null {
  const raw = parameter.object_type_by_param;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { param, types } = raw as { param?: unknown; types?: unknown };
  if (typeof param !== "string" || !param) return null;
  if (!types || typeof types !== "object" || Array.isArray(types)) return null;
  return { param, types: types as Record<string, string> };
}

/** The entity type code the picker searches/hydrates against. A declared
 *  target wins (relationship meta, then `object_type`); else the type the
 *  sibling's CURRENT value names in `object_type_by_param`. `""`: no target
 *  yet (no sibling value, or one in no entry), so there is nothing to search. */
export function relationshipTypeCode(
  parameter: Entity,
  values?: Record<string, unknown>,
): string {
  const declared =
    relationshipMeta(parameter)?.targetTypeCode ??
    String(parameter.object_type ?? "");
  if (declared) return declared;
  const byParam = objectTypeByParam(parameter);
  if (!byParam) return "";
  const chosen = values?.[byParam.param];
  if (chosen === undefined || chosen === null || chosen === "") return "";
  const code = byParam.types[String(chosen)];
  return typeof code === "string" ? code : "";
}

/** Human display name for the relationship target, for use in the picker
 *  placeholder. Prefers `targetDisplayName` from the relationship metadata
 *  (populated by the consumer from the ontology schema); falls back to the
 *  raw type code so existing consumers without the display name are unchanged. */
export function relationshipDisplayName(parameter: Entity): string {
  const meta = relationshipMeta(parameter);
  return (
    meta?.targetDisplayName ??
    meta?.targetTypeCode ??
    String(parameter.object_type ?? "")
  );
}

/** Whether inline creation may be offered for this relationship picker.
 *  Explicit `canCreateInline: false` suppresses it; otherwise allowed when
 *  the consuming host supplies a `createEntity` handler. */
export function relationshipCanCreate(parameter: Entity): boolean {
  return relationshipMeta(parameter)?.canCreateInline !== false;
}

/** Normalize a rel value-bag entry onto the ID-list wire shape. */
export function normalizeRelIds(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry ?? "")).filter(Boolean);
  }
  if (typeof value === "string" && value) return [value];
  return [];
}

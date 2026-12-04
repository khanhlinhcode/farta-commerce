import { registerDecorator } from "class-validator";

export const CATALOG_NORMALIZED_COLORS = [
  "black",
  "white",
  "cream",
  "beige",
  "gray",
  "navy",
  "blue",
  "green",
  "brown",
  "red",
  "pink",
  "yellow",
  "orange",
  "purple",
] as const;

export type CatalogNormalizedColor = (typeof CATALOG_NORMALIZED_COLORS)[number];

export const CATALOG_OCCASIONS = [
  "casual",
  "work",
  "formal",
  "party",
  "travel",
  "active",
] as const;
export type CatalogOccasion = (typeof CATALOG_OCCASIONS)[number];

export const CATALOG_MATERIALS = [
  "cotton",
  "linen",
  "silk",
  "wool",
  "polyester",
  "denim",
  "leather",
  "viscose",
  "modal",
] as const;
export type CatalogMaterial = (typeof CATALOG_MATERIALS)[number];

export const CATALOG_CUT_STYLES = [
  "regular",
  "relaxed",
  "slim",
  "oversized",
  "straight",
  "a-line",
  "bodycon",
] as const;
export type CatalogCutStyle = (typeof CATALOG_CUT_STYLES)[number];

const COLOR_ALIASES: Readonly<Record<string, CatalogNormalizedColor>> = {
  black: "black",
  "đen": "black",
  white: "white",
  "trắng": "white",
  cream: "cream",
  kem: "cream",
  beige: "beige",
  "be": "beige",
  gray: "gray",
  grey: "gray",
  "xám": "gray",
  navy: "navy",
  "xanh navy": "navy",
  "xanh dương": "blue",
  blue: "blue",
  "xanh": "blue",
  green: "green",
  "xanh lá": "green",
  brown: "brown",
  "nâu": "brown",
  red: "red",
  "đỏ": "red",
  pink: "pink",
  "hồng": "pink",
  yellow: "yellow",
  "vàng": "yellow",
  orange: "orange",
  "cam": "orange",
  purple: "purple",
  "tím": "purple",
};

export function normalizeCatalogColor(value: string): CatalogNormalizedColor | null {
  const normalized = value.normalize("NFKC").toLocaleLowerCase("vi").trim().replace(/\s+/g, " ");
  return COLOR_ALIASES[normalized] ?? null;
}

export function IsCatalogEnum(values: readonly string[]): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: "isCatalogEnum",
      target: target.constructor,
      propertyName: propertyKey.toString(),
      constraints: [values],
      validator: {
        validate(value: unknown) {
          return value === undefined || value === null || values.includes(String(value));
        },
        defaultMessage() {
          return `Value must be one of: ${values.join(", ")}.`;
        },
      },
    });
  };
}

export function IsNormalizedCatalogColor(): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: "isNormalizedCatalogColor",
      target: target.constructor,
      propertyName: propertyKey.toString(),
      validator: {
        validate(value: unknown) {
          return value === undefined || value === null || CATALOG_NORMALIZED_COLORS.includes(value as CatalogNormalizedColor);
        },
        defaultMessage() {
          return `Normalized color must be one of: ${CATALOG_NORMALIZED_COLORS.join(", ")}.`;
        },
      },
    });
  };
}

export function isOutfitComposable(attributes: {
  occasion?: CatalogOccasion | null;
  material?: CatalogMaterial | null;
  cutStyle?: CatalogCutStyle | null;
}): boolean {
  return Boolean(attributes.occasion && attributes.material && attributes.cutStyle);
}

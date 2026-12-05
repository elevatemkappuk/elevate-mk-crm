export type CatalogueKind = 'facilities' | 'categories' | 'layouts' | 'activity';

export interface FacilityCategory {
  public_id: string;
  name: string;
  description: string;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface FacilityDefinition {
  id: number;
  name: string;
  slug: string;
  category: string | null;
  category_public_id: string | null;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type LayoutIconIdentifier = 'theatre' | 'classroom' | 'banquet' | 'cabaret' | 'boardroom' | 'u_shape' | 'hollow_square' | 'standing_reception' | 'exhibition' | string;

export interface LayoutType {
  public_id: string;
  name: string;
  slug: string;
  description: string;
  icon_identifier: LayoutIconIdentifier | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface CatalogueActivity {
  id: number | string;
  action: string;
  occurred_at: string;
  actor_id: number | null;
  provenance_source: string | null;
  changes: Record<string, { changed?: boolean }>;
  metadata: Record<string, unknown>;
}

export interface CatalogueImpact {
  catalogue_type: string;
  id: string | number;
  updated_at: string;
  impact: Record<string, unknown>;
}

export interface CatalogueMutationMeta {
  reason?: string;
  confirm?: boolean;
  expected_updated_at?: string | null;
  impact_token?: string;
}

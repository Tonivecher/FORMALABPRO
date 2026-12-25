export interface CatalogItem {
  id: string;
  label: string;
  short?: string;
}

export interface RalColor {
  code: string;
  name: string;
  hex: string;
}

export interface ConstructiveFlag {
  id: string;
  label: string;
  matMult: number;
  workMult: number;
}

export interface GallerySlide {
  src: string;
  alt: string;
  caption?: string;
}

export interface GalleryItem {
  id: string;
  category: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  span: string;
  images?: GallerySlide[];
  task?: string;
  materials?: string;
  scope?: string;
  result?: string;
  _hidden?: boolean;
  _position?: number;
}

export interface PricePreset {
  code: string;
  groupName: string;
  label: string;
  unit: string;
  materialRate: number;
  workshopRate: number;
  montageRate: number;
  note?: string;
}

export interface IntegrationStatus {
  workerConfigured?: boolean;
  workerUrl?: string;
  githubConfigured: boolean;
  githubRepo: string;
  aiConfigured: boolean;
  aiProvider: string;
  aiModel: string;
  aiBase?: string;
}

export interface BootstrapResponse {
  authorized: boolean;
  user: {
    id: number;
    username: string | null;
    firstName: string;
    lastName: string;
    role: string;
  };
  permissions?: {
    gallery: boolean;
    kp: boolean;
    owner: boolean;
  };
  counts?: {
    gallery: number;
    pendingOps: number;
    drafts: number;
    kp: number;
  };
  studio: {
    name: string;
    address: string;
    phone: string;
    email: string;
    siteUrl: string;
  };
  catalogs?: {
    categories: CatalogItem[];
    segments: CatalogItem[];
    spans: CatalogItem[];
    constructiveFlags: ConstructiveFlag[];
    materialSuggestions: string[];
    ralCatalog: RalColor[];
  };
  integrations?: IntegrationStatus;
}

export interface KpItemDraft {
  name: string;
  zone: string;
  dimensions: string;
  unit: string;
  qty: number;
  materials: string;
  flags: string[];
  ral_code?: string;
  materialUnit: number;
  hardwareUnit?: number;
  workshopUnit: number;
  montageUnit: number;
  complexity?: number;
  note?: string;
}

export interface KpDraft {
  schema_version: string;
  kp_number: string;
  date: string;
  valid_days: number;
  segment: string;
  tax_mode: 'usn' | 'vat22' | 'vat20' | 'both';
  vat_rate: number;
  client: {
    name: string;
    contact_person?: string;
    object_name: string;
    address: string;
    city: string;
  };
  items: KpItemDraft[];
  engineering_kd: {
    mode: 'included' | 'separate_percent' | 'separate_fixed';
    percent: number;
    fixed_amount: number;
  };
  logistics: {
    delivery_mode: string;
    delivery_amount: number;
    montage_percent: number;
    night_window: boolean;
    region_crating: boolean;
    region_amount: number;
  };
  discount_percent: number;
  color_swatches: { code: string; name?: string; hex?: string; finish?: string; zone?: string }[];
  audit_notes: string[];
  included: string[];
  excluded: string[];
  terms: {
    production_term: string;
    payment_schedule: string;
    warranty: string;
    workshop_note: string;
  };
}

export interface KpComputed {
  kp_number: string;
  vat_rate: number;
  totals: {
    materials: number;
    hardware: number;
    workshop: number;
    furniture_base: number;
    kd: number;
    montage: number;
    delivery: number;
    discount_amount: number;
    with_vat: number;
    without_vat: number;
    vat_amount: number;
    primary_total: number;
    alt_total: number;
  };
  zones_summary: { zone: string; amount: number; share_pct: number }[];
  cost_structure: { label: string; amount: number; share_pct: number }[];
  color_swatches: { code: string; name: string; hex: string; finish: string; zone: string }[];
}

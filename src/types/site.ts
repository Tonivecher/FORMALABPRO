export interface NavItem {
  id: string;
  label: string;
}

export interface HeroMetric {
  value: string;
  label: string;
}

export interface MaterialFeature {
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  alt: string;
}

export interface MaterialNode {
  title: string;
  spec: string;
  description: string;
}

export interface TrustPoint {
  title: string;
  tag: string;
  description: string;
}

export interface CadHotspot {
  id: number;
  code: string;
  title: string;
  shortLabel: string;
  tolerance: string;
  description: string;
  xPercent: number;
  yPercent: number;
  showJointCrossSection?: boolean;
  jointCaption?: string;
}

export interface CadMedia {
  mainImage: string;
  mainAlt: string;
  jointImage: string;
  jointAlt: string;
}

export type GallerySpan = "feature" | "portrait" | "landscape" | "square";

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
  span: GallerySpan;
  images?: GallerySlide[];
  task?: string;
  materials?: string;
  scope?: string;
  result?: string;
}

export interface AudienceSegment {
  id: string;
  title: string;
  actionLabel: string;
  projectType: "private" | "horeca" | "retail" | "other";
  description: string;
  image: string;
  alt: string;
  points: string[];
}

export interface CapabilityItem {
  id: string;
  title: string;
  description: string;
  materials: string;
  tasks: string[];
  landingSlug: string;
}

export interface ProcessStep {
  number: string;
  title: string;
  subtitle: string;
  description: string;
}

export interface ProcessPhase {
  id: string;
  milestone: string;
  range: string;
  title: string;
  steps: ProcessStep[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface StudioContacts {
  siteUrl: string;
  email: string;
  phone: string;
  phoneRaw: string;
  director: string;
  directorShort: string;
  directorFirstName: string;
  directorFirstNameDative: string;
  directorTranslit: string;
  city: string;
  streetShort: string;
  location: string;
  address: string;
  coordinatesDms: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  emailHref: string | null;
  phoneHref: string | null;
  smsHref: string;
  whatsappHref: string;
  telegramHref: string;
  yandexMapsHref: string;
  twoGisHref: string;
}

export interface ContactFormValues {
  name: string;
  contact: string;
  projectType: string;
  scope: string;
  location: string;
  timeframe: string;
  hasDrawings: boolean;
  message: string;
}

export type Role = "OWNER" | "ADMIN" | "CUSTOMER";
export type AccountStatus = "ACTIVE" | "DISABLED";

export interface ContentItem {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  order: number;
  imageUrl?: string;
  imagePath?: string;
  price?: number;
  currency?: string;
  featured?: boolean;
  category?: string;
  demoUrl?: string;
  thumbnailUrl?: string;
  sample?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Enquiry {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  service: string;
  description: string;
  status: "New" | "Contacted" | "In Progress" | "Completed" | "Rejected";
  createdAt?: { seconds: number };
  userId?: string;
}

export interface SiteSettings {
  businessName: string;
  description: string;
  email: string;
  whatsapp: string;
  logoUrl: string;
  instagram: string;
  facebook: string;
  youtube: string;
  footer: string;
}

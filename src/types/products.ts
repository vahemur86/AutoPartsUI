export interface Product {
  id: number;
  code: string;
  name?: string;
  sku: string;
  brandId: number;
  brandName?: string;
  categoryId: number;
  categoryName?: string;
  unitTypeId: number;
  unitTypeName?: string;
  boxSizeId: number;
  boxSizeName?: string;
  vehicleDependent: boolean;
  weightKg?: number | null;
  volume?: number | null;
  markupPercentage?: number | null;
  imageUrl?: string | null;
  brand?: { id: number; code: string };
  category?: { id: number; code: string };
  unitType?: { id: number; code: string };
  boxSize?: { id: number; code: string };
}

export interface ProductSearchResult {
  id: number;
  name: string;
  code: string;
  sku: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryPath: string | null;
  categoryBreadcrumbs: Array<{ id: number; name: string }>;
  imageUrl: string | null;
}

export interface ProductSearchPage {
  totalItems: number;
  page: number;
  pageSize: number;
  totalPages: number;
  results: ProductSearchResult[];
}

export interface ProductSearchParams {
  search: string;
  page: number;
  pageSize: number;
  languageCode: string;
  categoryId?: number;
}

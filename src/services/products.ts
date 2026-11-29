import api from "@/services";

// utils
import { getApiErrorMessage, getHeaders } from "@/utils";
import type {
  ProductSearchPage,
  ProductSearchParams,
} from "@/types/products";

export const searchProducts = async (
  params: ProductSearchParams,
): Promise<ProductSearchPage> => {
  try {
    const response = await api.get<ProductSearchPage>("/Products/search", {
      params,
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to search products."));
  }
};

export const createProduct = async (
  code: string,
  sku: string,
  brandId: number,
  categoryId: number,
  unitTypeId: number,
  boxSizeId: number,
  vehicleDependent: boolean,
) => {
  try {
    const response = await api.post(`/Products`, {
      code,
      sku,
      brandId,
      categoryId,
      unitTypeId,
      boxSizeId,
      vehicleDependent,
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to create product."));
  }
};

export const getProducts = async (cashRegisterId?: number) => {
  try {
    const response = await api.get(`/Products`, {
      headers: getHeaders(cashRegisterId),
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to get products."));
  }
};

export const deleteProduct = async (id: number) => {
  try {
    const response = await api.delete(`/Products/${id}`);
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to delete products."));
  }
};

export const updateProduct = async (
  id: number,
  code: string,
  sku: string,
  brandId: number,
  categoryId: number,
  unitTypeId: number,
  boxSizeId: number,
  vehicleDependent: boolean,
) => {
  try {
    const response = await api.put(`/Products`, {
      id,
      code,
      sku,
      brandId,
      categoryId,
      unitTypeId,
      boxSizeId,
      vehicleDependent,
    });
    return response.data;
  } catch (error: unknown) {
    throw new Error(getApiErrorMessage(error, "Failed to update products."));
  }
};

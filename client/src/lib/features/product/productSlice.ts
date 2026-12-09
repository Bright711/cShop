import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { api } from "@/services/api";
import { normalizeProduct, type ApiProduct, type Paginated } from "@/types/ecommerce";

type ProductState = {
  list: ApiProduct[];
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
};

const initialState: ProductState = {
  list: [],
  status: "idle",
  error: null,
};

type ProductQuery = {
  search?: string;
  category?: string;
  featured?: boolean;
};

export const fetchProducts = createAsyncThunk(
  "product/fetchProducts",
  async (query: ProductQuery = {}) => {
    const params = new URLSearchParams();
    if (query.search?.trim()) params.set("search", query.search.trim());
    if (query.category) params.set("category", query.category);
    if (query.featured) params.set("featured", "true");
    const suffix = params.size ? `?${params}` : "";
    const result = await api.get<Paginated<ApiProduct> | ApiProduct[]>(`/products/${suffix}`);
    return (Array.isArray(result) ? result : result.results).map(normalizeProduct);
  },
);

export const fetchProduct = createAsyncThunk(
  "product/fetchOne",
  async (id: string) => normalizeProduct(await api.get<ApiProduct>(`/products/${id}/`)),
);

const productSlice = createSlice({
  name: "product",
  initialState,
  reducers: {
    clearProduct: (state) => {
      state.list = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.list = action.payload;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "Unable to load products.";
      })
      .addCase(fetchProduct.fulfilled, (state, action) => {
        const index = state.list.findIndex((product) => product.id === action.payload.id);
        if (index === -1) state.list.push(action.payload);
        else state.list[index] = action.payload;
      });
  },
});

export const { clearProduct } = productSlice.actions;
export default productSlice.reducer;

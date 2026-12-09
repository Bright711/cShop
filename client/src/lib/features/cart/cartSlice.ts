import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { api } from "@/services/api";
import { normalizeCart, type ApiCart, type ApiCartItem } from "@/types/ecommerce";

type CartState = {
  total: number;
  cartItems: Record<string, number>;
  lineIds: Record<string, string>;
  items: ApiCartItem[];
  subtotal: string;
  shippingEstimate: string;
  totalEstimate: string;
  status: "idle" | "loading" | "succeeded" | "failed";
};

const initialState: CartState = {
  total: 0,
  cartItems: {},
  lineIds: {},
  items: [],
  subtotal: "0.00",
  shippingEstimate: "0.00",
  totalEstimate: "0.00",
  status: "idle",
};

function applyCart(state: CartState, cart: ApiCart) {
  cart = normalizeCart(cart);
  state.items = cart.items;
  state.total = cart.total_quantity;
  state.subtotal = cart.subtotal;
  state.shippingEstimate = cart.shipping_estimate;
  state.totalEstimate = cart.total_estimate;
  state.cartItems = {};
  state.lineIds = {};
  for (const item of cart.items) {
    state.cartItems[item.product.id] = item.quantity;
    state.lineIds[item.product.id] = item.id;
  }
}

export const fetchCart = createAsyncThunk("cart/fetch", () => api.get<ApiCart>("/cart/"));
export const addCartItem = createAsyncThunk(
  "cart/addItem",
  ({ product_id, quantity }: { product_id: string; quantity: number }) =>
    api.post<ApiCart>("/cart/items/", { product_id, quantity }),
);
export const updateCartItem = createAsyncThunk(
  "cart/updateItem",
  ({ itemId, quantity }: { itemId: string; quantity: number }) =>
    api.patch<ApiCart>(`/cart/items/${itemId}/`, { quantity }),
);
export const removeCartItem = createAsyncThunk(
  "cart/removeItem",
  async (itemId: string) => {
    await api.delete<void>(`/cart/items/${itemId}/`);
    return api.get<ApiCart>("/cart/");
  },
);
export const clearServerCart = createAsyncThunk("cart/clear", async () => {
  await api.delete<void>("/cart/");
  return api.get<ApiCart>("/cart/");
});

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    receiveCart: (state, action: { payload: ApiCart }) => applyCart(state, action.payload),
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.status = "succeeded";
        applyCart(state, action.payload);
      })
      .addCase(fetchCart.rejected, (state) => {
        state.status = "failed";
      })
      .addCase(addCartItem.fulfilled, (state, action) => applyCart(state, action.payload))
      .addCase(updateCartItem.fulfilled, (state, action) => applyCart(state, action.payload))
      .addCase(removeCartItem.fulfilled, (state, action) => applyCart(state, action.payload))
      .addCase(clearServerCart.fulfilled, (state, action) => applyCart(state, action.payload));
  },
});

export const { receiveCart } = cartSlice.actions;
export default cartSlice.reducer;

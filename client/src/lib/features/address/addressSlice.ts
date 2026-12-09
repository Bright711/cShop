import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { api } from "@/services/api";
import type { ApiAddress } from "@/types/ecommerce";

type AddressState = { list: ApiAddress[]; status: "idle" | "loading" | "succeeded" | "failed" };

export const fetchAddresses = createAsyncThunk("address/fetch", () =>
  api.get<ApiAddress[]>("/addresses/"),
);
export const createAddress = createAsyncThunk(
  "address/create",
  (payload: Omit<ApiAddress, "id" | "userId" | "createdAt" | "is_default"> & { is_default?: boolean }) =>
    api.post<ApiAddress>("/addresses/", payload),
);

const addressSlice = createSlice({
  name: "address",
  initialState: { list: [], status: "idle" } as AddressState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAddresses.pending, (state) => {
        state.status = "loading";
      })
      .addCase(fetchAddresses.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.list = action.payload;
      })
      .addCase(fetchAddresses.rejected, (state) => {
        state.status = "failed";
      })
      .addCase(createAddress.fulfilled, (state, action) => {
        state.list.unshift(action.payload);
      });
  },
});

export default addressSlice.reducer;

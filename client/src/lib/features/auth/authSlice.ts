import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ApiUser } from "@/types/ecommerce";

type AuthState = { user: ApiUser | null; initialized: boolean };

const authSlice = createSlice({
  name: "auth",
  initialState: { user: null, initialized: false } as AuthState,
  reducers: {
    setUser: (state, action: PayloadAction<ApiUser | null>) => {
      state.user = action.payload;
    },
    setAuthInitialized: (state) => {
      state.initialized = true;
    },
  },
});

export const { setUser, setAuthInitialized } = authSlice.actions;
export default authSlice.reducer;

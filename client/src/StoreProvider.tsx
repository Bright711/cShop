import { useEffect, useRef, type ReactNode } from 'react'
import { Provider } from 'react-redux'
import { makeStore } from './lib/store'
import { useAppDispatch } from './lib/hooks'
import { fetchProducts } from './lib/features/product/productSlice'
import { fetchCart } from './lib/features/cart/cartSlice'
import { fetchAddresses } from './lib/features/address/addressSlice'
import { setAuthInitialized, setUser } from './lib/features/auth/authSlice'
import { getProfile } from './services/authService'
import { refreshAccessToken } from './services/api'
import toast from 'react-hot-toast'

let bootstrapStarted = false

function AppDataBootstrap(): null {
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (bootstrapStarted) return
    bootstrapStarted = true
    dispatch(fetchProducts({}))

    void (async () => {
      try {
        const token = await refreshAccessToken()
        if (!token) return
        const user = await getProfile()
        dispatch(setUser(user))
        await Promise.all([
          dispatch(fetchCart()).unwrap(),
          dispatch(fetchAddresses()).unwrap(),
        ])
      } catch {
        dispatch(setUser(null))
        toast.error("Your session could not be restored. Please sign in again.")
      } finally {
        dispatch(setAuthInitialized())
      }
    })()
  }, [dispatch])
  return null
}

export default function StoreProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<ReturnType<typeof makeStore> | undefined>(undefined)
  if (!storeRef.current) {
    // Create the store instance the first time this renders
    storeRef.current = makeStore()
  }

  return (
    <Provider store={storeRef.current}>
      <AppDataBootstrap />
      {children}
    </Provider>
  )
}
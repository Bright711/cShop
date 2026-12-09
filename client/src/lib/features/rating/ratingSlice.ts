import { createSlice } from '@reduxjs/toolkit'


const ratingSlice = createSlice({
    name: 'rating',
    initialState: {
        ratings: [] as Array<{
            orderId: string;
            productId: string;
            rating: number;
            review: string;
        }>,
    },
    reducers: {
        addRating: (state, action) => {
            state.ratings.push(action.payload)
        },
    }
})

export const { addRating } = ratingSlice.actions

export default ratingSlice.reducer
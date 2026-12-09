

import { Star } from 'lucide-react';
import { useState, type Dispatch, type SetStateAction } from 'react'
import { XIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from "@/services/api";
import { useAppDispatch } from "@/lib/hooks";
import { addRating } from "@/lib/features/rating/ratingSlice";

type RatingModalData = { orderId: string; productId: string; orderNumber: string };

const RatingModal = ({ ratingModal, setRatingModal }: {
    ratingModal: RatingModalData;
    setRatingModal: Dispatch<SetStateAction<RatingModalData | null>>;
}) => {

    const [rating, setRating] = useState(0);
    const [review, setReview] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const dispatch = useAppDispatch();

    const handleSubmit = async () => {
        if (rating < 1 || rating > 5) {
            return toast('Please select a rating');
        }
        if (review.length < 5) {
            return toast('write a short review');
        }

        setSubmitting(true)
        try {
            await api.post(`/products/${ratingModal.productId}/reviews/`, {
                rating,
                comment: review.trim(),
                order_id: ratingModal.orderId,
            })
            dispatch(addRating({
                orderId: ratingModal.orderId,
                productId: ratingModal.productId,
                rating,
                review: review.trim(),
            }))
            toast.success("Review submitted for moderation.")
            setRatingModal(null)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not submit your review.")
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className='fixed inset-0 z-120 flex items-center justify-center bg-black/10'>
            <div className='bg-white p-8 rounded-lg shadow-lg w-96 relative'>
                <button onClick={() => setRatingModal(null)} className='absolute top-3 right-3 text-gray-500 hover:text-gray-700'>
                    <XIcon size={20} />
                </button>
                <h2 className='text-xl font-medium text-slate-600 mb-4'>Rate Product</h2>
                <div className='mb-4 flex items-center justify-center' role="group" aria-label="Choose a rating">
                    {Array.from({ length: 5 }, (_, i) => (
                        <button
                            key={i}
                            type="button"
                            aria-label={`${i + 1} star${i === 0 ? "" : "s"}`}
                            aria-pressed={rating === i + 1}
                            className={`rounded p-1 ${rating > i ? "text-green-700" : "text-gray-400"}`}
                            onClick={() => setRating(i + 1)}
                        >
                            <Star aria-hidden="true" className={`size-7 ${rating > i ? "fill-current" : ""}`} />
                        </button>
                    ))}
                </div>
                <label className="sr-only" htmlFor="review-text">Review</label>
                <textarea
                    id="review-text"
                    className='w-full p-2 border border-gray-300 rounded-md mb-4 focus:outline-none focus:ring-2 focus:ring-green-400'
                    placeholder='Write a review (at least 5 characters)'
                    minLength={5}
                    required
                    rows={4}
                    value={review}
                    onChange={(e) => setReview(e.target.value)}
                ></textarea>
                <button type="button" disabled={submitting} onClick={() => void handleSubmit()} className='w-full rounded-md bg-emerald-700 py-2 text-white transition hover:bg-emerald-800 disabled:opacity-50'>
                    {submitting ? "Submitting…" : "Submit Rating"}
                </button>
            </div>
        </div>
    )
}

export default RatingModal

import { StarIcon } from 'lucide-react'
import Image from '@/components/Image'
import Link from '@/components/Link'
import React from 'react'
import type { ApiProduct } from "@/types/ecommerce";

const ProductCard = ({ product }: { product: ApiProduct }) => {

    const currency = import.meta.env.VITE_CURRENCY_SYMBOL || "KSh"

    // calculate the average rating of the product
    const rating = product.rating.length
        ? Math.round(product.rating.reduce((acc, curr) => acc + curr.rating, 0) / product.rating.length)
        : 0;

    return (
        <Link href={`/product/${product.id}`} className=' group max-xl:mx-auto'>
            <div className='bg-[#F5F5F5] h-40  sm:w-60 sm:h-68 rounded-lg flex items-center justify-center'>
                <Image width={500} height={500} className='max-h-30 sm:max-h-40 w-auto group-hover:scale-105 transition duration-300' src={product.images[0]} alt={product.name} />
            </div>
            <div className='flex justify-between gap-3 text-sm text-slate-800 pt-2 max-w-60'>
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <p>{product.name}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${product.condition === "used" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                            {product.condition === "used" ? "Used" : "New"}
                        </span>
                    </div>
                    <div className='flex'>
                        {Array(5).fill('').map((_, index) => (
                            <StarIcon key={index} size={14} className='text-transparent mt-0.5' fill={rating >= index + 1 ? "#00C950" : "#D1D5DB"} />
                        ))}
                    </div>
                </div>
                <p>{currency} {product.price}</p>
            </div>
        </Link>
    )
}

export default ProductCard
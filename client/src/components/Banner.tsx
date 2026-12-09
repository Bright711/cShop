
import React from 'react'
import { Link } from "react-router-dom";

export default function Banner() {

    const [isOpen, setIsOpen] = React.useState(true);

    return isOpen && (
        <div className="w-full bg-emerald-800 px-6 py-1 text-center text-sm font-medium text-white">
            <div className='flex items-center justify-between max-w-7xl  mx-auto'>
                <p>Discover products from independent stores across the marketplace.</p>
                <div className="flex items-center space-x-6">
                    <Link to="/shop" className="rounded-full bg-white px-5 py-2 font-normal text-emerald-900 transition hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white max-sm:hidden">Shop now</Link>
                    <button aria-label="Dismiss announcement" onClick={() => setIsOpen(false)} type="button" className="rounded-full p-2 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect y="12.532" width="17.498" height="2.1" rx="1.05" transform="rotate(-45.74 0 12.532)" fill="#fff" />
                            <rect x="12.533" y="13.915" width="17.498" height="2.1" rx="1.05" transform="rotate(-135.74 12.533 13.915)" fill="#fff" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
};
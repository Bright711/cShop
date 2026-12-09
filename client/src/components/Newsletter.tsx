import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import Title from './Title'

const Newsletter = () => {
    const [email, setEmail] = useState("");

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        toast.error("Newsletter sign-up is currently unavailable.");
    };

    return (
        <div className='flex flex-col items-center mx-4 my-36'>
            <Title title="Join Newsletter" description="Subscribe to get exclusive deals, new arrivals, and insider updates delivered straight to your inbox every week." visibleButton={false} />
            <form onSubmit={handleSubmit} className='flex w-full max-w-xl flex-col gap-3 sm:my-10 sm:flex-row sm:rounded-full sm:border-2 sm:border-white sm:bg-slate-100 sm:p-1 sm:ring sm:ring-slate-200'>
                <label className="sr-only" htmlFor="newsletter-email">Email address</label>
                <input id="newsletter-email" className='min-w-0 flex-1 rounded-full border border-slate-200 px-5 py-3 outline-none sm:border-0 sm:bg-transparent' type="email" autoComplete="email" placeholder='Enter your email address' value={email} onChange={(event) => setEmail(event.target.value)} required />
                <button type="submit" className='rounded-full bg-emerald-700 px-7 py-3 font-medium text-white transition hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700'>Get Updates</button>
            </form>
        </div>
    )
}

export default Newsletter
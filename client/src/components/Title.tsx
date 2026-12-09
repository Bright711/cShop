
import { ArrowRight } from 'lucide-react'
import Link from '@/components/Link'
import type { ReactNode } from "react";

type TitleProps = {
    title: string;
    description: ReactNode;
    visibleButton?: boolean;
    href?: string;
};

const Title = ({ title, description, visibleButton = true, href = '' }: TitleProps) => {

    return (
        <div className='flex flex-col items-center'>
            <h2 className='text-2xl font-semibold text-slate-800'>{title}</h2>
            <div className='mt-2 flex items-center gap-5 text-sm text-slate-600'>
                <p className='max-w-lg text-center'>{description}</p>
                {visibleButton && <Link href={href} className='flex items-center gap-1 text-emerald-700 hover:text-emerald-900'>View more <ArrowRight size={14} /></Link>}
            </div>
        </div>
    )
}

export default Title
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams as useSearchParamsFromRouter,
} from "react-router-dom";

export { useParams };

export function useSearchParams() {
  const [searchParams] = useSearchParamsFromRouter();
  return searchParams;
}


export function useRouter() {
  const navigate = useNavigate();
  return { push: navigate };
}

export function usePathname() {
  return useLocation().pathname;
}

import { useQuery } from '@tanstack/react-query';

import { getTermsRequired } from './TermsApi';

export const TERMS_REQUIRED_KEY = 'TERMS_REQUIRED_KEY';

type UseTermsRequiredOptions = {
  enabled?: boolean;
};

export const useTermsRequired = ({ enabled = true }: UseTermsRequiredOptions = {}) =>
  useQuery({
    queryKey: [TERMS_REQUIRED_KEY],
    queryFn: getTermsRequired,
    staleTime: 60_000,
    enabled,
  });

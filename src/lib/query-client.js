import { QueryClient } from '@tanstack/react-query';


export const queryClientInstance = new QueryClient({
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			refetchOnMount: false,
			retry: 1,
			staleTime: 5 * 60 * 1000,     // 5 min default — avoids hammering API on remount
			gcTime: 30 * 60 * 1000,        // 30 min — keep cache warm between page transitions
		},
	},
});
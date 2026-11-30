import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/services/apiClient";
import type { SymbolsResponse } from "@gorengan/shared";

export function useSymbolsQuery() {
  return useQuery({
    queryKey: ["symbols"],
    queryFn: ({ signal }) => apiGet<SymbolsResponse>("/symbols", undefined, signal),
    staleTime: 60 * 1000,
  });
}

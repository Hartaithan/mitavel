import { getQueryClient } from "@/features/read-model/coordinator/query-client";
import { QueryClientProvider } from "@tanstack/react-query";
import { type FC, type PropsWithChildren } from "react";

export const QueryProvider: FC<PropsWithChildren> = ({ children }) => {
  const client = getQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";

export interface CustomerFeatureFlags {
  consultations_enabled: boolean;
  shop_enabled: boolean;
}

export const customerFeatureFlagsKey = ["customer", "feature-flags"] as const;

export const useCustomerFeatureFlags = (): UseQueryResult<CustomerFeatureFlags, Error> =>
  useQuery<CustomerFeatureFlags, Error>({
    queryKey: customerFeatureFlagsKey,
    queryFn: async (): Promise<CustomerFeatureFlags> => {
      const { data, error } = await supabase.rpc("get_customer_feature_flags");
      if (error) throw new Error(error.message);
      const flags = data?.[0];
      if (!flags) throw new Error("Customer feature availability is missing.");
      return flags;
    },
  });
